<?php

namespace App\Service\Workflow;

/**
 * 流程条件求值 / Workflow condition evaluator.
 *
 * 求值结构化条件（与表单设计器条件同源）：
 * - 字段条件：{"field":"amount","op":"gt","value":5000}
 * - 结果条件：{"result":"approved"}（节点审批结果）
 * - 组合条件：{"all":[...]} / {"any":[...]}
 * 空条件视为真（默认出口）。
 * Evaluates structured conditions used by routes and node exits.
 */
final class WorkflowConditionEvaluator
{
    private const OPS = ['eq', 'ne', 'in', 'notIn', 'contains', 'gt', 'ge', 'lt', 'le', 'empty', 'notEmpty', 'true', 'false'];

    /**
     * @param array<string, mixed> $data    实例数据 / instance data
     * @param array{result?: string} $context 节点上下文（审批结果）/ node context
     */
    public function matches(?array $condition, array $data, array $context = []): bool
    {
        if (empty($condition)) {
            return true;
        }

        if (isset($condition['all']) && \is_array($condition['all'])) {
            foreach ($condition['all'] as $sub) {
                if (!$this->matches(\is_array($sub) ? $sub : null, $data, $context)) {
                    return false;
                }
            }

            return true;
        }

        if (isset($condition['any']) && \is_array($condition['any'])) {
            foreach ($condition['any'] as $sub) {
                if ($this->matches(\is_array($sub) ? $sub : null, $data, $context)) {
                    return true;
                }
            }

            return false;
        }

        if (isset($condition['result'])) {
            return (string) ($context['result'] ?? '') === (string) $condition['result'];
        }

        $field = (string) ($condition['field'] ?? '');
        if ($field === '') {
            return true;
        }
        $op = (string) ($condition['op'] ?? 'eq');
        $actual = $data[$field] ?? null;

        return $this->compare($actual, $op, $condition['value'] ?? null);
    }

    private function compare($actual, string $op, $expected): bool
    {
        $actualStr = \is_scalar($actual) ? (string) $actual : '';
        $expectedStr = \is_scalar($expected) ? (string) $expected : '';
        $actualList = \is_array($actual) ? array_map('strval', $actual) : [$actualStr];

        return match ($op) {
            'eq' => \in_array($expectedStr, $actualList, true),
            'ne' => !\in_array($expectedStr, $actualList, true),
            'in' => \is_array($expected)
                ? \count(array_intersect($actualList, array_map('strval', $expected))) > 0
                : \in_array($expectedStr, $actualList, true),
            'notIn' => \is_array($expected)
                ? \count(array_intersect($actualList, array_map('strval', $expected))) === 0
                : !\in_array($expectedStr, $actualList, true),
            'contains' => $actualStr !== '' && $expectedStr !== '' && mb_stripos($actualStr, $expectedStr) !== false,
            'gt' => is_numeric($actualStr) && is_numeric($expectedStr) && (float) $actualStr > (float) $expectedStr,
            'ge' => is_numeric($actualStr) && is_numeric($expectedStr) && (float) $actualStr >= (float) $expectedStr,
            'lt' => is_numeric($actualStr) && is_numeric($expectedStr) && (float) $actualStr < (float) $expectedStr,
            'le' => is_numeric($actualStr) && is_numeric($expectedStr) && (float) $actualStr <= (float) $expectedStr,
            'empty' => $actual === null || $actual === '' || $actual === [],
            'notEmpty' => !($actual === null || $actual === '' || $actual === []),
            'true' => \in_array($actualStr, ['1', 'true'], true) || $actual === true,
            'false' => !(\in_array($actualStr, ['1', 'true'], true) || $actual === true),
            default => true,
        };
    }
}
