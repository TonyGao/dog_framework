<?php

namespace App\Service\App\Build;

use App\Service\Form\FieldTypeMap;

/**
 * 构建方案校验器 / Build plan validator.
 *
 * 对 AI 产出的 BuildPlan 做严格校验：步骤类型、key 唯一、字段名/类型白名单、
 * 引用完整性与流程结构。校验失败抛出以翻译 key 为前缀的 InvalidArgumentException。
 * Strictly validates an AI-produced BuildPlan: step types, unique keys, field
 * name/type whitelist, reference integrity and workflow structure.
 */
final class BuildPlanValidator
{
    /**
     * 允许的模型列类型，统一由 FieldTypeMap 提供 / model column types come from FieldTypeMap.
     *
     * @deprecated 使用 FieldTypeMap::columnTypes()；保留常量仅为兼容。/ use FieldTypeMap::columnTypes().
     */
    public const ALLOWED_TYPES = [
        'string', 'text', 'integer', 'decimal', 'boolean', 'date', 'datetime',
        'select', 'entity', 'department', 'user', 'email', 'file',
    ];

    public const STEP_TYPES = [
        'entity', 'form', 'list', 'page', 'workflow', 'workbench', 'menu', 'permission',
    ];

    public const NODE_TYPES = [
        'start', 'approval', 'condition', 'cc', 'parallel', 'end',
    ];

    /**
     * @throws \InvalidArgumentException 校验失败（message 为翻译 key，可带 `:detail`）
     */
    public function validate(array $plan): void
    {
        if (!isset($plan['app']) || !\is_array($plan['app'])) {
            throw new \InvalidArgumentException('app.build.error.app_required');
        }
        if (!isset($plan['steps']) || !\is_array($plan['steps']) || [] === $plan['steps']) {
            throw new \InvalidArgumentException('app.build.error.steps_required');
        }

        // 第一遍：收集 key 与实体 key / first pass: collect keys and entity keys
        $seenKeys = [];
        $entityKeys = [];
        foreach ($plan['steps'] as $i => $step) {
            if (!\is_array($step) || !isset($step['type'])) {
                throw new \InvalidArgumentException('app.build.error.step_type_required:#'.$i);
            }
            $type = (string) $step['type'];
            if (!\in_array($type, self::STEP_TYPES, true)) {
                throw new \InvalidArgumentException('app.build.error.step_type_unknown:'.$type);
            }
            if (isset($step['key'])) {
                $key = (string) $step['key'];
                if ($key === '') {
                    throw new \InvalidArgumentException('app.build.error.step_key_empty:#'.$i);
                }
                if (isset($seenKeys[$key])) {
                    throw new \InvalidArgumentException('app.build.error.duplicate_key:'.$key);
                }
                $seenKeys[$key] = true;
                if ($type === 'entity') {
                    $entityKeys[$key] = true;
                }
            }
        }

        // 第二遍：校验每步细节 / second pass: validate each step's details
        foreach ($plan['steps'] as $step) {
            $type = (string) $step['type'];
            switch ($type) {
                case 'entity':
                    $this->validateEntity($step);
                    break;
                case 'form':
                    $this->validateForm($step, $entityKeys);
                    break;
                case 'workflow':
                    $this->validateWorkflow($step);
                    break;
            }
        }
    }

    private function validateEntity(array $step): void
    {
        if (empty($step['key'])) {
            throw new \InvalidArgumentException('app.build.error.entity_key_required');
        }
        if (!isset($step['properties']) || !\is_array($step['properties']) || [] === $step['properties']) {
            throw new \InvalidArgumentException('app.build.error.entity_properties_required');
        }

        $names = [];
        foreach ($step['properties'] as $property) {
            if (!\is_array($property)) {
                throw new \InvalidArgumentException('app.build.error.property_invalid');
            }
            $name = (string) ($property['name'] ?? '');
            if (!preg_match('/^[a-z][a-z0-9_]*$/', $name)) {
                throw new \InvalidArgumentException('app.build.error.property_name_invalid:'.$name);
            }
            if (isset($names[$name])) {
                throw new \InvalidArgumentException('app.build.error.duplicate_property:'.$name);
            }
            $names[$name] = true;

            $type = (string) ($property['type'] ?? 'string');
            if (!\in_array($type, FieldTypeMap::columnTypes(), true)) {
                throw new \InvalidArgumentException('app.build.error.property_type_unknown:'.$type);
            }
            if ($type === 'entity' && empty($property['targetEntity'])) {
                throw new \InvalidArgumentException('app.build.error.property_target_required:'.$name);
            }
        }
    }

    private function validateForm(array $step, array $entityKeys): void
    {
        $entity = (string) ($step['entity'] ?? '');
        if ($entity === '') {
            throw new \InvalidArgumentException('app.build.error.form_entity_required');
        }
        // 允许引用本方案内的实体 key 或已存在实体的类名（大写驼峰）
        if (!isset($entityKeys[$entity]) && !preg_match('/^[A-Z][A-Za-z0-9_]*$/', $entity)) {
            throw new \InvalidArgumentException('app.build.error.form_entity_unknown:'.$entity);
        }
    }

    private function validateWorkflow(array $step): void
    {
        if (!isset($step['nodes']) || !\is_array($step['nodes']) || \count($step['nodes']) < 2) {
            throw new \InvalidArgumentException('app.build.error.workflow_nodes_required');
        }

        $hasStart = false;
        $hasEnd = false;
        $nodeKeys = [];
        foreach ($step['nodes'] as $node) {
            if (!\is_array($node)) {
                throw new \InvalidArgumentException('app.build.error.workflow_node_invalid');
            }
            $key = (string) ($node['key'] ?? '');
            if ($key === '') {
                throw new \InvalidArgumentException('app.build.error.workflow_node_key_required');
            }
            if (isset($nodeKeys[$key])) {
                throw new \InvalidArgumentException('app.build.error.workflow_node_duplicate:'.$key);
            }
            $nodeKeys[$key] = true;

            $type = (string) ($node['type'] ?? '');
            if (!\in_array($type, self::NODE_TYPES, true)) {
                throw new \InvalidArgumentException('app.build.error.workflow_node_type_unknown:'.$type);
            }
            if ($type === 'start') {
                $hasStart = true;
            }
            if ($type === 'end') {
                $hasEnd = true;
            }
            if ($type === 'approval' && empty($node['assignee'])) {
                throw new \InvalidArgumentException('app.build.error.workflow_assignee_required:'.$key);
            }
            if ($type === 'condition' && empty($node['expr'])) {
                throw new \InvalidArgumentException('app.build.error.workflow_condition_expr_required:'.$key);
            }
        }

        if (!$hasStart || !$hasEnd) {
            throw new \InvalidArgumentException('app.build.error.workflow_start_end_required');
        }
    }
}
