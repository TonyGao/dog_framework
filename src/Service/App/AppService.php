<?php

namespace App\Service\App;

use App\Entity\Platform\App;
use App\Entity\Platform\AppMember;
use App\Entity\Platform\AppResource;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 应用容器服务 / Application container service.
 *
 * 负责应用的创建、更新、归档，以及资源挂载/解绑与上下文汇总。
 * Creates/updates/archives apps and (un)binds resources; aggregates app context.
 */
final class AppService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {}

    /**
     * 创建应用 / Create an app.
     *
     * @throws \InvalidArgumentException 参数非法（code 为翻译 key）/ invalid input (code is an i18n key)
     */
    public function create(array $spec): App
    {
        $code = trim((string) ($spec['code'] ?? ''));
        $name = trim((string) ($spec['name'] ?? ''));

        if ($code === '' || $name === '') {
            throw new \InvalidArgumentException('app.error.code_and_name_required');
        }
        if (!preg_match('/^[a-z][a-z0-9_]{1,63}$/', $code)) {
            throw new \InvalidArgumentException('app.error.code_invalid');
        }
        if ($this->getRepository()->findOneBy(['code' => $code]) !== null) {
            throw new \InvalidArgumentException('app.error.code_exists');
        }

        $app = new App();
        $app->setCode($code)->setName($name);
        if (!empty($spec['icon'])) {
            $app->setIcon((string) $spec['icon']);
        }
        if (!empty($spec['category'])) {
            $app->setCategory((string) $spec['category']);
        }
        if (array_key_exists('description', $spec)) {
            $app->setDescription((string) $spec['description']);
        }

        $this->em->persist($app);
        $this->em->flush();

        return $app;
    }

    public function update(string $appId, array $data): App
    {
        $app = $this->require($appId);

        if (array_key_exists('name', $data)) {
            $app->setName((string) $data['name']);
        }
        if (array_key_exists('icon', $data)) {
            $app->setIcon($data['icon'] !== null ? (string) $data['icon'] : null);
        }
        if (array_key_exists('category', $data)) {
            $app->setCategory($data['category'] !== null ? (string) $data['category'] : null);
        }
        if (array_key_exists('shortName', $data)) {
            $app->setShortName($data['shortName'] !== null ? (string) $data['shortName'] : null);
        }
        if (array_key_exists('numberRule', $data)) {
            $app->setNumberRule(\is_array($data['numberRule']) ? $data['numberRule'] : null);
        }
        if (array_key_exists('description', $data)) {
            $app->setDescription($data['description'] !== null ? (string) $data['description'] : null);
        }
        // 状态：启用(draft/published) / 停用(archived) / status
        if (isset($data['status']) && \in_array($data['status'], ['draft', 'published', 'archived'], true)) {
            $app->setStatus((string) $data['status']);
        }

        $this->em->flush();

        return $app;
    }

    /**
     * 停用应用 / Archive (disable) an app.
     *
     * 仅置为 archived（不软删），以便在「已停用」分组中查看与恢复 /
     * marks archived only (no soft delete) so it can be listed and restored.
     */
    public function archive(string $appId): void
    {
        $app = $this->require($appId);
        $app->setStatus('archived');
        $this->em->persist($app);
        $this->em->flush();
    }

    public function restore(string $appId): void
    {
        $app = $this->require($appId);
        if ($app->getStatus() === 'archived') {
            $app->setStatus($app->getCurrentRelease() !== null ? 'published' : 'draft');
            $this->em->persist($app);
            $this->em->flush();
        }
    }

    /**
     * 复制应用为草稿 / Copy an app as a new draft.
     */
    public function copy(string $appId): App
    {
        $src = $this->require($appId);
        $code = $src->getCode().'_copy';
        $i = 1;
        while ($this->getRepository()->findOneBy(['code' => $code]) !== null) {
            $code = $src->getCode().'_copy'.(++$i);
        }

        $app = new App();
        $app->setCode($code)
            ->setName($src->getName().' 副本')
            ->setIcon($src->getIcon())
            ->setCategory($src->getCategory())
            ->setShortName($src->getShortName())
            ->setNumberRule($src->getNumberRule())
            ->setDescription($src->getDescription())
            ->setStatus('draft');
        $this->em->persist($app);

        foreach ($this->em->getRepository(AppResource::class)->findBy(['app' => $src]) as $r) {
            $clone = new AppResource();
            $clone->setApp($app)
                ->setAssetType($r->getAssetType())
                ->setAssetId($r->getAssetId())
                ->setRole($r->getRole());
            if (method_exists($r, 'getSortOrder')) {
                $clone->setSortOrder($r->getSortOrder());
            }
            $this->em->persist($clone);
        }

        $this->em->flush();

        return $app;
    }

    /**
     * 删除应用：已启用（published）不可删除，仅草稿/停用可删。
     * Delete an app: only draft/archived may be deleted; published is protected.
     */
    public function deleteApp(string $appId): void
    {
        $app = $this->require($appId);
        if ('published' === $app->getStatus()) {
            throw new \InvalidArgumentException('app.error.enabled_cannot_delete');
        }
        foreach ($this->em->getRepository(AppResource::class)->findBy(['app' => $app]) as $r) {
            $this->em->remove($r);
        }
        foreach ($this->em->getRepository(AppMember::class)->findBy(['app' => $app]) as $m) {
            $this->em->remove($m);
        }
        $this->em->remove($app);
        $this->em->flush();
    }

    /**
     * 各应用的成员数 / Member count per app.
     *
     * @param string[] $appIds
     *
     * @return array<string, int>
     */
    public function memberCounts(array $appIds): array
    {
        if ($appIds === []) {
            return [];
        }

        $rows = $this->em->createQueryBuilder()
            ->select('IDENTITY(m.app) AS appId, COUNT(m.id) AS total')
            ->from(AppMember::class, 'm')
            ->andWhere('m.app IN (:ids)')->setParameter('ids', $appIds)
            ->groupBy('m.app')
            ->getQuery()->getScalarResult();

        $counts = [];
        foreach ($rows as $row) {
            $counts[(string) $row['appId']] = (int) $row['total'];
        }

        return $counts;
    }

    /**
     * 应用列表 / List apps.
     *
     * @return App[]
     */
    public function list(?string $keyword = null): array
    {
        return $this->getRepository()->search($keyword);
    }

    /**
     * 挂载资源（幂等） / Attach a resource (idempotent).
     */
    public function attach(string $appId, string $assetType, string $assetId, ?string $role = null): AppResource
    {
        $app = $this->require($appId);
        $repo = $this->em->getRepository(AppResource::class);

        $existing = $repo->findOneBy([
            'app' => $app,
            'assetType' => $assetType,
            'assetId' => $assetId,
        ]);
        if ($existing !== null) {
            if ($role !== null) {
                $existing->setRole($role);
                $this->em->flush();
            }

            return $existing;
        }

        $resource = new AppResource();
        $resource->setApp($app)->setAssetType($assetType)->setAssetId($assetId)->setRole($role);
        $this->em->persist($resource);
        $this->em->flush();

        return $resource;
    }

    /**
     * 解绑资源（不删除资产） / Detach a resource (asset is kept).
     */
    public function detach(string $appId, string $assetType, string $assetId): void
    {
        $app = $this->require($appId);
        $repo = $this->em->getRepository(AppResource::class);
        $resource = $repo->findOneBy(['app' => $app, 'assetType' => $assetType, 'assetId' => $assetId]);
        if ($resource !== null) {
            $this->em->remove($resource);
            $this->em->flush();
        }
    }

    /**
     * 应用的资源列表（按类型分组） / App resources grouped by type.
     *
     * @return array<string, array<int, array{id: string, assetId: string, role: ?string}>>
     */
    public function resources(string $appId): array
    {
        $app = $this->require($appId);
        $list = $this->em->getRepository(AppResource::class)->findBy(['app' => $app], ['sortOrder' => 'ASC']);

        $grouped = [];
        foreach ($list as $resource) {
            $grouped[$resource->getAssetType()][] = [
                'id' => (string) $resource->getId(),
                'assetId' => $resource->getAssetId(),
                'role' => $resource->getRole(),
            ];
        }

        return $grouped;
    }

    /**
     * 应用上下文（供 AI 使用） / App context for AI.
     */
    public function context(string $appId): array
    {
        $app = $this->require($appId);

        return [
            'id' => (string) $app->getId(),
            'code' => $app->getCode(),
            'name' => $app->getName(),
            'status' => $app->getStatus(),
            'currentRelease' => $app->getCurrentRelease(),
            'resources' => $this->resources($appId),
        ];
    }

    public function require(string $appId): App
    {
        $app = $this->getRepository()->find($appId);
        if ($app === null) {
            throw new \InvalidArgumentException('app.error.not_found');
        }

        return $app;
    }

    private function getRepository(): \App\Repository\Platform\AppRepository
    {
        /** @var \App\Repository\Platform\AppRepository $repo */
        $repo = $this->em->getRepository(App::class);

        return $repo;
    }
}
