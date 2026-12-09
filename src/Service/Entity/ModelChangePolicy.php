<?php

namespace App\Service\Entity;

/**
 * 受控 schema 变更策略 / controlled schema change policy.
 *
 * 只有可安全执行的变更才放行：
 * - 长度增大（同类型）
 * - string → text（无损）
 * 其余改类型、缩短长度一律阻断，交给人工迁移。
 * Only safe changes are allowed: longer strings and string→text. Everything else
 * is blocked and needs a manual migration.
 */
final class ModelChangePolicy
{
    /**
     * @param array<string, mixed> $from type/length/precision/scale
     * @param array<string, mixed> $to   type/length/precision/scale
     */
    public function supports(array $from, array $to): bool
    {
        $fromType = (string) ($from['type'] ?? '');
        $toType = (string) ($to['type'] ?? '');

        if ($fromType !== $toType) {
            return 'string' === $fromType && 'text' === $toType;
        }

        // 同类型：只允许长度增大 / same type: only length growth
        if ('string' === $fromType) {
            return (int) ($to['length'] ?? 255) >= (int) ($from['length'] ?? 255);
        }

        // 数值精度只允许放大 / decimal precision/scale may only grow
        if ('decimal' === $fromType) {
            return (int) ($to['precision'] ?? 12) >= (int) ($from['precision'] ?? 12)
                && (int) ($to['scale'] ?? 2) >= (int) ($from['scale'] ?? 2);
        }

        // 其它类型：同类型视为无变化 / other types: same type counts as unchanged
        return true;
    }
}
