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

        return $release;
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
