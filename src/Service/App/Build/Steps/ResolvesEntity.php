<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\Entity;

/**
 * 构建步骤共用：解析 BuildPlan 中引用的实体 / Shared: resolve an entity referenced by a BuildPlan.
 *
 * 支持两类引用：本方案内 entity 步骤的 key（从上下文资产取），或已存在实体的类名。
 * Supports references to an entity step key in the same plan (from context assets)
 * or to an existing entity class name.
 */
trait ResolvesEntity
{
    private function resolveEntity(string $ref, array $context): ?Entity
    {
        if ($ref === '') {
            return null;
        }

        $repo = $this->em->getRepository(Entity::class);

        $assetId = $context['assets']['entity'][$ref] ?? null;
        if ($assetId) {
            $entity = $repo->find($assetId);
            if ($entity !== null) {
                return $entity;
            }
        }

        return $repo->findOneBy(['className' => $ref])
            ?: $repo->findOneBy(['fqn' => 'App\\Entity\\Generated\\'.$ref])
            ?: $repo->findOneBy(['name' => $ref.'.php']);
    }
}
