<?php

namespace App\Tests\App\Form;

use App\Lib\Str;
use App\Service\Form\FieldTypeMap;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\Extension\Core\Type\MoneyType;
use Symfony\Component\Form\Extension\Core\Type\TelType;
use Symfony\Component\Form\Extension\Core\Type\TextType;

/**
 * 控件 → 列 → Form 类型映射 / control → column → form mapping.
 */
class FieldTypeMapTest extends TestCase
{
    public function testColumnMapping(): void
    {
        $this->assertSame(['type' => 'string', 'length' => 32], FieldTypeMap::column('tel'));
        $this->assertSame(['type' => 'decimal', 'precision' => 12, 'scale' => 2], FieldTypeMap::column('money'));
        $this->assertSame(['type' => 'json'], FieldTypeMap::column('tags'));
        $this->assertSame(['type' => 'boolean'], FieldTypeMap::column('switch'));
        $this->assertSame(['type' => 'date'], FieldTypeMap::column('date'));
    }

    public function testDisplayAndComputedTypesHaveNoColumn(): void
    {
        foreach (['section', 'divider', 'textBlock', 'graphic', 'progress', 'formula', 'autoNumber', 'relationSummary', 'duration'] as $type) {
            $this->assertNull(FieldTypeMap::column($type), $type.' should not own a column');
            $this->assertFalse(FieldTypeMap::storesValue($type), $type.' should not store a value');
        }
    }

    public function testRelationTypes(): void
    {
        $this->assertSame('manyToOne', FieldTypeMap::relation('entityRef'));
        $this->assertSame('oneToMany', FieldTypeMap::relation('collection'));
        $this->assertNull(FieldTypeMap::relation('string'));
        $this->assertNull(FieldTypeMap::column('collection'));
        $this->assertTrue(FieldTypeMap::storesValue('collection'));
    }

    public function testFormTypeAgreesWithStr(): void
    {
        foreach (['string', 'text', 'tel', 'email', 'url', 'money', 'number', 'date', 'datetime', 'switch', 'select', 'user', 'signature', 'treeSelect', 'transfer', 'regionAddress'] as $type) {
            $this->assertSame(
                Str::convertFormType($type),
                FieldTypeMap::formType($type),
                'Form type drifted for '.$type
            );
        }

        $this->assertSame(TelType::class, FieldTypeMap::formType('tel'));
        $this->assertSame(MoneyType::class, FieldTypeMap::formType('money'));
        $this->assertSame(TextType::class, FieldTypeMap::formType('unknown-type'));
    }

    public function testControlAndColumnTypeLists(): void
    {
        $controls = FieldTypeMap::controlTypes();
        $this->assertContains('tel', $controls);
        $this->assertContains('collection', $controls);
        $this->assertNotContains('aiFill', $controls);
        $this->assertNotContains('password', $controls);
        $this->assertNotContains('embed', $controls);

        $columns = FieldTypeMap::columnTypes();
        $this->assertContains('decimal', $columns);
        $this->assertNotContains('tel', $columns, 'control types are not column types');
    }

    public function testConfigCanOverrideLength(): void
    {
        $this->assertSame(['type' => 'string', 'length' => 80], FieldTypeMap::column('string', ['length' => 80]));
    }
}
