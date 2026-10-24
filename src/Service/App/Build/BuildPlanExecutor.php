<?php

namespace App\Service\App\Build;

/**
 * 构建方案执行器 / Build plan executor.
 *
 * 按 BuildPlan 的 steps 顺序调用对应 BuildStep 落地资源，并把已生成资产写入上下文
 * 供后续步骤引用（如 form.entity 引用 entity.key）。
 * Runs the steps in order and records produced assets in the context so later
 * steps can reference them (e.g. form.entity -> entity.key).
 */
final class BuildPlanExecutor
{
    /** @var array<string, BuildStepInterface> */
    private array $stepsByType = [];

    /** @param iterable<BuildStepInterface> $steps */
    public function __construct(iterable $steps)
    {
        foreach ($steps as $step) {
            $this->stepsByType[$step->type()] = $step;
        }
    }

    /**
     * @param callable|null $progress function(string $type, array $node): void
     *
     * @return array{applied: array<int, array{type: string, key: ?string, assetType: string, assetId: string}>}
     */
    public function execute(array $plan, ?callable $progress = null): array
    {
        $context = [
            'appId' => $plan['app']['id'] ?? null,
            'assets' => [
                'entity' => [],
                'form' => [],
                'list' => [],
                'page' => [],
                'workflow' => [],
                'workbench' => [],
            ],
        ];

        $applied = [];
        foreach ($plan['steps'] as $node) {
            $type = (string) $node['type'];
            if (!isset($this->stepsByType[$type])) {
                throw new \RuntimeException('app.build.error.step_not_supported:'.$type);
            }

            if ($progress !== null) {
                $progress($type, $node);
            }

            $result = $this->stepsByType[$type]->apply($node, $context, $progress);

            $key = isset($node['key']) ? (string) $node['key'] : null;
            $assetType = (string) ($result['assetType'] ?? '');
            $assetId = (string) ($result['assetId'] ?? '');
            if ($key !== null && $assetType !== '' && isset($context['assets'][$assetType])) {
                $context['assets'][$assetType][$key] = $assetId;
            }

            $applied[] = [
                'type' => $type,
                'key' => $key,
                'assetType' => $assetType,
                'assetId' => $assetId,
            ];
        }

        return ['applied' => $applied];
    }
}
