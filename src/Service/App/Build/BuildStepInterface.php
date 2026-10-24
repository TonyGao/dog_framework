<?php

namespace App\Service\App\Build;

/**
 * 构建步骤接口 / Build step interface.
 *
 * 每个步骤负责把 BuildPlan 中的一个节点落地为真实资产（数据模型/表单/列表/…），
 * 通过标签 app.build_step 自动注册到 BuildPlanExecutor。
 * A step materializes one BuildPlan node into a real asset; implementations are
 * auto-registered to the executor via the app.build_step tag.
 */
interface BuildStepInterface
{
    /** 步骤类型：entity|form|list|page|workflow|workbench|menu|permission */
    public function type(): string;

    /**
     * 执行步骤（幂等） / Apply the step (idempotent).
     *
     * @param array         $node     构建方案中的节点 / BuildPlan node
     * @param array         $context  已生成资产 `assets.{type}.{key} = id` / produced assets
     * @param callable|null $progress 进度回调 `function(string $type, array $detail): void`
     *
     * @return array{assetType: string, assetId: string, detail?: array}
     */
    public function apply(array $node, array $context, ?callable $progress = null): array;
}
