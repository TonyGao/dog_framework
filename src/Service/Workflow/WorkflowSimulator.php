<?php

namespace App\Service\Workflow;

/**
 * 流程路径模拟 / Workflow path simulator.
 *
 * 在不产生任何实例的前提下，按给定数据走一遍流程，返回经过的节点序列，
 * 用于设计器的「校验 / 模拟」。
 * Walks the spec with given data (no persistence) to preview the path.
 */
final class WorkflowSimulator
{
    public function __construct(
        private readonly WorkflowConditionEvaluator $conditions,
    ) {}

    /**
     * @param array<string, mixed> $data
     * @return array{path: array<int, array{key: string, type: string, name: ?string}>, endReached: bool}
     */
    public function simulate(array $spec, array $data): array
    {
        $byKey = [];
        foreach ($spec['nodes'] ?? [] as $n) {
            if (isset($n['key'])) {
                $byKey[(string) $n['key']] = $n;
            }
        }

        $start = null;
        foreach ($spec['nodes'] ?? [] as $n) {
            if (($n['type'] ?? '') === 'start') {
                $start = (string) $n['key'];
                break;
            }
        }
        if ($start === null) {
            return ['path' => [], 'endReached' => false];
        }

        $order = array_map(static fn ($n) => (string) ($n['key'] ?? ''), $spec['nodes'] ?? []);
        $path = [];
        $visited = [];
        $queue = [$start];
        $guard = 0;

        while (!empty($queue) && $guard++ < 200) {
            $key = array_shift($queue);
            if (isset($visited[$key]) || !isset($byKey[$key])) {
                continue;
            }
            $visited[$key] = true;
            $node = $byKey[$key];
            $type = (string) ($node['type'] ?? '');
            $path[] = ['key' => $key, 'type' => $type, 'name' => isset($node['name']) ? (string) $node['name'] : null];

            foreach ($this->targets($node, $byKey, $order, $data) as $t) {
                $queue[] = $t;
            }
        }

        $endReached = false;
        foreach ($path as $step) {
            if (\in_array($step['type'], ['archive', 'end'], true)) {
                $endReached = true;
            }
        }

        return ['path' => $path, 'endReached' => $endReached];
    }

    /**
     * @return string[]
     */
    private function targets(array $node, array $byKey, array $order, array $data): array
    {
        $exits = $node['exits'] ?? null;
        if (!empty($exits) && \is_array($exits)) {
            $out = [];
            $parallel = ($node['type'] ?? '') === 'parallel';
            foreach ($exits as $exit) {
                $matches = empty($exit['condition']) || $this->conditions->matches($exit['condition'], $data, ['result' => 'approved']);
                if ($matches && !empty($exit['target']) && isset($byKey[(string) $exit['target']])) {
                    $out[] = (string) $exit['target'];
                    if (!$parallel) {
                        break;
                    }
                }
            }

            return $out;
        }

        if (($node['type'] ?? '') === 'condition') {
            $expr = (string) ($node['expr'] ?? '');
            $ok = true;
            if ($expr !== '') {
                try {
                    $ok = (bool) (new \Symfony\Component\ExpressionLanguage\ExpressionLanguage())->evaluate($expr, $data);
                } catch (\Throwable) {
                    $ok = false;
                }
            }
            $t = $ok ? ($node['then'] ?? null) : ($node['else'] ?? null);

            return $t ? [(string) $t] : [];
        }

        $idx = array_search((string) ($node['key'] ?? ''), $order, true);
        if ($idx !== false && isset($order[$idx + 1])) {
            return [(string) $order[$idx + 1]];
        }

        return [];
    }
}
