<?php

namespace App\Service\AI\Tool;

use App\Entity\Platform\App;
use App\Service\App\AppService;
use App\Service\App\Build\AppBuildOrchestrator;
use Symfony\AI\Agent\Toolbox\Attribute\AsTool;

/**
 * 应用构建 AI 工具 / App builder AI tools.
 *
 * 供 AI 在 app_builder 上下文中调用：读上下文、生成构建方案、执行构建方案。
 * Tools for the AI in the app_builder context: read context, plan, apply.
 */
#[AsTool(name: 'app_getContext', description: '获取应用上下文：应用信息与已挂载资源（数据模型/表单/列表/流程等）', method: 'getContext')]
#[AsTool(name: 'app_planBuild', description: '根据自然语言需求生成应用构建方案 BuildPlan（JSON），只规划不执行。参数 appId=应用ID，message=需求描述', method: 'planBuild')]
#[AsTool(name: 'app_applyBuild', description: '执行一个应用构建方案。参数 appId=应用ID，plan=构建方案JSON字符串（app_planBuild 的产物）', method: 'applyBuild')]
class AppBuilderToolProvider
{
    public function __construct(
        private readonly AppService $appService,
        private readonly AppBuildOrchestrator $orchestrator,
    ) {}

    public function getContext(string $appId): array
    {
        try {
            return $this->appService->context($appId);
        } catch (\InvalidArgumentException $e) {
            return ['error' => $e->getMessage()];
        }
    }

    /**
     * @return array{plan?: array, error?: string}
     */
    public function planBuild(string $appId, string $message): array
    {
        try {
            $plan = $this->orchestrator->plan($this->appService->context($appId), $message);

            return ['plan' => $plan];
        } catch (\InvalidArgumentException $e) {
            return ['error' => $e->getMessage()];
        } catch (\Throwable $e) {
            return ['error' => 'app.build.error.plan_failed', 'detail' => $e->getMessage()];
        }
    }

    /**
     * @param array|string $plan 构建方案（数组或 JSON 字符串）/ build plan (array or JSON string)
     */
    public function applyBuild(string $appId, array|string $plan): array
    {
        if (\is_string($plan)) {
            $decoded = json_decode($plan, true);
            if (!\is_array($decoded)) {
                return ['error' => 'app.build.error.plan_parse_failed'];
            }
            $plan = $decoded;
        }

        $plan['app']['id'] = $appId;

        try {
            return $this->orchestrator->apply($plan);
        } catch (\InvalidArgumentException $e) {
            return ['error' => $e->getMessage()];
        } catch (\Throwable $e) {
            return ['error' => 'app.build.error.apply_failed', 'detail' => $e->getMessage()];
        }
    }
}
