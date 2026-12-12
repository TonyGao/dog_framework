<?php

namespace App\Service\Organization\Option;

use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 表单字段与选项集绑定 / Form-field to option-set binding.
 *
 * 支持：查看表单的选项字段绑定、绑定到选项集、把内联选项提升为选项集、升级到最新字典版本。
 * List/bind select fields, promote inline options to a set, and upgrade bindings to latest versions.
 */
class ViewOptionBindingService
{
    private const OPTION_FIELD_TYPES = ['select', 'radio', 'checkbox'];

    public function __construct(
        private EntityManagerInterface $em,
        private OptionSetService $optionSetService,
        private OptionResolver $optionResolver
    ) {
    }

    public function listViews(): array
    {
        $views = $this->em->getRepository(View::class)->findBy([], ['name' => 'ASC']);

        return array_map(static fn (View $v) => [
            'id' => (string) $v->getId(),
            'name' => $v->getName(),
            'label' => $v->getLabel() ?: $v->getName(),
            'type' => $v->getType(),
        ], $views);
    }

    public function listFields(string $viewId): array
    {
        $view = $this->em->getRepository(View::class)->find($viewId) ?? throw new \InvalidArgumentException('option.err.not_found');
        $fields = $this->em->getRepository(ViewField::class)->findBy(['view' => $view], ['sortOrder' => 'ASC']);
        $out = [];
        foreach ($fields as $field) {
            $config = $field->getConfig() ?? [];
            if (!in_array($field->getFieldType(), self::OPTION_FIELD_TYPES, true) && empty($config['optionMode'])) {
                continue;
            }
            $out[] = [
                'id' => (string) $field->getId(),
                'fieldName' => $field->getFieldName(),
                'fieldLabel' => $field->getFieldLabel(),
                'fieldType' => $field->getFieldType(),
                'optionMode' => $config['optionMode'] ?? 'inline',
                'optionSetCode' => $config['optionSetCode'] ?? null,
                'optionBinding' => $config['optionBinding'] ?? ['mode' => 'latest', 'version' => null],
                'cascade' => (bool) ($config['cascade'] ?? false),
                'multiple' => (bool) ($config['multiple'] ?? false),
                'tree' => (bool) ($config['tree'] ?? false),
                'treeExpand' => (bool) ($config['treeExpand'] ?? false),
                'choiceCount' => isset($config['choices']) ? count((array) $config['choices']) : 0,
            ];
        }

        return $out;
    }

    public function bind(string $fieldId, array $data): ViewField
    {
        $field = $this->requireField($fieldId);
        $config = $field->getConfig() ?? [];
        if (array_key_exists('optionMode', $data)) {
            $config['optionMode'] = (string) $data['optionMode'];
        }
        if (array_key_exists('optionSetCode', $data)) {
            $config['optionSetCode'] = $data['optionSetCode'] ?: null;
        }
        if (array_key_exists('cascade', $data)) {
            $config['cascade'] = (bool) $data['cascade'];
        }
        if (array_key_exists('multiple', $data)) {
            $config['multiple'] = (bool) $data['multiple'];
        }
        if ('ref' === ($config['optionMode'] ?? '') && !empty($config['optionSetCode'])) {
            $config['optionBinding'] = ['mode' => 'latest', 'version' => null];
        }
        $field->setConfig($config);
        $this->em->flush();

        return $field;
    }

    /**
     * 将字段的内联选项提升为选项集并绑定 / Promote inline choices to an option set and bind.
     */
    public function promote(string $fieldId, ?string $name = null): array
    {
        $field = $this->requireField($fieldId);
        $config = $field->getConfig() ?? [];
        $choices = $config['choices'] ?? [];
        if (empty($choices)) {
            throw new \InvalidArgumentException('option.err.no_inline_choices');
        }
        $view = $field->getView();
        $code = 'form.' . substr(md5((string) ($view?->getId() ?? '')), 0, 8) . '.' . preg_replace('/[^a-zA-Z0-9_.]/', '_', (string) $field->getFieldName());
        $setName = trim((string) ($name ?? ''));
        if ('' === $setName) {
            $setName = ($field->getFieldLabel() ?: $field->getFieldName()) . ' 选项';
        }
        $set = $this->optionSetService->createSet([
            'code' => $code,
            'name' => $setName,
            'namespace' => 'form',
            'cascade' => (bool) ($config['cascade'] ?? false),
        ]);
        $this->optionSetService->saveItems((string) $set->getId(), $this->normalizeItems($choices));
        $this->optionSetService->publish((string) $set->getId(), 'promote');

        $config['optionMode'] = 'ref';
        $config['optionSetCode'] = $code;
        // 表单设计器里可继续编辑：跟随选项集最新发布版本，保证双向同步
        // Editable in the designer: follow the latest published version for two-way sync.
        $config['optionBinding'] = ['mode' => 'latest', 'version' => null];
        $config['choices'] = [];
        $field->setConfig($config);
        $this->em->flush();

        return ['optionSetCode' => $code, 'name' => $setName, 'version' => $set->getCurrentVersion()];
    }

    /**
     * 表单设计器直接编辑引用选项集的选项：写入选项集并发布新版本。
     * Edit the referenced set's items from the form designer and publish a new version.
     *
     * @param list<array{value?:string,label?:string}> $choices
     */
    public function saveFieldOptions(string $viewId, string $fieldName, array $choices, ?string $note = null): array
    {
        $field = $this->findFieldByName($viewId, $fieldName) ?? throw new \InvalidArgumentException('option.err.field_not_found');
        $config = $field->getConfig() ?? [];
        if ('ref' !== ($config['optionMode'] ?? '') || empty($config['optionSetCode'])) {
            throw new \InvalidArgumentException('option.err.not_bound');
        }
        $items = $this->normalizeItems($choices);
        if ([] === $items) {
            throw new \InvalidArgumentException('option.err.empty_choices');
        }
        $set = $this->optionSetService->getSetByCode((string) $config['optionSetCode']);
        if (!$set) {
            throw new \InvalidArgumentException('option.err.not_found');
        }
        $this->optionSetService->saveItems((string) $set->getId(), $items);
        $version = $this->optionSetService->publish((string) $set->getId(), $note ?: 'form-designer');

        // 设计器编辑的选项集跟随最新发布版本，选项管理发布后自动同步
        // Designer-edited sets follow the latest published version, so publishing in Option management stays in sync.
        $config['optionBinding'] = ['mode' => 'latest', 'version' => null];
        $config['choices'] = [];
        $field->setConfig($config);
        $this->em->flush();

        return [
            'optionSetCode' => (string) $config['optionSetCode'],
            'version' => $version->getVersion(),
            'values' => $this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => 'latest', 'flatten' => true]),
        ];
    }

    /**
     * 归一化画布选项 / normalize canvas choices.
     *
     * 同时兼容两种输入：已嵌套的 children，以及带 parent 的扁平列表；输出统一的嵌套树。
     * Supports both nested children and a flat list with parent, returning a nested tree.
     *
     * @return list<array{value:string,label:string,state:bool,children?:list<array>}>
     */
    private function normalizeItems(array $choices): array
    {
        $flat = [];
        $walk = function (array $rows, string $parentValue = '') use (&$walk, &$flat): void {
            foreach ($rows as $choice) {
                if (!\is_array($choice)) {
                    continue;
                }
                $label = trim((string) ($choice['label'] ?? ''));
                $value = trim((string) ($choice['value'] ?? ''));
                if ('' === $label && '' === $value) {
                    continue;
                }
                if ('' === $value) {
                    $value = $label;
                }
                if ('' === $label) {
                    $label = $value;
                }
                if (isset($flat[$value])) {
                    continue;
                }
                $parent = trim((string) ($choice['parent'] ?? $parentValue));
                if ($parent === $value) {
                    $parent = '';
                }
                $flat[$value] = ['value' => $value, 'label' => $label, 'state' => true, 'parent' => $parent];
                if (!empty($choice['children']) && \is_array($choice['children'])) {
                    $walk($choice['children'], $value);
                }
            }
        };
        $walk($choices);

        // 只允许引用排在前面的选项，避免环 / only allow earlier parents to avoid cycles
        $ordered = [];
        $seen = [];
        foreach ($flat as $value => $item) {
            $parent = (string) ($item['parent'] ?? '');
            if ('' !== $parent && !isset($seen[$parent])) {
                $parent = '';
            }
            $item['parent'] = $parent;
            $ordered[$value] = $item;
            $seen[$value] = true;
        }

        $childrenByParent = ['' => []];
        foreach ($ordered as $value => $item) {
            $parent = (string) ($item['parent'] ?? '');
            if ('' === $parent || !isset($ordered[$parent])) {
                $parent = '';
            }
            $childrenByParent[$parent][] = $value;
        }
        $build = function (string $parent) use (&$build, $childrenByParent, $ordered): array {
            $out = [];
            foreach ($childrenByParent[$parent] ?? [] as $value) {
                $node = ['value' => $ordered[$value]['value'], 'label' => $ordered[$value]['label'], 'state' => true];
                $children = $build($value);
                if ([] !== $children) {
                    $node['children'] = $children;
                }
                $out[] = $node;
            }

            return $out;
        };

        return $build('');
    }

    /**
     * 将某表单的引用绑定升级到各选项集最新版本 / Upgrade a view's ref bindings to latest versions.
     */
    public function upgrade(string $viewId): array
    {
        $view = $this->em->getRepository(View::class)->find($viewId) ?? throw new \InvalidArgumentException('option.err.not_found');
        $fields = $this->em->getRepository(ViewField::class)->findBy(['view' => $view]);
        $upgraded = 0;
        foreach ($fields as $field) {
            $config = $field->getConfig() ?? [];
            if ('ref' !== ($config['optionMode'] ?? '') || empty($config['optionSetCode'])) {
                continue;
            }
            $set = $this->optionSetService->getSetByCode((string) $config['optionSetCode']);
            if (!$set || null === $set->getCurrentVersion()) {
                continue;
            }
            $binding = $config['optionBinding'] ?? [];
            if (($binding['version'] ?? null) === $set->getCurrentVersion()) {
                continue;
            }
            $config['optionBinding'] = ['mode' => 'pinned', 'version' => $set->getCurrentVersion()];
            $field->setConfig($config);
            ++$upgraded;
        }
        $this->em->flush();

        return ['upgraded' => $upgraded];
    }

    /**
     * 发布冻结：把仍为 latest 的引用字段锁定到当前版本（已锁定的保持不变）。
     * Publish freeze: pin ref fields still on `latest` to the current version (pinned kept as-is).
     */
    public function pinLatest(string $viewId): int
    {
        $view = $this->em->getRepository(View::class)->find($viewId);
        if (!$view) {
            return 0;
        }
        $pinned = 0;
        foreach ($this->em->getRepository(ViewField::class)->findBy(['view' => $view]) as $field) {
            $config = $field->getConfig() ?? [];
            if ('ref' !== ($config['optionMode'] ?? '') || empty($config['optionSetCode'])) {
                continue;
            }
            $binding = $config['optionBinding'] ?? [];
            if ('pinned' === ($binding['mode'] ?? '') && !empty($binding['version'])) {
                continue;
            }
            $set = $this->optionSetService->getSetByCode((string) $config['optionSetCode']);
            if (!$set || null === $set->getCurrentVersion()) {
                continue;
            }
            $config['optionBinding'] = ['mode' => 'pinned', 'version' => $set->getCurrentVersion()];
            $field->setConfig($config);
            ++$pinned;
        }
        if ($pinned > 0) {
            $this->em->flush();
        }

        return $pinned;
    }

    private function requireField(string $fieldId): ViewField
    {
        return $this->em->getRepository(ViewField::class)->find($fieldId) ?? throw new \InvalidArgumentException('option.err.field_not_found');
    }

    private function findFieldByName(string $viewId, string $fieldName): ?ViewField
    {
        $view = $this->em->getRepository(View::class)->find($viewId);
        if (!$view) {
            return null;
        }

        return $this->em->getRepository(ViewField::class)->findOneBy(['view' => $view, 'fieldName' => $fieldName]);
    }

    /**
     * 设计器里的新控件在保存前还没有 ViewField；绑定选项集时先补一条占位记录，
     * 保存设计时 extractAndPersistFieldConfig 会用画布上的真实类型/标签覆盖它。
     * A new canvas control has no ViewField before the design is saved; create a placeholder
     * row when binding, and the save pass overwrites it with the real type/label from the canvas.
     */
    private function ensureFieldByName(string $viewId, string $fieldName, array $data = []): ViewField
    {
        $field = $this->findFieldByName($viewId, $fieldName);
        if ($field) {
            return $field;
        }

        $view = $this->em->getRepository(View::class)->find($viewId)
            ?? throw new \InvalidArgumentException('option.err.not_found');

        $field = new ViewField();
        $field->setView($view);
        $field->setFieldName($fieldName);
        $label = trim((string) ($data['fieldLabel'] ?? ''));
        $field->setFieldLabel('' !== $label ? $label : $fieldName);
        $type = trim((string) ($data['fieldType'] ?? ''));
        $field->setFieldType('' !== $type ? $type : 'string');

        $sortOrder = 0;
        foreach ($this->em->getRepository(ViewField::class)->findBy(['view' => $view]) as $existing) {
            $sortOrder = max($sortOrder, (int) $existing->getSortOrder());
        }
        $field->setSortOrder($sortOrder + 1);
        $this->em->persist($field);

        return $field;
    }

    /** 按字段名读取绑定（供视图编辑器字段属性面板）/ Read binding by field name for the editor panel. */
    public function getFieldBinding(string $viewId, string $fieldName): array
    {
        $field = $this->findFieldByName($viewId, $fieldName);
        if (!$field) {
            return ['optionMode' => 'inline', 'optionSetCode' => null, 'optionBinding' => null, 'choiceCount' => 0];
        }
        $config = $field->getConfig() ?? [];

        return [
            'optionMode' => $config['optionMode'] ?? 'inline',
            'optionSetCode' => $config['optionSetCode'] ?? null,
            'optionBinding' => $config['optionBinding'] ?? null,
            'cascade' => (bool) ($config['cascade'] ?? false),
            'multiple' => (bool) ($config['multiple'] ?? false),
            'tree' => (bool) ($config['tree'] ?? false),
            'treeExpand' => (bool) ($config['treeExpand'] ?? false),
            'choiceCount' => isset($config['choices']) ? count((array) $config['choices']) : 0,
        ];
    }

    public function bindByFieldName(string $viewId, string $fieldName, array $data): array
    {
        if ('' === trim($fieldName)) {
            throw new \InvalidArgumentException('option.err.field_not_found');
        }
        $field = $this->ensureFieldByName($viewId, $fieldName, $data);
        $this->bind((string) $field->getId(), $data);

        return $this->getFieldBinding($viewId, $fieldName);
    }

    public function promoteByFieldName(string $viewId, string $fieldName, ?string $name = null, array $data = []): array
    {
        if ('' === trim($fieldName)) {
            throw new \InvalidArgumentException('option.err.field_not_found');
        }
        $field = $this->findFieldByName($viewId, $fieldName)
            ?? $this->ensureFieldByName($viewId, $fieldName, $data);
        // 新控件尚未保存时，内联选项只在画布上；用请求里的 choices 补进占位记录。
        // A new unsaved control keeps inline choices on the canvas only; seed them from the request.
        $config = $field->getConfig() ?? [];
        if (empty($config['choices']) && !empty($data['choices']) && \is_array($data['choices'])) {
            $config['choices'] = $data['choices'];
            $field->setConfig($config);
        }

        return $this->promote((string) $field->getId(), $name);
    }

    /**
     * 解析某表单字段的可选值（供工作流/AI/前端取值，避免手输）。
     * Resolve a form field's options (for workflow/AI/frontend so values are never hand-typed).
     */
    public function resolveFieldOptions(string $viewId, string $fieldName): array
    {
        $view = $this->em->getRepository(View::class)->find($viewId);
        if (!$view) {
            return ['code' => null, 'version' => null, 'values' => []];
        }
        $field = $this->em->getRepository(ViewField::class)->findOneBy(['view' => $view, 'fieldName' => $fieldName]);
        if (!$field) {
            return ['code' => null, 'version' => null, 'values' => []];
        }
        $config = $field->getConfig() ?? [];
        if ('ref' === ($config['optionMode'] ?? '') && !empty($config['optionSetCode'])) {
            $version = $config['optionBinding']['version'] ?? 'latest';

            return [
                'code' => (string) $config['optionSetCode'],
                'version' => $version,
                'values' => $this->optionResolver->resolve((string) $config['optionSetCode'], ['version' => $version, 'flatten' => true]),
            ];
        }

        return [
            'code' => null,
            'version' => null,
            'values' => array_map(static fn ($c) => [
                'value' => (string) ($c['value'] ?? ''),
                'label' => (string) ($c['label'] ?? $c['value'] ?? ''),
                'children' => [],
            ], (array) ($config['choices'] ?? [])),
        ];
    }
}
