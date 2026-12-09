<?php

namespace App\Service\Form;

use App\Lib\Arr;
use App\Lib\Str;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Form\Common\CollectionEntryType;
use App\Form\Common\OptionTreeType;
use App\Form\Common\OrgSelectorType;
use App\Form\Common\RegionAddressType;
use App\Form\Common\TransferType;
use App\Form\Common\TreeSelectType;
use App\Service\Form\StandaloneFieldStore;
use App\Service\Organization\Option\OptionResolver;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bridge\Doctrine\Form\Type\EntityType;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\Extension\Core\Type\CollectionType;
use Symfony\Component\Form\Extension\Core\Type\PasswordType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\FormEvent;
use Symfony\Component\Form\FormEvents;
use Symfony\Component\Form\FormFactoryInterface;
use Symfony\Component\Form\FormBuilderInterface;
use Twig\Environment as TwigEnvironment;

class FormFieldRenderer
{
    private EntityManagerInterface $em;
    private FormFactoryInterface $formFactory;
    private TwigEnvironment $twig;
    private OptionResolver $optionResolver;
    private StandaloneFieldStore $standaloneStore;

    public function __construct(
        EntityManagerInterface $em,
        FormFactoryInterface $formFactory,
        TwigEnvironment $twig,
        OptionResolver $optionResolver,
        StandaloneFieldStore $standaloneStore
    ) {
        $this->em = $em;
        $this->formFactory = $formFactory;
        $this->twig = $twig;
        $this->optionResolver = $optionResolver;
        $this->standaloneStore = $standaloneStore;
    }

    /**
     * Build a Symfony Form from View + ViewField records (no HTML rendering).
     *
     * @param View   $view  The view with formEntity set
     * @param object $data  The underlying entity instance
     * @return array{formView: \Symfony\Component\Form\FormView, form: \Symfony\Component\Form\FormInterface, fields: array}
     */
    public function build(View $view, object $data, array $generalConfig = []): array
    {
        $fields = $this->em->getRepository(ViewField::class)
            ->findBy(['view' => $view], ['sortOrder' => 'ASC']);

        $builder = $this->formFactory->createBuilder(
            \Symfony\Component\Form\Extension\Core\Type\FormType::class,
            $data
        );

        foreach ($fields as $field) {
            $this->addFieldToBuilder($builder, $field, $generalConfig);
        }

        $this->bindStandaloneFields($builder, $view, $fields, $data);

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
    public function render(View $view, object $data, bool $editorMode = false, array $formAttr = [], array $generalConfig = []): array
    {
        $result = $this->build($view, $data, $generalConfig);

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
        $skipSave = ['file', 'image', 'attachment', 'embed', 'divider', 'descriptionText', 'link', 'staticText', 'badge', 'progress', 'autoNumber'];

        $builder->addEventListener(FormEvents::POST_SET_DATA, function (FormEvent $event) use ($view, $standalone): void {
            $form = $event->getForm();
            $owner = $event->getData();
            if (!\is_object($owner)) {
                return;
            }
            $values = $this->standaloneStore->load($view, $owner);
            foreach ($standalone as $name => $type) {
                if (!$form->has($name) || !array_key_exists($name, $values)) {
                    continue;
                }
                $form->get($name)->setData($this->restoreValue($type, $values[$name]));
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
            $exprLang = null;
            foreach ($standalone as $name => $type) {
                if ('formula' !== $type) {
                    continue;
                }
                $cfg = $standaloneConfigs[$name] ?? [];
                $expr = trim((string) ($cfg['formula'] ?? ''));
                if ('' === $expr) {
                    continue;
                }
                $exprLang = $exprLang ?? new \Symfony\Component\ExpressionLanguage\ExpressionLanguage();
                $vars = [];
                foreach ($values as $k => $v) {
                    if (\is_scalar($v) && '' !== $v) {
                        $vars[$k] = is_numeric($v) ? $v + 0 : $v;
                    }
                }
                try {
                    $result = $exprLang->evaluate($expr, $vars);
                    if (is_numeric($result)) {
                        $scale = (int) ($cfg['scale'] ?? 2);
                        $result = round((float) $result, $scale);
                        $min = $cfg['min'] ?? null;
                        $max = $cfg['max'] ?? null;
                        if (null !== $min && '' !== $min && $result < (float) $min) {
                            $result = (float) $min;
                        }
                        if (null !== $max && '' !== $max && $result > (float) $max) {
                            $result = (float) $max;
                        }
                    }
                    $values[$name] = $result;
                } catch (\Throwable $e) {
                    // 公式求值失败则跳过 / skip on evaluation failure
                }
            }

            // 关联明细汇总：对来源集合字段某列求和 / related summary: sum a column of a source collection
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
                $sum = 0.0;
                foreach ($values[$src] as $row) {
                    if (\is_array($row) && isset($row[$col]) && is_numeric($row[$col])) {
                        $sum += (float) $row[$col];
                    }
                }
                $values[$name] = round($sum, (int) ($cfg['scale'] ?? 2));
            }

            $this->standaloneStore->save($view, $owner, $values);
        });
    }

    /**
     * 还原存储值以适配字段模型（日期类型转 DateTime）。
     * Restore a stored value into the field's model (dates back to DateTime).
     */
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

    private function addFieldToBuilder(FormBuilderInterface $builder, ViewField $field, array $generalConfig = []): void
    {
        $fieldName = $field->getFieldName();
        $config = $field->getConfig() ?? [];
        $fieldType = $field->getFieldType();

        // 布局/纯展示控件不生成表单域（由模板直接渲染）/ layout & display-only controls render markup only
        if (\in_array($fieldType, ['section', 'divider', 'layoutRow', 'descriptionText', 'link', 'embed', 'staticText', 'badge', 'progress', 'aiFill'], true)) {
            return;
        }

        $label = $config['label'] ?? $field->getFieldLabel();
        $required = $config['required'] ?? false;
        $placeholder = $config['placeholder'] ?? null;
        $validation = $config['validation'] ?? [];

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
        $isStandalone = null === $field->getEntity();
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
            $options['mapped'] = false;
        }

        // 关联明细汇总：只读，服务端/前端汇总 / related summary: read-only, aggregated
        if ('relationSummary' === $fieldType) {
            $options['attr']['readonly'] = 'readonly';
            $options['attr']['data-relation-summary'] = '1';
            $options['attr']['data-source-field'] = (string) ($config['sourceField'] ?? '');
            $options['attr']['data-column'] = (string) ($config['column'] ?? '');
            $options['attr']['data-scale'] = (string) ($config['scale'] ?? 2);
        }

        if (in_array($fieldType, ['date', 'datetime'], true)) {
            $options['widget'] = 'single_text';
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

        // 数值范围 min/max / numeric range
        if (\in_array($fieldType, ['number', 'money', 'integer', 'percent', 'formula'], true)) {
            if (isset($config['min']) && '' !== $config['min'] && null !== $config['min']) {
                $options['attr']['min'] = (string) $config['min'];
            }
            if (isset($config['max']) && '' !== $config['max'] && null !== $config['max']) {
                $options['attr']['max'] = (string) $config['max'];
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

        // 标签输入 / tags input
        if ($fieldType === 'tags') {
            $options['attr']['data-tags'] = '1';
        }

        // 自动编号：只读展示 / auto number (read-only display)
        if ($fieldType === 'autoNumber') {
            $options['attr']['readonly'] = 'readonly';
            $options['attr']['data-auto-number'] = '1';
        }

        if ($fieldType === 'passwordConfirm') {
            $options['type'] = PasswordType::class;
            $options['mapped'] = false;
            $options['first_options'] = ['label' => $label];
            $options['second_options'] = ['label' => $label];
            $options['invalid_message'] = 'formFieldComp.passwordMismatch';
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
        }

        if ($fieldType === 'entity' && !empty($config['class'])) {
            $options['class'] = $config['class'];
            $options['choice_label'] = 'name';
        }

        // 选项字段：支持引用选项集（ref）或内联（inline）/ Choice fields: bound option set (ref) or inline.
        if (in_array($fieldType, ['select', 'radio', 'checkbox', 'enum'], true)) {
            $formType = ChoiceType::class;
            $choices = [];
            $mode = $config['optionMode'] ?? 'inline';
            if ('ref' === $mode && !empty($config['optionSetCode'])) {
                $binding = $config['optionBinding'] ?? [];
                $version = (($binding['mode'] ?? 'latest') === 'pinned') ? ($binding['version'] ?? 'latest') : 'latest';
                foreach ($this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => $version, 'flatten' => true]) as $item) {
                    $choices[(string) $item['label']] = (string) $item['value'];
                }
                $options['choice_translation_domain'] = false;
            } elseif (!empty($config['choices'])) {
                foreach ($config['choices'] as $choice) {
                    $choices[(string) $choice['label']] = (string) $choice['value'];
                }
                $options['choice_translation_domain'] = 'messages';
            }
            if ($choices) {
                $options['choices'] = $choices;
                if (in_array($fieldType, ['radio', 'checkbox'], true)) {
                    $options['expanded'] = true;
                }
                if (!empty($config['multiple']) || 'checkbox' === $fieldType) {
                    $options['multiple'] = true;
                }
            }
        }

        $builder->add($fieldName, $formType, $options);
    }
}
