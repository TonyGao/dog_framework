<?php

namespace App\Service\App\Build;

/**
 * 应用构建编排器 / App build orchestrator.
 *
 * 对外提供「规划（plan）—校验—执行（apply）」的统一入口；供 API 与 AI 工具调用。
 * The single entry point for plan -> validate -> apply, used by the API and AI tools.
 */
final class AppBuildOrchestrator
{
    public function __construct(
        private readonly BuildPlanner $planner,
        private readonly BuildPlanValidator $validator,
        private readonly BuildPlanExecutor $executor,
    ) {}

    /**
     * 生成并校验构建方案 / Produce and validate a build plan.
     *
     * @throws \InvalidArgumentException 校验失败
     * @throws \RuntimeException         模型输出无法解析
     */
    public function plan(array $appContext, string $message): array
    {
        $plan = $this->planner->plan($appContext, $message);
        $this->validator->validate($plan);

        return $plan;
    }

    /**
     * 校验并执行构建方案 / Validate and execute a build plan.
     *
     * @param callable|null $progress function(string $type, array $node): void
     *
     * @return array{applied: array<int, array<string, mixed>>}
     */
    public function apply(array $plan, ?callable $progress = null): array
    {
        $this->validator->validate($plan);

        return $this->executor->execute($plan, $progress);
    }
}
