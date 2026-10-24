<?php

namespace App\Service\Form;

use App\Entity\Platform\FormDataValue;
use App\Entity\Platform\View;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 独立控件值存储 / Standalone control value store.
 *
 * 为「表单控件调色板」创建、未绑定实体属性的控件提供读写；
 * 值以 (view, owner class, owner id, field name) 为键存入 platform_form_data。
 * Read/write store for standalone controls created from the form-control palette.
 */
class StandaloneFieldStore
{
    private EntityManagerInterface $em;

    public function __construct(EntityManagerInterface $em)
    {
        $this->em = $em;
    }

    /**
     * 读取某归属对象的全部独立控件值 / load all standalone values of an owner.
     *
     * @return array<string, mixed>
     */
    public function load(View $view, object $owner): array
    {
        $ownerId = $this->ownerId($owner);
        if ('' === $ownerId) {
            return [];
        }

        $repo = $this->em->getRepository(FormDataValue::class);
        $rows = $repo->findBy([
            'view' => $view,
            'ownerClass' => get_class($owner),
            'ownerId' => $ownerId,
        ]);

        $values = [];
        foreach ($rows as $row) {
            $values[$row->getFieldName()] = $row->getValue();
        }

        return $values;
    }

    /**
     * 保存独立控件值（空值删除）/ save standalone values (empty values removed).
     *
     * @param array<string, mixed> $values
     */
    public function save(View $view, object $owner, array $values): void
    {
        $ownerId = $this->ownerId($owner);
        if ('' === $ownerId) {
            return;
        }

        $repo = $this->em->getRepository(FormDataValue::class);
        $existing = $repo->findBy([
            'view' => $view,
            'ownerClass' => get_class($owner),
            'ownerId' => $ownerId,
        ]);

        $byField = [];
        foreach ($existing as $row) {
            $byField[$row->getFieldName()] = $row;
        }

        foreach ($values as $fieldName => $value) {
            $value = $this->normalize($value);
            if ($this->isEmpty($value)) {
                if (isset($byField[$fieldName])) {
                    $this->em->remove($byField[$fieldName]);
                }
                continue;
            }

            $row = $byField[$fieldName] ?? null;
            if (!$row) {
                $row = new FormDataValue();
                $row->setView($view)
                    ->setOwnerClass(get_class($owner))
                    ->setOwnerId($ownerId)
                    ->setFieldName((string) $fieldName);
                $this->em->persist($row);
            }
            $row->setValue($value);
        }

        $this->em->flush();
    }

    private function ownerId(object $owner): string
    {
        if (method_exists($owner, 'getId')) {
            $id = $owner->getId();
            if (null !== $id && '' !== (string) $id) {
                return (string) $id;
            }
        }

        return '';
    }

    private function isEmpty($value): bool
    {
        return null === $value || '' === $value || [] === $value;
    }

    /**
     * 归一化便于 JSON 存储：日期转 ISO 字符串，数组递归。
     * Normalize for JSON storage: dates to ISO strings, arrays recursively.
     */
    private function normalize($value)
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('c');
        }
        if (\is_array($value)) {
            $out = [];
            foreach ($value as $k => $v) {
                $out[$k] = $this->normalize($v);
            }

            return $out;
        }

        return $value;
    }
}
