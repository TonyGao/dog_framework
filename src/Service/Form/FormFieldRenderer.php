<?php

namespace App\Service\Form;

use App\Lib\Arr;
use App\Lib\Str;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Form\Common\CollectionEntryType;
use App\Form\Common\CountryRegionType;
use App\Form\Common\OptionTreeType;
use App\Form\Common\OrgSelectorType;
use App\Form\Common\RegionAddressType;
use App\Form\Common\TransferType;
use App\Form\Common\TreeChoiceType;
use App\Form\Common\TreeSelectType;
use App\Service\Form\StandaloneFieldStore;
use App\Service\System\LanguageNames;
use App\Service\System\SystemBasicConfigService;
use App\Service\System\SystemFormatService;
use App\Service\Organization\Option\OptionResolver;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bridge\Doctrine\Form\Type\EntityType;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\Extension\Core\Type\CollectionType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\FormEvent;
use Symfony\Component\Form\FormEvents;
use Symfony\Component\Form\FormFactoryInterface;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\Intl\Countries;
use Symfony\Component\Intl\Languages;
use Symfony\Component\Intl\Locales;
use Symfony\Component\Validator\Constraints\Email as EmailConstraint;
use Symfony\Component\Validator\Constraints\Range as RangeConstraint;
use Symfony\Component\Validator\Constraints\Regex as RegexConstraint;
use Twig\Environment as TwigEnvironment;

class FormFieldRenderer
{
    /**
     * 电话校验规则（正则主体，不含分隔符/锚点）/ phone rule bodies without delimiters.
     * 允许空值，必填由 Required/NotBlank 处理 / empty values are left to the required option.
     */
    private const TEL_RULE_PATTERNS = [
        'mobile' => '1[3-9]\d{9}',
        'landline' => '(?:0\d{2,3}-?)?\d{7,8}(?:-\d{1,6})?',
        'both' => '(?:1[3-9]\d{9}|(?:0\d{2,3}-?)?\d{7,8}(?:-\d{1,6})?)',
        // 国际号码（E.164 风格）：可选 +，7-15 位数字
        'international' => '\+?[1-9]\d{6,14}',
    ];

    private EntityManagerInterface $em;
    private FormFactoryInterface $formFactory;
    private TwigEnvironment $twig;
    private OptionResolver $optionResolver;
    private StandaloneFieldStore $standaloneStore;
    private ViewFieldSnapshotService $snapshotStore;
    private SystemBasicConfigService $basicConfig;
    private SystemFormatService $formats;

    public function __construct(
        EntityManagerInterface $em,
        FormFactoryInterface $formFactory,
        TwigEnvironment $twig,
        OptionResolver $optionResolver,
        StandaloneFieldStore $standaloneStore,
        ViewFieldSnapshotService $snapshotStore,
        SystemBasicConfigService $basicConfig,
        SystemFormatService $formats
    ) {
        $this->em = $em;
        $this->formFactory = $formFactory;
        $this->twig = $twig;
        $this->optionResolver = $optionResolver;
        $this->standaloneStore = $standaloneStore;
        $this->snapshotStore = $snapshotStore;
        $this->basicConfig = $basicConfig;
        $this->formats = $formats;
    }

    /**
     * Build a Symfony Form from View + ViewField records (no HTML rendering).
     *
     * 传入 $version 时优先读取该版本的字段快照（§10.8），无快照回退工作集。
     * When $version is given the per-version field snapshot is used, falling back
     * to the working set for legacy data.
     *
     * @param View   $view  The view with formEntity set
     * @param object $data  The underlying entity instance
     * @return array{formView: \Symfony\Component\Form\FormView, form: \Symfony\Component\Form\FormInterface, fields: array}
     */
    public function build(View $view, object $data, array $generalConfig = [], ?string $version = null): array
    {
        $fields = null;
        if (null !== $version && '' !== $version && null !== $this->snapshotStore->find($view, $version)) {
            $fields = $this->snapshotStore->toViewFields($view, $version);
        }
        if (null === $fields) {
            $fields = $this->em->getRepository(ViewField::class)
                ->findBy(['view' => $view], ['sortOrder' => 'ASC']);
        }

        $builder = $this->formFactory->createBuilder(
            \Symfony\Component\Form\Extension\Core\Type\FormType::class,
            $data
        );

        foreach ($fields as $field) {
            $this->addFieldToBuilder($builder, $field, $generalConfig);
        }

        $this->bindStandaloneFields($builder, $view, $fields, $data);
        $this->bindDesignerDefaults($builder, $fields);

        $form = $builder->getForm();
        $formView = $form->createView();

        return ['formView' => $formView, 'form' => $form, 'fields' => $fields];
    }

    /**
     * Build a Symfony Form from View + ViewField records and render to HTML.
     *
     * @param View   $view       The view with formEntity set
     * @param object $data       The underlying entity instance (e.g. Corporation)
     * @param bool   $editorMode Whether to render with editor wrappers (dashed borders, .ef-component)
     * @param array  $formAttr   HTML attributes for the <form> tag (e.g. ['style' => 'width: 450px;'])
     * @return array{formView: \Symfony\Component\Form\FormView, html: string}
     */
    public function render(View $view, object $data, bool $editorMode = false, array $formAttr = [], array $generalConfig = [], ?string $version = null, ?array $result = null): array
    {
        $result = $result ?? $this->build($view, $data, $generalConfig, $version);

        // 从 View.sectionConfig 推导 formAttr（仅非编辑器模式时生效）
        $sc = $view->getSectionConfig();
        if (!empty($sc['contentWidth'])) {
            if ($sc['contentWidth'] === 'boxed' && !empty($sc['width'])) {
                $unit = $sc['unit'] ?? 'px';
                $styleVal = 'width: ' . $sc['width'] . $unit;
            } else {
                $styleVal = 'width: 100%';
            }
            $existingStyle = $formAttr['style'] ?? '';
            $formAttr['style'] = $existingStyle ? $existingStyle . '; ' . $styleVal : $styleVal;
        }

        $html = $this->twig->render('admin/platform/form/_form_fields.html.twig', [
            'form' => $result['formView'],
            'fields' => $result['fields'],
            'editor_mode' => $editorMode,
            'form_attr' => $formAttr,
            'general_config' => $generalConfig,
            'section_config' => $sc,
        ]);

        return ['formView' => $result['formView'], 'html' => $html, 'form' => $result['form']];
    }

    /**
     * 视图绑定模型后，字段名是否为模型属性 / whether the field maps to a model property.
     *
     * 已发布模型（P3.2）下字段没有 ViewField.entity 也能映射：按属性名判断。
     * With a published model the field maps by property name even without ViewField.entity.
     */
    private function isMappedProperty(?View $view, string $fieldName): bool
    {
        $meta = $this->modelMetadata($view, null);
        if (null === $meta) {
            return false;
        }

        return $meta->hasField($fieldName) || $meta->hasAssociation($fieldName);
    }

    /**
     * 明细子模型类（按约定：父类 FQN + 字段名）/ child model class by convention.
     *
     * @param array<int, array<string, mixed>> $entryFields
     */
    private function childClassFor(?View $view, string $fieldName, array $entryFields): ?string
    {
        $entity = $view->getFormEntity();
        if (null === $entity || !$entity->getFqn()) {
            return null;
        }

        $child = $entity->getFqn().str_replace('_', '', ucwords($fieldName, '_'));
        if (!class_exists($child)) {
            return null;
        }

        try {
            $meta = $this->em->getClassMetadata($child);
        } catch (\Throwable) {
            return null;
        }

        // 子字段必须都是子类属性，否则映射会报错 / every entry field must exist on the child
        foreach ($entryFields as $entry) {
            $name = \is_array($entry) ? (string) ($entry['name'] ?? '') : '';
            if ('' === $name) {
                continue;
            }
            if (!$meta->hasField($name) && !$meta->hasAssociation($name)) {
                return null;
            }
        }

        return $child;
    }

    private function modelMetadata(?View $view, ?string $class = null): ?\Doctrine\ORM\Mapping\ClassMetadata
    {
        if (null === $view && null === $class) {
            return null;
        }

        $fqn = $class ?: (string) $view?->getFormEntity()?->getFqn();
        if ('' === $fqn || !class_exists($fqn)) {
            return null;
        }

        try {
            return $this->em->getClassMetadata($fqn);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * 为独立控件绑定读写事件：渲染时回填值，提交有效时保存值。
     * Bind read/write events for standalone controls: prefill on render, persist on valid submit.
     *
     * @param ViewField[] $fields
     */
    private function bindStandaloneFields(FormBuilderInterface $builder, View $view, array $fields, object $data): void
    {
        if (!\is_object($data)) {
            return;
        }

        // 独立控件：字段名 => 字段类型 / standalone controls: field name => field type
        $standalone = [];
        $standaloneConfigs = [];
        foreach ($fields as $field) {
            if (null === $field->getEntity()) {
                $standalone[$field->getFieldName()] = (string) $field->getFieldType();
                $standaloneConfigs[$field->getFieldName()] = $field->getConfig() ?? [];
            }
        }
        if ([] === $standalone) {
            return;
        }

        // 不参与存储的控件（上传/纯展示）/ controls excluded from storage (upload / display-only)
        $skipSave = ['file', 'image', 'attachment', 'embed', 'divider', 'descriptionText', 'link', 'staticText', 'badge', 'graphic', 'progress', 'autoNumber'];

        $builder->addEventListener(FormEvents::POST_SET_DATA, function (FormEvent $event) use ($view, $standalone, $standaloneConfigs): void {
            $form = $event->getForm();
            $owner = $event->getData();
            if (!\is_object($owner)) {
                return;
            }
            $values = $this->standaloneStore->load($view, $owner);
            foreach ($standalone as $name => $type) {
                if (!$form->has($name)) {
                    continue;
                }
                if (array_key_exists($name, $values)) {
                    $form->get($name)->setData($this->restoreValue($type, $values[$name]));
                    continue;
                }
                // 没有已存值：应用设计器默认值（仅下拉菜单，避免影响其它控件的既有回填逻辑）
                // No stored value: apply the designer default (select only, leaving other controls as-is).
                $this->applyDesignerDefault($form->get($name), $type, $standaloneConfigs[$name] ?? []);
            }
        });

        $builder->addEventListener(FormEvents::POST_SUBMIT, function (FormEvent $event) use ($view, $standalone, $standaloneConfigs, $skipSave): void {
            $form = $event->getForm();
            if (!$form->isSubmitted()) {
                return;
            }
            try {
                if (!$form->isValid()) {
                    return;
                }
            } catch (\Throwable $e) {
                // 校验尚未就绪时放行 / proceed when validation is not ready yet
            }
            $owner = $form->getData();
            if (!\is_object($owner)) {
                return;
            }
            $values = [];
            foreach ($standalone as $name => $type) {
                if (\in_array($type, $skipSave, true) || !$form->has($name)) {
                    continue;
                }
                $values[$name] = $form->get($name)->getData();
            }

            // 服务端二次计算：公式字段 / server-side recompute for formula fields
            $this->recomputeFormulas($standalone, $standaloneConfigs, $values);

            // 关联明细汇总：对来源集合字段某列聚合 / related summary: aggregate a column of a source collection
            foreach ($standalone as $name => $type) {
                if ('relationSummary' !== $type) {
                    continue;
                }
                $cfg = $standaloneConfigs[$name] ?? [];
                $src = (string) ($cfg['sourceField'] ?? '');
                $col = (string) ($cfg['column'] ?? '');
                if ('' === $src || '' === $col || !isset($values[$src]) || !\is_array($values[$src])) {
                    continue;
                }
                $numbers = [];
                foreach ($values[$src] as $row) {
                    if (\is_array($row)) {
                        $raw = $row[$col] ?? null;
                    } elseif (\is_object($row) && isset($row->{$col})) {
                        $raw = $row->{$col};
                    } else {
                        $raw = null;
                    }
                    if (null !== $raw && '' !== $raw && is_numeric($raw)) {
                        $numbers[] = (float) $raw;
                    }
                }
                $agg = (string) ($cfg['aggregate'] ?? 'sum');
                $scale = (int) ($cfg['scale'] ?? 2);
                $scale = max(0, min(10, $scale));
                switch ($agg) {
                    case 'count':
                        $result = \count($numbers);
                        break;
                    case 'avg':
                        $result = [] === $numbers ? 0.0 : array_sum($numbers) / \count($numbers);
                        break;
                    case 'min':
                        $result = [] === $numbers ? 0.0 : min($numbers);
                        break;
                    case 'max':
                        $result = [] === $numbers ? 0.0 : max($numbers);
                        break;
                    case 'sum':
                    default:
                        $result = array_sum($numbers);
                        break;
                }
                $values[$name] = 'count' === $agg ? (int) $result : round((float) $result, $scale);
            }

            $this->standaloneStore->save($view, $owner, $values);
        });
    }

    /**
     * 服务端复算所有公式字段 / recompute every formula field.
     *
     * 多轮计算让「公式引用公式」也能收敛；表达式中的明细聚合 `SUM(f_items.amount)` /
     * `AVG` / `MIN` / `MAX` / `COUNT` 先从明细行取值算成数字，再交给 ExpressionLanguage。
     * Several passes let formula→formula chains settle. Detail aggregates over a collection
     * (sum/avg/min/max/count of a column) are reduced to a number before ExpressionLanguage.
     *
     * @param array<string, string> $standalone 字段名 => 类型 / field name => type
     * @param array<string, array>  $configs    字段名 => 配置 / field name => config
     * @param array<string, mixed>  $values     待保存的独立控件值 / standalone values to persist
     */
    private function recomputeFormulas(array $standalone, array $configs, array &$values): void
    {
        $formulas = [];
        foreach ($standalone as $name => $type) {
            if ('formula' !== $type) {
                continue;
            }
            $cfg = $configs[$name] ?? [];
            $expr = trim((string) ($cfg['formula'] ?? ''));
            if ('' === $expr) {
                continue;
            }
            $formulas[$name] = ['expr' => $expr, 'config' => $cfg];
        }
        if ([] === $formulas) {
            return;
        }

        $exprLang = $this->createFormulaLanguage();
        $snapshot = static function (array $values): array {
            $out = [];
            foreach ($values as $k => $v) {
                $out[$k] = (\is_scalar($v) || null === $v) ? (string) $v : '';
            }
            return $out;
        };

        for ($pass = 0; $pass < 8; $pass++) {
            $before = $snapshot($values);
            foreach ($formulas as $name => $formula) {
                $vars = [];
                foreach ($values as $k => $v) {
                    if (\is_scalar($v) && '' !== $v) {
                        $vars[$k] = is_numeric($v) ? $v + 0 : $v;
                    }
                }
                $expr = $this->reduceCollectionAggregates($formula['expr'], $values);
                try {
                    $result = $exprLang->evaluate($expr, $vars);
                } catch (\Throwable) {
                    // 求值失败：保留已提交的值 / keep the submitted value on failure
                    continue;
                }
                if (!is_numeric($result)) {
                    $values[$name] = $result;
                    continue;
                }
                $cfg = $formula['config'];
                $result = round((float) $result, (int) ($cfg['scale'] ?? 2));
                $min = $cfg['min'] ?? null;
                $max = $cfg['max'] ?? null;
                if (null !== $min && '' !== $min && $result < (float) $min) {
                    $result = (float) $min;
                }
                if (null !== $max && '' !== $max && $result > (float) $max) {
                    $result = (float) $max;
                }
                $values[$name] = $result;
            }
            if ($snapshot($values) === $before) {
                break;
            }
        }
    }

    /**
     * 计算公式用的 ExpressionLanguage：注册与前端 formula.js 一致的函数。
     * ExpressionLanguage for formulas, with the same functions the client engine exposes.
     */
    private function createFormulaLanguage(): \Symfony\Component\ExpressionLanguage\ExpressionLanguage
    {
        $exprLang = new \Symfony\Component\ExpressionLanguage\ExpressionLanguage();
        $numbers = static function (array $args): array {
            $out = [];
            foreach ($args as $value) {
                if (is_numeric($value)) {
                    $out[] = (float) $value;
                }
            }
            return $out;
        };

        // 注意：本版本 ExpressionLanguage 的求值器第一个参数是变量表 / the evaluator receives $values first
        $exprLang->register('ROUND', static fn ($x, $n = 0) => sprintf('round(%s, %d)', $x, (int) $n),
            static fn (array $vars, $x, $n = 0) => round((float) $x, (int) $n));
        $exprLang->register('ABS', static fn ($x) => sprintf('abs(%s)', $x),
            static fn (array $vars, $x) => abs((float) $x));
        $exprLang->register('CEIL', static fn ($x) => sprintf('ceil(%s)', $x),
            static fn (array $vars, $x) => ceil((float) $x));
        $exprLang->register('FLOOR', static fn ($x) => sprintf('floor(%s)', $x),
            static fn (array $vars, $x) => floor((float) $x));
        $exprLang->register('MIN', static fn (...$args) => 'min(' . implode(', ', $args) . ')',
            static fn (array $vars, ...$args) => [] === $numbers($args) ? 0.0 : min($numbers($args)));
        $exprLang->register('MAX', static fn (...$args) => 'max(' . implode(', ', $args) . ')',
            static fn (array $vars, ...$args) => [] === $numbers($args) ? 0.0 : max($numbers($args)));
        $exprLang->register('SUM', static fn (...$args) => '(' . implode(' + ', $args ?: ['0']) . ')',
            static fn (array $vars, ...$args) => array_sum($numbers($args)));
        $exprLang->register('AVG', static fn (...$args) => '((' . implode(' + ', $args ?: ['0']) . ') / ' . max(1, count($args)) . ')',
            static function (array $vars, ...$args) use ($numbers) {
                $list = $numbers($args);
                return [] === $list ? 0.0 : array_sum($list) / \count($list);
            });
        $exprLang->register('COUNT', static fn (...$args) => (string) count($args),
            static fn (array $vars, ...$args) => \count($numbers($args)));

        return $exprLang;
    }

    /**
     * 把明细聚合 `SUM/AVG/MIN/MAX/COUNT(f_items.column)` 替换成数字字面量。
     * Replace collection aggregates with numeric literals so the rest can be evaluated.
     * 计数按「该列有值的行数」计算 / count counts rows whose column has a value.
     */
    private function reduceCollectionAggregates(string $expr, array $values): string
    {
        $pattern = '/\b(SUM|AVG|MIN|MAX|COUNT)\s*\(\s*([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)\s*\)/i';

        return (string) preg_replace_callback($pattern, static function (array $m) use ($values): string {
            $fn = strtoupper($m[1]);
            $rows = $values[$m[2]] ?? null;
            if (!\is_array($rows)) {
                return '0';
            }
            $column = $m[3];
            $numbers = [];
            foreach ($rows as $row) {
                $raw = null;
                if (\is_array($row)) {
                    $raw = $row[$column] ?? null;
                } elseif (\is_object($row)) {
                    $raw = $row->{$column} ?? null;
                }
                if (null === $raw || '' === $raw || !is_numeric($raw)) {
                    continue;
                }
                $numbers[] = (float) $raw;
            }
            if ('COUNT' === $fn) {
                return (string) \count($numbers);
            }
            if ([] === $numbers) {
                return '0';
            }
            $result = match ($fn) {
                'AVG' => array_sum($numbers) / \count($numbers),
                'MIN' => min($numbers),
                'MAX' => max($numbers),
                default => array_sum($numbers),
            };
            return is_finite($result) ? var_export((float) $result, true) : '0';
        }, $expr);
    }

    /**
     * 还原存储值以适配字段模型（日期类型转 DateTime）。
     * Restore a stored value into the field's model (dates back to DateTime).
     */
    /**
     * 应用设计器「国家地区 / 国家地区（多级）」默认值。
     * Apply designer defaults for country & country-region controls when the field is empty.
     */
    private function bindDesignerDefaults(FormBuilderInterface $builder, array $fields): void
    {
        $defaults = [];
        foreach ($fields as $field) {
            if (!$field instanceof ViewField) {
                continue;
            }
            $type = (string) $field->getFieldType();
            if (!\in_array($type, ['country', 'countryRegion', 'language', 'locale'], true)) {
                continue;
            }
            $config = $field->getConfig() ?? [];
            $raw = $config['defaultValue'] ?? null;
            if (null === $raw || '' === trim((string) $raw)) {
                continue;
            }
            $isLocale = 'locale' === $type || ('language' === $type && !empty($config['useLocale']));
            $defaults[(string) $field->getFieldName()] = [$type, $raw, $isLocale];
        }
        if ([] === $defaults) {
            return;
        }

        $builder->addEventListener(FormEvents::POST_SET_DATA, function (FormEvent $event) use ($defaults): void {
            $form = $event->getForm();
            foreach ($defaults as $name => [$type, $raw, $isLocale]) {
                if (!$form->has($name)) {
                    continue;
                }
                $child = $form->get($name);
                if ('country' === $type) {
                    if (!$this->isEmptyScalarValue($child->getData())) {
                        continue;
                    }
                    $code = $this->normalizeCountryDefault($raw);
                    if (null === $code) {
                        continue;
                    }
                    try {
                        $child->setData($code);
                    } catch (\Throwable) {
                        // 非法默认值不影响正常渲染 / invalid default must not break rendering
                    }
                    continue;
                }
                if ('language' === $type || 'locale' === $type) {
                    if (!$this->isEmptyScalarValue($child->getData())) {
                        continue;
                    }
                    $code = $isLocale ? $this->normalizeLocaleDefault($raw) : $this->normalizeLanguageDefault($raw);
                    if (null === $code) {
                        continue;
                    }
                    try {
                        $child->setData($code);
                    } catch (\Throwable) {
                        // 非法默认值不影响正常渲染 / invalid default must not break rendering
                    }
                    continue;
                }
                if (!$this->isEmptyCountryRegionValue($child->getData())) {
                    continue;
                }
                $value = $this->normalizeCountryRegionDefault($raw);
                if (null === $value) {
                    continue;
                }
                try {
                    $child->setData($value);
                } catch (\Throwable) {
                    // 非法默认值不影响正常渲染 / invalid default must not break rendering
                }
            }
        });
    }

    /** 标量默认值（国家/语言）是否为空 / whether a scalar field value is empty. */
    private function isEmptyScalarValue($value): bool
    {
        if (null === $value || [] === $value) {
            return true;
        }
        if (\is_array($value)) {
            return [] === array_filter($value, static fn ($v): bool => null !== $v && '' !== trim((string) $v));
        }

        return '' === trim((string) $value);
    }

    /** 多级国家地区默认值是否为空（已存的空 JSON 仍视为已有存储值，不回退默认值）/ whether a country-region value is unset. */
    private function isEmptyCountryRegionValue($value): bool
    {
        if (null === $value || [] === $value) {
            return true;
        }
        if (\is_array($value)) {
            return [] === array_filter($value, static fn ($v): bool => null !== $v && '' !== trim((string) $v));
        }

        return '' === trim((string) $value);
    }

    /** 规范化国家默认值为 ISO 3166-1 alpha-2 / normalize the country default to an ISO alpha-2 code. */
    private function normalizeCountryDefault($raw): ?string
    {
        $code = strtoupper(trim((string) $raw));
        if (!preg_match('/^[A-Z]{2}$/', $code)) {
            return null;
        }
        try {
            $names = Countries::getNames('en');
        } catch (\Throwable) {
            return null;
        }

        return isset($names[$code]) ? $code : null;
    }

    /** 规范化语言默认值为 symfony/intl 语言代码 / normalize a language default to a symfony/intl language code. */
    private function normalizeLanguageDefault($raw): ?string
    {
        $code = trim((string) $raw);
        if ('' === $code) {
            return null;
        }
        try {
            $names = Languages::getNames('en');
        } catch (\Throwable) {
            return null;
        }
        $needle = strtolower(str_replace('-', '_', $code));
        if (isset($names[$needle])) {
            return $needle;
        }
        foreach (array_keys($names) as $key) {
            if (strtolower((string) $key) === $needle) {
                return (string) $key;
            }
        }

        return null;
    }

    /** 规范化区域设置（Locale）默认值为 symfony/intl Locale 代码 / normalize a locale default to a symfony/intl locale code. */
    private function normalizeLocaleDefault($raw): ?string
    {
        $code = trim((string) $raw);
        if ('' === $code) {
            return null;
        }
        try {
            $names = Locales::getNames('en');
        } catch (\Throwable) {
            return null;
        }
        if (isset($names[$code])) {
            return $code;
        }
        $needle = strtolower(str_replace('-', '_', $code));
        foreach (array_keys($names) as $key) {
            if (strtolower((string) $key) === $needle) {
                return (string) $key;
            }
        }

        return null;
    }

    /**
     * 规范化「国家地区（多级）」默认值 JSON / normalize the country-region default JSON.
     *
     * 只保留合法国家、一级行政区与城市；无效的下一级会被清空，国家无效则忽略整个默认值。
     * Keep a valid country, region and city; invalid child levels are cleared, invalid country drops the default.
     */
    private function normalizeCountryRegionDefault($raw): ?string
    {
        $data = $raw;
        if (\is_string($data)) {
            $decoded = json_decode(trim($data), true);
            if (!\is_array($decoded)) {
                return null;
            }
            $data = $decoded;
        }
        if (!\is_array($data)) {
            return null;
        }
        if (array_is_list($data)) {
            $data = [
                'country' => $data[0] ?? '',
                'region' => $data[1] ?? '',
                'city' => $data[2] ?? '',
            ];
        }
        $country = strtoupper(trim((string) ($data['country'] ?? '')));
        if (!preg_match('/^[A-Z]{2}$/', $country)) {
            return null;
        }
        try {
            $names = Countries::getNames('en');
        } catch (\Throwable) {
            return null;
        }
        if (!isset($names[$country])) {
            return null;
        }

        $region = strtoupper(trim((string) ($data['region'] ?? '')));
        if ('' !== $region) {
            $regions = array_column(CountryRegionOptions::regions($country, 'en'), 'value');
            if (!\in_array($region, $regions, true)) {
                $region = '';
            }
        }
        $city = trim((string) ($data['city'] ?? ''));
        if ('' === $region) {
            $city = '';
        } elseif ('' !== $city) {
            $cities = array_column(CountryRegionOptions::cities($country, $region, 'en'), 'value');
            if (!\in_array($city, $cities, true)) {
                $city = '';
            }
        }

        $encoded = json_encode(['country' => $country, 'region' => $region, 'city' => $city], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return false === $encoded ? null : $encoded;
    }

    /**
     * 无已存值时应用设计器默认值（下拉 / 单选 / 复选）。
     * Apply the designer default when nothing is stored yet (select / radio / checkbox).
     */
    private function applyDesignerDefault(FormInterface $field, string $type, array $config): void
    {
        if (!\in_array($type, ['select', 'radio', 'checkbox'], true)) {
            return;
        }
        $default = $config['defaultValue'] ?? null;
        if (null === $default || '' === $default) {
            return;
        }
        $value = $default;
        if (\is_string($value)) {
            $trimmed = trim($value);
            if (str_starts_with($trimmed, '[')) {
                $decoded = json_decode($trimmed, true);
                $value = \is_array($decoded) ? array_values(array_map('strval', $decoded)) : [];
            }
        }
        // 复选始终是多值；单选/下拉按配置 multiple / checkbox is always multi-valued
        $multiple = 'checkbox' === $type || !empty($config['multiple']);
        if ($multiple) {
            $value = \is_array($value) ? $value : [$value];
        } elseif (\is_array($value)) {
            $value = $value[0] ?? null;
        }
        if (null === $value || [] === $value || '' === $value) {
            return;
        }
        $value = $this->mapDesignerDefaultToChoices($field, $value, $multiple);
        if (null === $value || [] === $value || '' === $value) {
            return;
        }
        try {
            $field->setData($value);
        } catch (\Throwable) {
            // 默认值已不在选项里：忽略 / the default no longer matches a choice: ignore it
        }
    }

    /**
     * 把设计器默认值映射到表单选项值：优先按 value，其次兼容旧数据里的 label。
     * Map designer defaults to form choice values: by value first, then fall back to a legacy label.
     *
     * @param string|list<string> $value
     * @return string|list<string>|null
     */
    private function mapDesignerDefaultToChoices(FormInterface $field, $value, bool $multiple)
    {
        $choices = $field->getConfig()->getOption('choices');
        if (!\is_array($choices) || [] === $choices) {
            return $value;
        }
        $allowed = [];
        foreach ($choices as $choiceValue) {
            $allowed[(string) $choiceValue] = (string) $choiceValue;
        }
        $resolve = static function ($item) use ($choices, $allowed): ?string {
            $item = trim((string) $item);
            if ('' === $item) {
                return null;
            }
            if (isset($allowed[$item])) {
                return $allowed[$item];
            }
            // 旧设计可能把 label 写进默认值 / legacy designs may store the label
            return \array_key_exists($item, $choices) ? (string) $choices[$item] : null;
        };
        if ($multiple) {
            $out = [];
            foreach ((array) $value as $item) {
                $resolved = $resolve($item);
                if (null !== $resolved && !\in_array($resolved, $out, true)) {
                    $out[] = $resolved;
                }
            }

            return $out;
        }

        return $resolve($value);
    }

    /**
     * 把带 parent 的扁平内联选项建成树 / build a tree from flat inline choices with parent.
     *
     * @param list<array{value?:string,label?:string,parent?:string}> $choices
     * @return list<array{value:string,label:string,children:list<array>}>
     */
    private function buildChoiceTree(array $choices): array
    {
        $meta = [];
        $order = [];
        foreach ($choices as $choice) {
            if (!\is_array($choice)) {
                continue;
            }
            $label = trim((string) ($choice['label'] ?? ''));
            $value = trim((string) ($choice['value'] ?? ''));
            if ('' === $value && '' === $label) {
                continue;
            }
            if ('' === $value) {
                $value = $label;
            }
            if ('' === $label) {
                $label = $value;
            }
            if (isset($meta[$value])) {
                continue;
            }
            $parent = trim((string) ($choice['parent'] ?? ''));
            if ($parent === $value) {
                $parent = '';
            }
            $meta[$value] = ['value' => $value, 'label' => $label, 'parent' => $parent];
            $order[] = $value;
        }

        $childrenByParent = ['' => []];
        $seen = [];
        foreach ($order as $value) {
            $parent = (string) $meta[$value]['parent'];
            if ('' !== $parent && !isset($seen[$parent])) {
                $parent = '';
            }
            $meta[$value]['parent'] = $parent;
            $childrenByParent[$parent][] = $value;
            $seen[$value] = true;
        }

        $build = function (string $parent) use (&$build, $childrenByParent, $meta): array {
            $out = [];
            foreach ($childrenByParent[$parent] ?? [] as $value) {
                $out[] = [
                    'value' => $value,
                    'label' => $meta[$value]['label'],
                    'children' => $build($value),
                ];
            }

            return $out;
        };

        return $build('');
    }

    private function restoreValue(string $type, $value)
    {
        if (\is_string($value) && '' !== $value && \in_array($type, ['date', 'datetime', 'time', 'month'], true)) {
            try {
                return new \DateTimeImmutable($value);
            } catch (\Throwable $e) {
                return $value;
            }
        }

        return $value;
    }

    /**
     * 解析电话控件的校验规则 / resolve the phone rule for a tel field.
     *
     * 规则为 none 或自定义正则非法时返回空 pattern（不校验）。
     * Returns an empty pattern (no validation) for "none" or an invalid custom regex.
     *
     * @return array{pattern: ?string, message: ?string}
     */
    private function resolveTelRule(array $config): array
    {
        $rule = (string) ($config['phoneRule'] ?? ($this->basicConfig->getConfig()['default_phone_rule'] ?? 'mobile'));

        if ('none' === $rule) {
            return ['pattern' => null, 'message' => null];
        }

        if ('custom' === $rule) {
            $pattern = trim((string) ($config['phoneRegex'] ?? ''));
            // 允许用户写 ^...$，统一剥掉锚点后自行包裹 / accept ^...$ but normalize anchors
            if (str_starts_with($pattern, '^')) {
                $pattern = substr($pattern, 1);
            }
            if (str_ends_with($pattern, '$') && !str_ends_with($pattern, '\\$')) {
                $pattern = substr($pattern, 0, -1);
            }
            $compiled = '~^(?:'.str_replace('~', '\~', $pattern).')?$~';
            if ('' === $pattern || false === @preg_match($compiled, '')) {
                return ['pattern' => null, 'message' => null];
            }

            return ['pattern' => $pattern, 'message' => 'phone.custom.invalid'];
        }

        if (!isset(self::TEL_RULE_PATTERNS[$rule])) {
            $rule = 'mobile';
        }

        return ['pattern' => self::TEL_RULE_PATTERNS[$rule], 'message' => 'phone.'.$rule.'.invalid'];
    }

    private function addFieldToBuilder(FormBuilderInterface $builder, ViewField $field, array $generalConfig = []): void
    {
        $fieldName = $field->getFieldName();
        $config = $field->getConfig() ?? [];
        $fieldType = $field->getFieldType();

        // 布局/纯展示控件不生成表单域（由模板直接渲染）/ layout & display-only controls render markup only
        if (\in_array($fieldType, ['section', 'divider', 'layoutRow', 'descriptionText', 'textBlock', 'link', 'embed', 'staticText', 'badge', 'graphic', 'progress', 'aiFill'], true)) {
            return;
        }

        $label = $config['label'] ?? $field->getFieldLabel();
        $required = $config['required'] ?? false;
        $placeholder = $config['placeholder'] ?? null;
        $validation = $config['validation'] ?? [];
        $view = $field->getView();

        $attr = Arr::transValtoAttr($validation);
        // 移除 attr['required']，required HTML 属性应由 form 的 required 选项控制，
        // 而非 attr 数组。否则 `required="false"` 会渲染到 input 上，
        // 而在 HTML5 中布尔属性只要存在即视为 true。
        unset($attr['required']);
        if ($placeholder) {
            $attr['placeholder'] = $placeholder;
        }

        if (!empty($config['height'])) {
            $h = $config['height'];
            // textarea（fieldType='text'）：兼容旧像素值（>20），归一行数
            if ($fieldType === 'text' && $h > 20) {
                $h = max(1, (int) round($h / 14));
            }
            $attr['height'] = $h;
        }
        if (isset($config['rounded'])) {
            $attr['rounded'] = $config['rounded'];
        }
        if (!empty($config['formOptions'])) {
            if (isset($config['formOptions']['rows'])) {
                $attr['rows'] = $config['formOptions']['rows'];
            }
            if (isset($config['formOptions']['autosize'])) {
                $attr['autosize'] = $config['formOptions']['autosize'];
            }
        }

        if (!empty($config['regularBg']) && strtoupper($config['regularBg']) !== '#FFFFFF') {
            $attr['data-regular-bg'] = $config['regularBg'];
        }
        if (!empty($config['requiredBg'])) {
            $bg = $config['requiredBg'];
            if (strtoupper($bg) === '#FFF2E8' && !empty($generalConfig['requiredBg'])) {
                $bg = $generalConfig['requiredBg'];
            }
            $attr['data-required-bg'] = $bg;
        }

        $formType = $fieldType ? Str::convertFormType($fieldType) : TextType::class;

        $options = [
            'label' => $label,
            'attr' => $attr,
            'required' => $required,
        ];

        // 语言控件：默认按语言选择；开启「采用区域设置（Locale）」时切换为 Locale 选项
        // Language control: language options by default; "Use locale" switches to Locale options.
        $useLocale = 'locale' === $fieldType || ('language' === $fieldType && !empty($config['useLocale']));
        if ('language' === $fieldType && $useLocale) {
            $localeChoices = [];
            foreach (Locales::getNames(\Locale::getDefault()) as $code => $localeLabel) {
                $localeChoices[(string) $localeLabel] = (string) $code;
            }
            $formType = ChoiceType::class;
            $options['choices'] = $localeChoices;
            $options['choice_translation_domain'] = false;
        } elseif ('language' === $fieldType) {
            // 用统一的本地化名称补齐 symfony/intl zh_CN 缺失的稀有语言中文名
            // Use unified localized names to fill missing zh_CN rare-language names.
            $languageChoices = [];
            foreach (LanguageNames::names(\Locale::getDefault()) as $code => $languageLabel) {
                $languageChoices[(string) $languageLabel] = (string) $code;
            }
            $formType = ChoiceType::class;
            $options['choices'] = $languageChoices;
            $options['choice_translation_domain'] = false;
        }

        // 邮箱格式：服务端补 Email 约束（标准/独立控件都生效）。
        // Email format: add a server-side Email constraint (mapped and standalone controls).
        if ('email' === $fieldType) {
            $constraints = $options['constraints'] ?? [];
            if (!\is_array($constraints)) {
                $constraints = [$constraints];
            }
            $constraints[] = new EmailConstraint([
                'mode' => EmailConstraint::VALIDATION_MODE_STRICT,
            ]);
            $options['constraints'] = $constraints;
        }

        // 电话格式：按设计器「校验规则」补 Regex 约束，并给浏览器端 pattern 属性。
        // Phone format: a Regex constraint from the designer rule, plus a browser-side pattern.
        if ('tel' === $fieldType) {
            $telRule = $this->resolveTelRule($config);
            if (null !== $telRule['pattern']) {
                $constraints = $options['constraints'] ?? [];
                if (!\is_array($constraints)) {
                    $constraints = [$constraints];
                }
                $constraints[] = new RegexConstraint(
                    pattern: '~^(?:'.$telRule['pattern'].')?$~',
                    message: $telRule['message'],
                );
                $options['constraints'] = $constraints;
                $options['attr']['pattern'] = $telRule['pattern'];
            }
        }

        // 通用配置 / common config: description, hide label, readonly, default value
        if (!empty($config['description'])) {
            $options['help'] = (string) $config['description'];
        }
        if (!empty($config['hideLabel'])) {
            $options['label'] = false;
        }
        if (!empty($config['readonly'])) {
            $options['attr']['readonly'] = 'readonly';
        }
        if (isset($config['defaultValue']) && null !== $config['defaultValue'] && '' !== (string) $config['defaultValue']) {
            $options['attr']['data-default'] = (string) $config['defaultValue'];
        }

        // 独立控件（表单控件调色板创建，未绑定实体属性）不映射到数据对象，仅渲染
        // standalone controls (created from the form-control palette, not bound to an
        // entity property) are render-only and not mapped to the data object
        $isStandalone = null === $field->getEntity() && !$this->isMappedProperty($view, $fieldName);
        if ($isStandalone) {
            $options['mapped'] = false;
        }

        // 独立组织类控件走通用范围选择器 / standalone org controls use the generic scope selector
        $orgSelectorTypes = [
            'company' => 'company',
            'department' => 'department',
            'user' => 'employee',
            'positionLevel' => 'positionLevel',
            'position' => 'position',
        ];
        if ($isStandalone && isset($orgSelectorTypes[$fieldType])) {
            $formType = OrgSelectorType::class;
            $options['types'] = [$orgSelectorTypes[$fieldType]];
            $options['multiple'] = !empty($config['multiple']);
            $options['placeholder'] = $placeholder;
        }

        // 级联 / 多级下拉：从选项集解析树 / cascader & multi-level selects from option set
        if (\in_array($fieldType, ['cascadeSelect', 'multiLevelSelect'], true) && !empty($config['optionSetCode'])) {
            $formType = OptionTreeType::class;
            $options['tree'] = $this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => 'latest']);
            $options['mode'] = 'cascadeSelect' === $fieldType ? 'cascade' : 'multilevel';
            $options['mapped'] = false;
        }

        // 国家 → 地区/州省级联 / country → region cascader (ISO 3166-2)
        if ('countryRegion' === $fieldType) {
            $locale = \Locale::getDefault();
            $formType = CountryRegionType::class;
            // 国家/地区控件始终提供全部国家；后台配置的国家仅影响档案/语言包/城市数据
            // The country/region control always offers every country; configured countries only affect
            // profiles, language packs and city data.
            $options['countries'] = \App\Service\Form\CountryRegionOptions::countries($locale);
            $profiles = $this->basicConfig->countryProfiles();
            $options['profiles'] = $profiles;
            $defaultCountry = strtoupper(trim((string) ($this->basicConfig->getConfig()['default_country'] ?? '')));
            if ('' !== $defaultCountry) {
                $options['attr']['data-default-country'] = $defaultCountry;
            }
            $options['mapped'] = false;
        }

        // 树形选择 / tree select
        if ('treeSelect' === $fieldType && !empty($config['optionSetCode'])) {
            $formType = TreeSelectType::class;
            $options['tree'] = $this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => 'latest']);
            $options['multiple'] = !empty($config['multiple']);
            $options['mapped'] = false;
        }

        // 穿梭框 / transfer
        if ('transfer' === $fieldType) {
            $choicesData = [];
            if (!empty($config['optionSetCode'])) {
                foreach ($this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => 'latest', 'flatten' => true]) as $item) {
                    $choicesData[] = ['value' => (string) $item['value'], 'label' => (string) $item['label']];
                }
            } elseif (!empty($config['choices'])) {
                foreach ($config['choices'] as $c) {
                    $choicesData[] = ['value' => (string) ($c['value'] ?? ''), 'label' => (string) ($c['label'] ?? '')];
                }
            }
            $formType = TransferType::class;
            $options['choices_data'] = $choicesData;
            $options['mapped'] = false;
        }

        // 省市区地址 / 复合地址 / region & composite address (option-set tree, default org.region)
        if (\in_array($fieldType, ['regionAddress', 'address'], true)) {
            $code = trim((string) ($config['optionSetCode'] ?? ''));
            if ('' === $code) {
                $code = 'org.region';
            }
            $formType = RegionAddressType::class;
            $options['tree'] = $this->optionResolver->resolve($code, ['version' => 'latest']);
            $options['postal'] = ('address' === $fieldType);
            $detailPlaceholder = trim((string) ($config['placeholder'] ?? ''));
            if ('' === $detailPlaceholder) {
                $detailPlaceholder = (string) ($this->basicConfig->getConfig()['address_detail_placeholder'] ?? '');
            }
            $options['detail_placeholder'] = $detailPlaceholder;
            $options['mapped'] = false;
        }

        // 关联明细汇总：只读，服务端/前端汇总 / related summary: read-only, aggregated
        if ('relationSummary' === $fieldType) {
            $options['attr']['readonly'] = 'readonly';
            $options['attr']['data-relation-summary'] = '1';
            $options['attr']['data-source-field'] = (string) ($config['sourceField'] ?? '');
            $options['attr']['data-column'] = (string) ($config['column'] ?? '');
            $options['attr']['data-relation-agg'] = (string) ($config['aggregate'] ?? 'sum');
            $options['attr']['data-scale'] = (string) ($config['scale'] ?? 2);
        }

        // 颜色控件：清空/色值显示配置 / color: allow-clear & show-value
        if ('color' === $fieldType) {
            $allowClear = \array_key_exists('colorAllowClear', $config) ? (bool) $config['colorAllowClear'] : true;
            $showValue = \array_key_exists('colorShowValue', $config) ? (bool) $config['colorShowValue'] : true;
            $options['attr']['data-color-allow-clear'] = $allowClear ? 'true' : 'false';
            $options['attr']['data-color-show-value'] = $showValue ? 'true' : 'false';
            if (empty($options['attr']['placeholder'])) { $options['attr']['placeholder'] = '#RRGGBB'; }
            if (isset($config['defaultValue']) && '' !== (string) $config['defaultValue']) {
                $options['attr']['data-default-color'] = (string) $config['defaultValue'];
            }
        }

        // 日期/时间格式取自系统基础配置 / date & time patterns come from the system configuration
        if (\in_array($fieldType, ['date', 'datetime'], true)) {
            $options['widget'] = 'single_text';
            $options['html5'] = false;
            if ('date' === $fieldType) {
                $options['format'] = $this->formats->icuDateFormat();
                $options['attr']['data-format'] = $this->formats->momentDateFormat();
            } else {
                $options['format'] = $this->formats->icuDateFormat().' '.$this->formats->icuTimeFormat();
                $options['attr']['data-format'] = $this->formats->momentDateTimeFormat();
                $options['with_seconds'] = $this->formats->withSeconds();
            }
            $options['attr']['data-first-day'] = (string) $this->formats->firstDayOfWeek();
        }

        // TimeType 的提交格式固定为 24 小时，只有 24 小时制时才套用系统格式
        // TimeType parses H:i only, so the system pattern applies in 24-hour mode.
        if ('time' === $fieldType) {
            $options['widget'] = 'single_text';
            $options['html5'] = false;
            $options['with_seconds'] = $this->formats->withSeconds();
            if (!str_contains($this->formats->timeFormat(), 'A')) {
                $options['attr']['data-format'] = $this->formats->momentTimeFormat();
            }
            $options['attr']['data-first-day'] = (string) $this->formats->firstDayOfWeek();
        }

        if ($fieldType === 'percent') {
            $options['scale'] = (int) ($config['scale'] ?? 0);
            $options['attr']['data-percent'] = '1';
            $options['attr']['data-scale'] = (string) ($config['scale'] ?? 0);
        }

        if ($fieldType === 'number') {
            if (isset($config['scale']) && '' !== $config['scale']) {
                $options['scale'] = (int) $config['scale'];
            }
            if (!empty($config['grouping'])) {
                $options['grouping'] = true;
            }
        }

        if ($fieldType === 'money') {
            $options['scale'] = (int) ($config['scale'] ?? 2);
            if (!empty($config['currency'])) {
                $options['currency'] = (string) $config['currency'];
            }
            if (!empty($config['grouping'])) {
                $options['grouping'] = true;
            }
            if (!empty($config['showUppercase'])) {
                $options['attr']['data-uppercase'] = '1';
            }
        }

        // 计算时长：只读输入，前端按起止日期计算 / duration: read-only, computed by client from two dates
        if ($fieldType === 'duration') {
            $options['attr']['readonly'] = 'readonly';
            $options['attr']['data-duration'] = '1';
            $options['attr']['data-from'] = (string) ($config['fromField'] ?? '');
            $options['attr']['data-to'] = (string) ($config['toField'] ?? '');
            $options['attr']['data-unit'] = (string) ($config['unit'] ?? 'day');
            $options['attr']['data-scale'] = (string) ($config['scale'] ?? 0);
            if (!empty($config['editable'])) {
                unset($options['attr']['readonly']);
            }
        }

        // 计算公式：只读，前端预览 + 服务端二次计算 / formula: read-only, client preview + server recompute
        if ($fieldType === 'formula') {
            $options['attr']['readonly'] = 'readonly';
            $options['attr']['data-formula'] = '1';
            $options['attr']['data-expr'] = (string) ($config['formula'] ?? '');
            $options['attr']['data-scale'] = (string) ($config['scale'] ?? 2);
            if (!empty($config['showUppercase'])) {
                $options['attr']['data-uppercase'] = '1';
            }
        }

        // 数值范围 min/max：HTML 属性 + 服务端 Range 约束（预览/自定义布局由 range_validation.js 前端校验）
        // Numeric range: HTML attrs + a server-side Range constraint (previews use range_validation.js).
        if (\in_array($fieldType, ['number', 'money', 'integer', 'percent', 'formula'], true)) {
            $rangeMin = null;
            $rangeMax = null;
            if (isset($config['min']) && '' !== $config['min'] && null !== $config['min']) {
                $options['attr']['min'] = (string) $config['min'];
                $rangeMin = (float) $config['min'];
            }
            if (isset($config['max']) && '' !== $config['max'] && null !== $config['max']) {
                $options['attr']['max'] = (string) $config['max'];
                $rangeMax = (float) $config['max'];
            }
            if (null !== $rangeMin || null !== $rangeMax) {
                $constraints = $options['constraints'] ?? [];
                if (!\is_array($constraints)) {
                    $constraints = [$constraints];
                }
                $range = [];
                if (null !== $rangeMin) {
                    $range['min'] = $rangeMin;
                }
                if (null !== $rangeMax) {
                    $range['max'] = $rangeMax;
                }
                $constraints[] = new RangeConstraint($range);
                $options['constraints'] = $constraints;
            }
        }

        if ($fieldType === 'file') {
            if (!empty($config['multiple'])) {
                $options['multiple'] = true;
            }
        }

        if ($fieldType === 'image') {
            $options['attr']['accept'] = 'image/*';
            if (!empty($config['multiple'])) {
                $options['multiple'] = true;
            }
        }

        if ($fieldType === 'attachment') {
            $options['multiple'] = true;
        }

        if ($fieldType === 'location') {
            $options['attr']['data-location'] = '1';
            $options['attr']['readonly'] = 'readonly';
        }

        // 关联实体引用 / entity reference (config.targetClass)
        if ($fieldType === 'entityRef') {
            $class = (string) ($config['targetClass'] ?? '');
            if ('' !== $class && class_exists($class)) {
                $formType = EntityType::class;
                $options['class'] = $class;
                $options['choice_label'] = (string) ($config['choiceLabel'] ?? 'name');
                if (!empty($config['multiple'])) {
                    $options['multiple'] = true;
                }
            } else {
                $formType = TextType::class;
            }
        }

        // 自动编号：只读展示 / auto number (read-only display)
        if ($fieldType === 'autoNumber') {
            $options['attr']['readonly'] = 'readonly';
            $options['attr']['data-auto-number'] = '1';
        }

        // 明细表 / 子表单集合 / detail table / sub-form collection
        if ($fieldType === 'collection') {
            $formType = CollectionType::class;
            $options['entry_type'] = CollectionEntryType::class;
            $options['entry_options'] = ['fields' => $config['entryFields'] ?? []];
            $options['allow_add'] = (bool) ($config['allowAdd'] ?? true);
            $options['allow_delete'] = (bool) ($config['allowDelete'] ?? true);
            $options['prototype'] = true;
            $options['by_reference'] = false;
            $options['delete_empty'] = true;
            $options['required'] = false;

            // 已发布子模型：集合映射到子实体集合（属性同名、data_class 指向子类）
            // Published child model: map the collection to the child entity collection.
            $entryFields = $config['entryFields'] ?? [];
            $childClass = $this->childClassFor($view, $fieldName, \is_array($entryFields) ? $entryFields : []);
            if (null !== $childClass) {
                $options['entry_options']['data_class'] = $childClass;
                $options['entry_options']['fields'] = \array_values(\array_filter(
                    $entryFields,
                    static fn ($f) => \is_array($f) && '' !== (string) ($f['name'] ?? '')
                ));
            } else {
                $options['mapped'] = false;
            }
        }

        if ($fieldType === 'entity' && !empty($config['class'])) {
            $options['class'] = $config['class'];
            $options['choice_label'] = 'name';
        }

        // 选项字段：支持引用选项集（ref）或内联（inline）/ Choice fields: bound option set (ref) or inline.
        if (in_array($fieldType, ['select', 'radio', 'checkbox', 'enum'], true)) {
            $formType = ChoiceType::class;
            $choices = [];
            $tree = null;
            $treeMode = 'select' === $fieldType && !empty($config['tree']);
            $mode = $config['optionMode'] ?? 'inline';
            if ('ref' === $mode && !empty($config['optionSetCode'])) {
                $binding = $config['optionBinding'] ?? [];
                $version = (($binding['mode'] ?? 'latest') === 'pinned') ? ($binding['version'] ?? 'latest') : 'latest';
                foreach ($this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => $version, 'flatten' => true]) as $item) {
                    $choices[(string) $item['label']] = (string) $item['value'];
                }
                if ($treeMode) {
                    $tree = $this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => $version]);
                }
                $options['choice_translation_domain'] = false;
            } elseif (!empty($config['choices'])) {
                foreach ($config['choices'] as $choice) {
                    $choices[(string) $choice['label']] = (string) $choice['value'];
                }
                $options['choice_translation_domain'] = 'messages';
            }
            if ($treeMode && null === $tree && !empty($config['choices'])) {
                $tree = $this->buildChoiceTree((array) $config['choices']);
            }
            // 单选/复选始终以展开的选项组渲染，即使选项尚未配置，也与设计器组件一致；
            // 否则 Symfony 会退化成下拉框样式。
            // Radio/checkbox always render as an expanded group, even with no choices yet, to match
            // the designer; otherwise Symfony falls back to a collapsed select.
            if (in_array($fieldType, ['radio', 'checkbox'], true)) {
                $options['expanded'] = true;
                // 设计器的选项里没有空项；非必填时 Symfony 会自动补一个 “None” 占位，
                // 这里显式关闭，预览与运行期都只显示设计器配置的选项。
                // Designer options have no empty entry; Symfony adds a "None" placeholder for
                // non-required expanded choices. Disable it so only the configured options render.
                $options['placeholder'] = false;
                if (!empty($config['multiple']) || 'checkbox' === $fieldType) {
                    $options['multiple'] = true;
                }
            }
            if ($choices) {
                $options['choices'] = $choices;
            }
            if ($treeMode && \is_array($tree) && [] !== $tree) {
                $formType = TreeChoiceType::class;
                $options['tree'] = $tree;
                $options['tree_expand'] = !empty($config['treeExpand']);
            }
            // 下拉视图开关：可搜索 / 可清空（未配置时默认开启）/ select view flags, default on
            if ('select' === $fieldType) {
                if (isset($config['searchable'])) {
                    $options['attr']['data-searchable'] = $config['searchable'] ? 'true' : 'false';
                }
                if (isset($config['clearable'])) {
                    $options['attr']['data-clearable'] = $config['clearable'] ? 'true' : 'false';
                }
            }
        }

        $builder->add($fieldName, $formType, $options);
    }
}
