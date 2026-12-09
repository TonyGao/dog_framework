<?php

namespace App\Service\App;

use App\Entity\Platform\App;
use App\Entity\Platform\AppMember;
use App\Entity\Platform\AppRelease;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\Menu;
use App\Service\Platform\MenuStaticGenerator;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 应用发布服务 / Application publish service.
 *
 * 发布：生成资源/权限快照 + 自动挂菜单；支持历史与回退。
 * Publishes resource/permission snapshots, auto-mounts a menu, supports history and rollback.
 */
final class AppPublishService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly MenuStaticGenerator $menuStaticGenerator,
        private readonly \App\Service\Organization\Option\ViewOptionBindingService $bindingService,
        private readonly \App\Service\Form\ViewFieldSnapshotService $fieldSnapshotService,
        private readonly \App\Service\Entity\FormModelPublisher $modelPublisher,
        private readonly \Psr\Log\LoggerInterface $logger,
    ) {}

    public function publish(App $app, ?string $releasedBy = null): AppRelease
    {
        $version = (int) $app->getCurrentRelease() + 1;

        $release = new AppRelease();
        $release->setApp($app)
            ->setVersion($version)
            ->setResources($this->resourceManifest($app))
            ->setPermissions($this->permissionManifest($app))
            ->setDictionaries($this->dictionaryManifest($app))
            ->setReleasedAt(new \DateTime())
            ->setReleasedBy($releasedBy);
        $this->em->persist($release);

        $app->setCurrentRelease($version)->setStatus('published');
        $this->em->persist($app);
        $this->em->flush();

        $this->mountMenu($app);

        // 发布即冻结：资源里引用的视图当前版本字段快照 / freeze the current field snapshot of attached views
        $this->freezeViewFields($app);

        // 自动建模：未绑定模型的表单视图按当前字段发布模型（仅新增/安全变更，失败不阻断发布）
        // Auto-publish models for unbound form views (safe changes only; failures never block publishing).
        $this->publishFormModels($app);

        return $release;
    }

    /**
     * 为应用内未绑定模型的表单视图自动发布模型 / auto-publish form models.
     */
    private function publishFormModels(App $app): void
    {
        $resources = $this->em->getRepository(AppResource::class)
            ->findBy(['app' => $app, 'assetType' => AppResource::TYPE_VIEW]);
        if (!$resources) {
            return;
        }

        $viewRepo = $this->em->getRepository(\App\Entity\Platform\View::class);
        $fieldRepo = $this->em->getRepository(\App\Entity\Platform\ViewField::class);

        foreach ($resources as $resource) {
            $view = $viewRepo->find($resource->getAssetId());
            if (null === $view || null !== $view->getFormEntity()) {
                continue;
            }

            $version = $view->getCurrentVersion() ?: '1_0';
            try {
                if ($fieldRepo->count(['view' => $view]) === 0) {
                    continue;
                }
                $plan = $this->modelPublisher->plan($view, $version);
                if (!$plan['ok']) {
                    $this->logger->warning('form model publish skipped', [
                        'view' => (string) $view->getId(),
                        'changes' => $plan['changes'],
                        'unsupported' => $plan['unsupported'],
                    ]);

                    continue;
                }
                $this->modelPublisher->publish($view, $version, true);
            } catch (\Throwable $e) {
                $this->logger->error('form model auto publish failed', [
                    'view' => (string) $view->getId(),
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }

    /**
     * 冻结应用内视图当前版本的字段快照（缺失时以工作集播种）。
     * Freeze the current field snapshot of every view attached to the app.
     */
    private function freezeViewFields(App $app): void
    {
        $resources = $this->em->getRepository(AppResource::class)
            ->findBy(['app' => $app, 'assetType' => AppResource::TYPE_VIEW]);
        if (!$resources) {
            return;
        }

        $viewRepo = $this->em->getRepository(\App\Entity\Platform\View::class);
        foreach ($resources as $resource) {
            $view = $viewRepo->find($resource->getAssetId());
            if (null === $view) {
                continue;
            }
            $version = $view->getCurrentVersion() ?: '1_0';
            try {
                $this->fieldSnapshotService->freeze($view, $version);
            } catch (\Throwable) {
                // 冻结失败不阻断发布 / a snapshot failure must not break publishing
            }
        }
    }

    public function rollback(App $app, int $version): void
    {
        $release = $this->em->getRepository(AppRelease::class)->findOneBy(['app' => $app, 'version' => $version]);
        if ($release === null) {
            throw new \RuntimeException('app.publish.error.release_not_found');
        }

        $app->setCurrentRelease($version)->setStatus('published');
        $this->em->persist($app);
        $this->em->flush();
    }

    /**
     * @return array<int, array{version: int, releasedAt: ?string, resources: int, current: bool}>
     */
    public function releases(App $app): array
    {
        $list = $this->em->getRepository(AppRelease::class)->findBy(['app' => $app], ['version' => 'DESC']);

        return array_map(fn (AppRelease $r) => [
            'version' => $r->getVersion(),
            'releasedAt' => $r->getReleasedAt()?->format('Y-m-d H:i'),
            'resources' => \count($r->getResources()),
            'current' => $r->getVersion() === $app->getCurrentRelease(),
        ], $list);
    }

    private function resourceManifest(App $app): array
    {
        $resources = $this->em->getRepository(AppResource::class)->findBy(['app' => $app]);

        return array_map(static fn (AppResource $r) => [
            'asset_type' => $r->getAssetType(),
            'asset_id' => $r->getAssetId(),
            'role' => $r->getRole(),
        ], $resources);
    }

    private function permissionManifest(App $app): array
    {
        $members = $this->em->getRepository(AppMember::class)->findBy(['app' => $app]);

        return array_map(static fn (AppMember $m) => [
            'subject_type' => $m->getSubjectType(),
            'subject_id' => $m->getSubjectId(),
            'role' => $m->getRole(),
            'data_scope' => $m->getDataScope(),
        ], $members);
    }

    /**
     * 收集应用内表单引用的字典版本快照 / Collect dictionary version bindings from the app's forms.
     */
    private function dictionaryManifest(App $app): array
    {
        $resources = $this->em->getRepository(AppResource::class)->findBy(['app' => $app, 'assetType' => 'view']);
        $out = [];
        foreach ($resources as $r) {
            try {
                foreach ($this->bindingService->listFields($r->getAssetId()) as $f) {
                    if ('ref' === ($f['optionMode'] ?? '') && !empty($f['optionSetCode'])) {
                        $out[$f['optionSetCode']] = [
                            'code' => $f['optionSetCode'],
                            'version' => $f['optionBinding']['version'] ?? null,
                        ];
                    }
                }
            } catch (\Throwable) {
                // 忽略单个视图的解析失败 / ignore a single view's failure
            }
        }

        return array_values($out);
    }

    private function mountMenu(App $app): void
    {
        // 应用通过「应用中心」进入，不再自动挂到系统菜单（避免出现指向设计页 app/design 的错误菜单）。
        // Apps are entered via the App Center; do not auto-mount them into the system menu.
    }
}
