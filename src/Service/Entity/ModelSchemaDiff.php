<?php

namespace App\Service\Entity;

/**
 * 模型 schema 差异 / model schema diff.
 *
 * P3.1 只允许新增列；改类型、改长度、删除列一律列为不支持，由发布流程阻断。
 * Additive-only: type/length changes and drops are reported as unsupported.
 */
final class ModelSchemaDiff
{
    /**
     * @param array<string, array<string, mixed>> $desired
     * @param array<string, array<string, mixed>> $existing  type/length/precision/scale
     * @return array{adds: string[], changes: array<string, string>, drops: string[]}
     */
    public function compare(array $desired, array $existing): array
    {
        $adds = array_values(array_diff(array_keys($desired), array_keys($existing)));
        $drops = array_values(array_diff(array_keys($existing), array_keys($desired)));
        $changes = [];

        foreach (array_intersect(array_keys($desired), array_keys($existing)) as $name) {
            $a = $desired[$name];
            $b = $existing[$name];
            foreach (['type', 'length', 'precision', 'scale'] as $key) {
                $av = $a[$key] ?? null;
                $bv = $b[$key] ?? null;
                if ((string) $av !== (string) $bv) {
                    $changes[$name] = sprintf('%s: %s → %s', $key, (string) ($bv ?? '-'), (string) ($av ?? '-'));

                    break;
                }
            }
        }

        return ['adds' => $adds, 'changes' => $changes, 'drops' => $drops];
    }
}
