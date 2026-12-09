<?php

namespace App\Service\Entity;

use App\Entity\Platform\ViewField;
use App\Service\Form\FieldTypeMap;

/**
 * 由字段声明推导模型属性 / derive model properties from field declarations.
 *
 * 只处理可落库的标量/JSON 字段；关系型（entityRef / collection）在 P3.1 暂不支持。
 * Only storable scalar/JSON fields are planned; relations are reported as unsupported.
 */
final class ModelSchemaBuilder
{
    /**
     * @param ViewField[] $fields
     * @return array{properties: array<string, array<string, mixed>>, collections: array<string, array<string, mixed>>, unsupported: array<string, string>}
     */
    public function fromFields(array $fields): array
    {
        $properties = [];
        $collections = [];
        $unsupported = [];

        foreach ($fields as $field) {
            $name = (string) $field->getFieldName();
            if ('' === $name) {
                continue;
            }

            $controlType = (string) $field->getFieldType();
            if (!FieldTypeMap::storesValue($controlType)) {
                continue;
            }

            $config = $field->getConfig() ?? [];

            // 明细表：生成子模型 / collection becomes a child model
            if ('collection' === $controlType) {
                $collections[$name] = [
                    'fieldName' => $name,
                    'label' => (string) $field->getFieldLabel(),
                    'entryFields' => \is_array($config['entryFields'] ?? null) ? $config['entryFields'] : [],
                ];

                continue;
            }

            $column = FieldTypeMap::column($controlType, $config);
            if (null === $column) {
                $relation = FieldTypeMap::relation($controlType);
                $unsupported[$name] = $relation
                    ? sprintf('relation type "%s" is not supported yet', $relation)
                    : 'no column definition';

                continue;
            }

            $properties[$name] = $this->propertyOf($name, (string) $field->getFieldLabel(), $controlType, $config);
        }

        return ['properties' => $properties, 'collections' => $collections, 'unsupported' => $unsupported];
    }

    /**
     * 明细子字段 → 子模型属性 / entry fields to child model properties.
     *
     * @param array<int, array<string, mixed>> $entryFields
     * @return array{properties: array<string, array<string, mixed>>, unsupported: array<string, string>}
     */
    public function fromEntryFields(array $entryFields): array
    {
        $properties = [];
        $unsupported = [];

        foreach ($entryFields as $entry) {
            if (!\is_array($entry)) {
                continue;
            }
            $name = (string) ($entry['name'] ?? '');
            if ('' === $name) {
                continue;
            }
            $controlType = (string) ($entry['type'] ?? 'string');
            if (!FieldTypeMap::storesValue($controlType)) {
                continue;
            }
            $column = FieldTypeMap::column($controlType, $entry);
            if (null === $column) {
                $unsupported[$name] = 'relation/unsupported entry type: '.$controlType;

                continue;
            }
            $properties[$name] = $this->propertyOf(
                $name,
                (string) ($entry['label'] ?? $name),
                $controlType,
                ['required' => (bool) ($entry['required'] ?? false), 'choices' => $entry['choices'] ?? null]
            );
        }

        return ['properties' => $properties, 'unsupported' => $unsupported];
    }

    /**
     * @return array<string, mixed>
     */
    private function propertyOf(string $name, string $label, string $controlType, array $config): array
    {
        $column = FieldTypeMap::column($controlType, $config) ?? ['type' => 'string', 'length' => 255];

        $property = [
            'name' => $name,
            'label' => $label,
            'type' => (string) $column['type'],
            'fieldType' => $controlType,
            'required' => (bool) ($config['required'] ?? false),
            'unique' => (bool) ($config['unique'] ?? false),
        ];
        if (isset($column['length'])) {
            $property['length'] = (int) $column['length'];
        }
        if (isset($column['precision'])) {
            $property['precision'] = (int) $column['precision'];
        }
        if (isset($column['scale'])) {
            $property['scale'] = (int) $column['scale'];
        }
        if (isset($config['choices']) && \is_array($config['choices']) && [] !== $config['choices']) {
            $property['choices'] = $config['choices'];
        }

        return $property;
    }
}
