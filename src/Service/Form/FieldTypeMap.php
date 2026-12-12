<?php

namespace App\Service\Form;

use App\Form\Common\CountryRegionType;
use App\Form\Common\DepartmentType;
use App\Form\Common\RegionAddressType;
use App\Form\Common\SignatureType;
use App\Form\Common\SwitchType;
use App\Form\Common\TagsType;
use App\Form\Common\TransferType;
use App\Form\Common\TreeSelectType;
use Symfony\Bridge\Doctrine\Form\Type\EntityType;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\Extension\Core\Type\ColorType;
use Symfony\Component\Form\Extension\Core\Type\CountryType;
use Symfony\Component\Form\Extension\Core\Type\CurrencyType;
use Symfony\Component\Form\Extension\Core\Type\DateType;
use Symfony\Component\Form\Extension\Core\Type\DateTimeType;
use Symfony\Component\Form\Extension\Core\Type\EmailType;
use Symfony\Component\Form\Extension\Core\Type\FileType;
use Symfony\Component\Form\Extension\Core\Type\IntegerType;
use Symfony\Component\Form\Extension\Core\Type\LanguageType;
use Symfony\Component\Form\Extension\Core\Type\LocaleType;
use Symfony\Component\Form\Extension\Core\Type\MoneyType;
use Symfony\Component\Form\Extension\Core\Type\NumberType;
use Symfony\Component\Form\Extension\Core\Type\PercentType;
use Symfony\Component\Form\Extension\Core\Type\TelType;
use Symfony\Component\Form\Extension\Core\Type\TextareaType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\Extension\Core\Type\TimeType;
use Symfony\Component\Form\Extension\Core\Type\TimezoneType;
use Symfony\Component\Form\Extension\Core\Type\UrlType;
use Symfony\Component\Form\Extension\Core\Type\WeekType;

/**
 * 控件类型 ↔ 列类型 ↔ Form 类型的三向映射 / control → column → form type map.
 *
 * 这是设计器、模型生成与运行时表单之间唯一的类型字典：
 * 新增控件时只改这里，避免三处 switch 各自漂移。
 * Single source of truth for the control → column → form mapping.
 */
final class FieldTypeMap
{
    /**
     * 控件属性定义 / control definitions.
     *
     * - form：Symfony Form 类型
     * - column：Doctrine 列类型（null = 不建列）
     * - stores：是否入库
     * - relation：关系类型（entityRef = manyToOne，collection = oneToMany）
     */
    private const CONTROLS = [
        'string' => ['form' => TextType::class, 'column' => ['type' => 'string', 'length' => 255], 'stores' => true],
        'text' => ['form' => TextareaType::class, 'column' => ['type' => 'text'], 'stores' => true],
        'email' => ['form' => EmailType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'url' => ['form' => UrlType::class, 'column' => ['type' => 'string', 'length' => 512], 'stores' => true],
        'tel' => ['form' => TelType::class, 'column' => ['type' => 'string', 'length' => 32], 'stores' => true],
        'color' => ['form' => ColorType::class, 'column' => ['type' => 'string', 'length' => 16], 'stores' => true],
        'tags' => ['form' => TagsType::class, 'column' => ['type' => 'json'], 'stores' => true],

        'integer' => ['form' => IntegerType::class, 'column' => ['type' => 'integer'], 'stores' => true],
        'number' => ['form' => NumberType::class, 'column' => ['type' => 'decimal', 'precision' => 20, 'scale' => 6], 'stores' => true],
        'money' => ['form' => MoneyType::class, 'column' => ['type' => 'decimal', 'precision' => 12, 'scale' => 2], 'stores' => true],
        'percent' => ['form' => PercentType::class, 'column' => ['type' => 'decimal', 'precision' => 8, 'scale' => 4], 'stores' => true],
        'decimal' => ['form' => NumberType::class, 'column' => ['type' => 'decimal', 'precision' => 12, 'scale' => 2], 'stores' => true],

        'switch' => ['form' => SwitchType::class, 'column' => ['type' => 'boolean'], 'stores' => true],
        'boolean' => ['form' => SwitchType::class, 'column' => ['type' => 'boolean'], 'stores' => true],

        'date' => ['form' => DateType::class, 'column' => ['type' => 'date'], 'stores' => true],
        'datetime' => ['form' => DateTimeType::class, 'column' => ['type' => 'datetime'], 'stores' => true],
        'time' => ['form' => TimeType::class, 'column' => ['type' => 'time'], 'stores' => true],
        'week' => ['form' => WeekType::class, 'column' => ['type' => 'string', 'length' => 10], 'stores' => true],
        'month' => ['form' => TextType::class, 'column' => ['type' => 'string', 'length' => 10], 'stores' => true],
        'daterange' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'datetimerange' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],

        'select' => ['form' => ChoiceType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'enum' => ['form' => ChoiceType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'radio' => ['form' => ChoiceType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'checkbox' => ['form' => ChoiceType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'cascadeSelect' => ['form' => ChoiceType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'multiLevelSelect' => ['form' => ChoiceType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'treeSelect' => ['form' => TreeSelectType::class, 'column' => ['type' => 'string', 'length' => 191], 'stores' => true],
        'transfer' => ['form' => TransferType::class, 'column' => ['type' => 'json'], 'stores' => true],

        'user' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'department' => ['form' => DepartmentType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'company' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'position' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'positionLevel' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],

        'entity' => ['form' => EntityType::class, 'column' => null, 'stores' => true, 'relation' => 'manyToOne'],
        'entityRef' => ['form' => EntityType::class, 'column' => null, 'stores' => true, 'relation' => 'manyToOne'],
        'collection' => ['form' => \Symfony\Component\Form\Extension\Core\Type\CollectionType::class, 'column' => null, 'stores' => true, 'relation' => 'oneToMany'],

        'country' => ['form' => CountryType::class, 'column' => ['type' => 'string', 'length' => 2], 'stores' => true],
        'countryRegion' => ['form' => CountryRegionType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'language' => ['form' => LanguageType::class, 'column' => ['type' => 'string', 'length' => 10], 'stores' => true],
        'locale' => ['form' => LocaleType::class, 'column' => ['type' => 'string', 'length' => 10], 'stores' => true],
        'timezone' => ['form' => TimezoneType::class, 'column' => ['type' => 'string', 'length' => 64], 'stores' => true],
        'currency' => ['form' => CurrencyType::class, 'column' => ['type' => 'string', 'length' => 3], 'stores' => true],

        'regionAddress' => ['form' => RegionAddressType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'address' => ['form' => RegionAddressType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'relatedForm' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'location' => ['form' => TextType::class, 'column' => ['type' => 'json'], 'stores' => true],
        'signature' => ['form' => SignatureType::class, 'column' => ['type' => 'text'], 'stores' => true],

        'file' => ['form' => FileType::class, 'column' => ['type' => 'string', 'length' => 512], 'stores' => true],
        'image' => ['form' => FileType::class, 'column' => ['type' => 'string', 'length' => 512], 'stores' => true],
        'attachment' => ['form' => FileType::class, 'column' => ['type' => 'json'], 'stores' => true],

        // 有值但不入库：运行期计算或只读展示 / value-bearing but not stored
        'autoNumber' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'formula' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'relationSummary' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'duration' => ['form' => TextType::class, 'column' => null, 'stores' => false],

        // 纯展示 / display only
        'section' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'divider' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'layoutRow' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'textBlock' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'descriptionText' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'staticText' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'badge' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'graphic' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'progress' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'embed' => ['form' => TextType::class, 'column' => null, 'stores' => false],
        'link' => ['form' => TextType::class, 'column' => null, 'stores' => false],
    ];

    /**
     * 模型列允许的类型（供 BuildPlan / 模型生成使用）/ column types allowed in a plan.
     *
     * @return string[]
     */
    public static function columnTypes(): array
    {
        return ['string', 'text', 'integer', 'decimal', 'boolean', 'date', 'datetime', 'select', 'entity', 'department', 'user', 'email', 'file'];
    }

    /**
     * 设计器允许的控件类型 / control types accepted by the designer.
     *
     * @return string[]
     */
    public static function controlTypes(): array
    {
        return array_keys(self::CONTROLS);
    }

    public static function isKnown(string $controlType): bool
    {
        return isset(self::CONTROLS[$controlType]);
    }

    /**
     * 控件类型 → Symfony Form 类型 / control type → form type.
     */
    public static function formType(string $controlType): string
    {
        return self::CONTROLS[$controlType]['form'] ?? TextType::class;
    }

    /**
     * 控件类型 → Doctrine 列定义 / control type → column definition.
     *
     * @return array{type: string, length?: int, precision?: int, scale?: int}|null
     */
    public static function column(string $controlType, array $config = []): ?array
    {
        if (!isset(self::CONTROLS[$controlType])) {
            return ['type' => 'string', 'length' => 255];
        }

        $column = self::CONTROLS[$controlType]['column'];
        if (null === $column) {
            return null;
        }

        // 长度可由字段配置覆盖 / length can be overridden per field
        if (isset($config['length']) && isset($column['length'])) {
            $column['length'] = max(1, (int) $config['length']);
        }

        return $column;
    }

    /**
     * 是否落库 / whether the value is persisted.
     */
    public static function storesValue(string $controlType): bool
    {
        return (bool) (self::CONTROLS[$controlType]['stores'] ?? false);
    }

    /**
     * 关系类型（manyToOne / oneToMany），非关系控件返回 null。
     */
    public static function relation(string $controlType): ?string
    {
        return self::CONTROLS[$controlType]['relation'] ?? null;
    }
}
