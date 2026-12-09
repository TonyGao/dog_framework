<?php

namespace App\Service\Organization;

use App\Entity\Organization\Company;
use App\Entity\Organization\Department;
use App\Entity\Organization\Employee;
use App\Entity\Organization\Position;
use App\Entity\Organization\PositionLevel;
use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * 组织类对象的可展示字段 / displayable fields of organization objects.
 *
 * 以 EntityProperty 元数据为准（由 ef:init:entity 从实体类同步），因此实体以后新增属性
 * （含实体设计器里新增的自定义属性）会自动出现在表单设计器的「显示信息 / 超链接 → 显示属性」
 * 里，无需改前端硬编码。
 * Fields come from EntityProperty metadata (synced from entity classes by ef:init:entity), so
 * properties added later—including custom ones—show up in the designer automatically.
 */
class OrgEntityFieldProvider
{
    /** 控件类型 → 实体类 / control type → entity class */
    public const TYPES = [
        'company' => Company::class,
        'department' => Department::class,
        'user' => Employee::class,
        'positionLevel' => PositionLevel::class,
        'position' => Position::class,
    ];

    /** 元数据里没有的派生字段 / derived fields not present in EntityProperty */
    private const DERIVED = [
        'user' => [
            'positionLevel' => 'orgDetail.positionLevel',
        ],
        'positionLevel' => [
            'salaryRange' => 'orgDetail.salaryRange',
        ],
    ];

    /** 不参与展示的字段 / never exposed (sensitive or internal) */
    private const HIDDEN = ['password', 'isPasswordModifiedByUser', 'avatar', 'loginIndependent', 'repetitionNumHandling'];

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly TranslatorInterface $translator,
    ) {}

    /** 字段清单缓存，避免同一请求里重复查询 / per-request cache */
    private array $cache = [];

    /** 控件类型对应的实体类 / entity class for a control type */
    public function entityClass(string $type): ?string
    {
        return self::TYPES[$type] ?? null;
    }

    /**
     * 字段清单：[{key, label, type, custom}] / field list for the designer.
     *
     * @return array<int, array{key: string, label: string, type: string, custom: bool}>
     */
    public function schema(string $type): array
    {
        if (isset($this->cache[$type])) {
            return $this->cache[$type];
        }
        $fqn = $this->entityClass($type);
        if ($fqn === null) {
            return $this->cache[$type] = [];
        }

        $entity = $this->em->getRepository(Entity::class)->findOneBy(['fqn' => $fqn]);
        $rows = $entity
            ? $this->em->getRepository(EntityProperty::class)->findBy(['entity' => $entity], ['orderNum' => 'ASC'])
            : [];

        $out = [];
        $seen = [];
        foreach ($rows as $row) {
            if (!$row instanceof EntityProperty) {
                continue;
            }
            $key = trim((string) $row->getPropertyName());
            if ($key === '' || isset($seen[$key]) || \in_array($key, self::HIDDEN, true)) {
                continue;
            }
            $seen[$key] = true;
            $label = trim((string) $row->getComment());
            // 去掉注释里的补充说明，只保留字段名 / keep only the field name, drop the trailing note
            if ($label !== '') {
                $parts = preg_split('/[（(:：]/u', $label, 2);
                $label = trim((string) ($parts[0] ?? $label));
            }
            $out[] = [
                'key' => $key,
                'label' => $label !== '' ? $label : $key,
                'type' => (string) $row->getType(),
                'custom' => (bool) $row->getIsCustomized(),
            ];
        }

        foreach (self::DERIVED[$type] ?? [] as $key => $labelKey) {
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $out[] = [
                'key' => $key,
                'label' => (string) $this->translator->trans($labelKey),
                'type' => 'string',
                'custom' => false,
            ];
        }

        return $this->cache[$type] = $out;
    }

    /** 字段标签，未知字段返回 null / label of a field, null when unknown */
    public function label(string $type, string $key): ?string
    {
        foreach ($this->schema($type) as $field) {
            if ($field['key'] === $key) {
                return $field['label'];
            }
        }

        return null;
    }

    /**
     * 读取对象上的字段值并格式化为展示文本 / read & format a field value.
     *
     * 只允许元数据里存在的字段（避免任意 getter 调用）。派生字段单独处理。
     * Only fields present in the metadata are allowed (no arbitrary getters).
     */
    public function value(string $type, object $entity, string $key): ?string
    {
        if (!\in_array($key, array_column($this->schema($type), 'key'), true)) {
            return null;
        }

        // 派生字段 / derived fields
        if ($key === 'salaryRange' && $entity instanceof PositionLevel) {
            return $this->salaryRange($entity);
        }
        if ($key === 'positionLevel' && $entity instanceof Employee) {
            $position = $this->safe(fn () => $entity->getPosition());
            $level = $position ? $this->safe(fn () => $position->getLevel()) : null;

            return $level ? $this->format($this->safe(fn () => $level->getName())) : null;
        }

        $value = null;
        $studly = ucfirst($key);
        foreach (['get'.$studly, 'is'.$studly, 'has'.$studly] as $getter) {
            if (method_exists($entity, $getter)) {
                $value = $this->safe(fn () => $entity->$getter());
                break;
            }
        }
        if ($value === null) {
            return null;
        }

        return $this->format($value);
    }

    private function salaryRange(PositionLevel $level): ?string
    {
        $min = $this->number($this->safe(fn () => $level->getSalaryMin()));
        $max = $this->number($this->safe(fn () => $level->getSalaryMax()));
        if ($min !== '' && $max !== '') {
            return $min.' - '.$max;
        }

        return $min !== '' ? $min : ($max !== '' ? $max : null);
    }

    private function number(mixed $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        return rtrim(rtrim(number_format((float) $value, 2, '.', ''), '0'), '.');
    }

    /** 安全调用 getter / safely call a getter */
    private function safe(callable $fn): mixed
    {
        try {
            return $fn();
        } catch (\Throwable) {
            return null;
        }
    }

    /** 值格式化 / format a raw value for display */
    private function format(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        if (\is_bool($value)) {
            return (string) $this->translator->trans($value ? 'common.yes' : 'common.no');
        }
        if ($value instanceof \DateTimeInterface) {
            return $value->format($value->format('H:i:s') === '00:00:00' ? 'Y-m-d' : 'Y-m-d H:i');
        }
        if (\is_object($value)) {
            foreach (['getName', 'getAlias', 'getLabel'] as $getter) {
                if (method_exists($value, $getter)) {
                    $name = $this->safe(fn () => $value->$getter());
                    if ($name !== null && $name !== '') {
                        return (string) $name;
                    }
                }
            }
            if (method_exists($value, '__toString')) {
                $text = $this->safe(fn () => (string) $value);

                return ($text === null || $text === '') ? null : $text;
            }

            return null;
        }
        if (\is_array($value)) {
            return $value === [] ? null : (string) json_encode($value, JSON_UNESCAPED_UNICODE);
        }
        if (is_scalar($value)) {
            $text = trim((string) $value);

            return $text === '' ? null : $text;
        }

        return null;
    }
}
