<?php

namespace App\Service\Form;

use App\Entity\Platform\FormDataValue;
use App\Entity\Platform\View;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 明细表 JSON 数据迁移 / migrate legacy JSON detail data into child tables.
 *
 * 来源按优先级：
 * 1. 父模型表上同名的 `json` 列（手工/历史模型）；
 * 2. `platform_form_data`（独立控件值，按 view + 字段名）。
 * 迁移按父记录逐条进行，已有子行的父记录默认跳过（幂等），`--force` 可强制追加。
 * Sources: a same-named json column on the parent table, then platform_form_data.
 * Migration is idempotent per parent record unless --force is given.
 */
class CollectionDataMigrator
{
    public function __construct(private readonly EntityManagerInterface $em) {}

    /**
     * @param string|null $parentFqn 父模型 FQN（发布流程中视图尚未绑定时传入）/ parent model FQN
     * @return array{sources: string[], parents: int, entries: int, skipped: int, warnings: string[]}
     */
    public function migrate(View $view, string $field, bool $apply = false, bool $force = false, ?string $parentFqn = null): array
    {
        $result = ['sources' => [], 'parents' => 0, 'entries' => 0, 'skipped' => 0, 'warnings' => []];

        $parentFqn = $parentFqn ?: (string) $view->getFormEntity()?->getFqn();
        if ('' === $parentFqn || !class_exists($parentFqn)) {
            $result['warnings'][] = 'view is not bound to a generated model';

            return $result;
        }

        $childFqn = $parentFqn.str_replace('_', '', ucwords($field, '_'));
        if (!class_exists($childFqn)) {
            $result['warnings'][] = 'child model not found: '.$childFqn;

            return $result;
        }

        $meta = $this->em->getClassMetadata($parentFqn);
        $parentRepo = $this->em->getRepository($parentFqn);
        $getter = 'get'.str_replace('_', '', ucwords($field, '_'));
        $adder = 'add'.str_replace('_', '', ucwords($field, '_'));

        // 来源 1：父表里同名的历史 json 列（物理列存在才迁移）/ source 1: legacy same-named column
        $table = $meta->getTableName();
        $conn = $this->em->getConnection();
        $platform = $conn->getDatabasePlatform();
        try {
            $rows = $conn->fetchAllAssociative(sprintf(
                'SELECT %s AS id, %s AS payload FROM %s WHERE %s IS NOT NULL',
                $platform->quoteIdentifier('id'),
                $platform->quoteIdentifier($field),
                $platform->quoteIdentifier($table),
                $platform->quoteIdentifier($field)
            ));
            $result['sources'][] = 'column';

            foreach ($rows as $row) {
                $parent = $parentRepo->find($row['id']);
                if (null === $parent) {
                    continue;
                }
                $entries = json_decode((string) $row['payload'], true);
                if (!\is_array($entries)) {
                    continue;
                }
                $this->migrateParent($parent, $childFqn, $getter, $adder, $entries, $apply, $force, $result);
            }
        } catch (\Throwable) {
            // 没有同名历史列 / no legacy column
        }

        // 来源 2：独立控件值 / source 2: standalone form data
        $values = $this->em->getRepository(FormDataValue::class)->findBy(['view' => $view, 'fieldName' => $field]);
        if ($values) {
            $result['sources'][] = 'form_data';
        }
        foreach ($values as $value) {
            $parent = $this->em->find((string) $value->getOwnerClass(), (string) $value->getOwnerId());
            if (null === $parent) {
                $result['warnings'][] = 'owner not found: '.$value->getOwnerClass().'#'.$value->getOwnerId();

                continue;
            }
            $entries = $value->getValue();
            if (!\is_array($entries)) {
                continue;
            }
            $this->migrateParent($parent, $childFqn, $getter, $adder, $entries, $apply, $force, $result);

            if ($apply) {
                $this->em->remove($value);
            }
        }

        if ($apply) {
            $this->em->flush();
        }

        return $result;
    }

    /**
     * @param array<int, mixed> $entries
     * @param array<string, mixed> $result
     */
    private function migrateParent(
        object $parent,
        string $childFqn,
        string $getter,
        string $adder,
        array $entries,
        bool $apply,
        bool $force,
        array &$result
    ): void {
        ++$result['parents'];

        if (!$force && method_exists($parent, $getter)) {
            $existing = $parent->{$getter}();
            if (\is_countable($existing) && \count($existing) > 0) {
                ++$result['skipped'];

                return;
            }
        }

        try {
            $childMeta = $this->em->getClassMetadata($childFqn);
        } catch (\Throwable) {
            $childMeta = null;
        }

        foreach ($entries as $entry) {
            if (!\is_array($entry)) {
                continue;
            }

            $child = new $childFqn();
            foreach ($entry as $key => $value) {
                $setter = 'set'.str_replace('_', '', ucwords((string) $key, '_'));
                if (!method_exists($child, $setter)) {
                    continue;
                }

                // 旧 JSON 里日期多为字符串，按子类字段类型还原 / legacy dates are ISO strings
                $type = null !== $childMeta && $childMeta->hasField((string) $key) ? $childMeta->getTypeOfField((string) $key) : null;
                if (\in_array($type, ['date', 'datetime', 'time'], true) && \is_string($value) && '' !== $value) {
                    try {
                        $value = new \DateTimeImmutable($value);
                    } catch (\Throwable) {
                        // 保留原值让 setter 决定 / keep the raw value
                    }
                }

                try {
                    $child->{$setter}($value);
                } catch (\Throwable) {
                    // 类型不匹配的旧值跳过 / skip values that do not match the new type
                }
            }

            if ($apply) {
                if (method_exists($parent, $adder)) {
                    $parent->{$adder}($child);
                } else {
                    $this->em->persist($child);
                }
            }
            ++$result['entries'];
        }

        if ($apply) {
            $this->em->persist($parent);
        }
    }
}
