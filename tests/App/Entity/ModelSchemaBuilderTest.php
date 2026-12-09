<?php

namespace App\Tests\App\Entity;

use App\Entity\Platform\ViewField;
use App\Service\Entity\ModelSchemaBuilder;
use PHPUnit\Framework\TestCase;

/**
 * 字段声明 → 模型属性 / field declarations to model properties.
 */
class ModelSchemaBuilderTest extends TestCase
{
    private function field(string $name, string $type, array $config = [], string $label = ''): ViewField
    {
        return (new ViewField())
            ->setFieldName($name)
            ->setFieldType($type)
            ->setFieldLabel($label ?: $name)
            ->setConfig($config);
    }

    public function testBuildsStorableColumns(): void
    {
        $built = (new ModelSchemaBuilder())->fromFields([
            $this->field('f_tel_1', 'tel', ['required' => true]),
            $this->field('f_money_1', 'money'),
            $this->field('f_tags_1', 'tags'),
            $this->field('f_int_1', 'integer'),
        ]);

        $this->assertSame([], $built['unsupported']);
        $this->assertSame('string', $built['properties']['f_tel_1']['type']);
        $this->assertSame(32, $built['properties']['f_tel_1']['length']);
        $this->assertTrue($built['properties']['f_tel_1']['required']);
        $this->assertSame('decimal', $built['properties']['f_money_1']['type']);
        $this->assertSame(12, $built['properties']['f_money_1']['precision']);
        $this->assertSame('json', $built['properties']['f_tags_1']['type']);
        $this->assertSame('integer', $built['properties']['f_int_1']['type']);
    }

    public function testSkipsDisplayAndComputedFields(): void
    {
        $built = (new ModelSchemaBuilder())->fromFields([
            $this->field('f_graphic_1', 'graphic'),
            $this->field('f_formula_1', 'formula'),
            $this->field('f_textblock_1', 'textBlock'),
            $this->field('f_tel_1', 'tel'),
        ]);

        $this->assertSame(['f_tel_1'], array_keys($built['properties']));
        $this->assertSame([], $built['unsupported']);
    }

    public function testCollectionsBecomeChildModels(): void
    {
        $built = (new ModelSchemaBuilder())->fromFields([
            $this->field('f_items_1', 'collection', [
                'entryFields' => [
                    ['name' => 'item_name', 'label' => '名称', 'type' => 'string', 'required' => true],
                    ['name' => 'amount', 'label' => '金额', 'type' => 'money'],
                ],
            ]),
            $this->field('f_ref_1', 'entityRef'),
        ]);

        $this->assertSame([], $built['properties']);
        $this->assertArrayHasKey('f_items_1', $built['collections']);
        $this->assertCount(2, $built['collections']['f_items_1']['entryFields']);
        $this->assertArrayHasKey('f_ref_1', $built['unsupported']);
        $this->assertStringContainsString('manyToOne', $built['unsupported']['f_ref_1']);
    }

    public function testEntryFieldsBecomeChildProperties(): void
    {
        $built = (new ModelSchemaBuilder())->fromEntryFields([
            ['name' => 'item_name', 'label' => '名称', 'type' => 'string'],
            ['name' => 'amount', 'label' => '金额', 'type' => 'money', 'required' => true],
            ['name' => 'photo', 'label' => '照片', 'type' => 'graphic'],
        ]);

        $this->assertSame(['item_name', 'amount'], array_keys($built['properties']));
        $this->assertSame('decimal', $built['properties']['amount']['type']);
        $this->assertTrue($built['properties']['amount']['required']);
        $this->assertSame([], $built['unsupported']);
    }
}
