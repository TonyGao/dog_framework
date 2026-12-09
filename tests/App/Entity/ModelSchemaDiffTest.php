<?php

namespace App\Tests\App\Entity;

use App\Service\Entity\ModelSchemaDiff;
use PHPUnit\Framework\TestCase;

/**
 * 模型 schema 差异 / model schema diff.
 */
class ModelSchemaDiffTest extends TestCase
{
    public function testIdenticalSchemasProduceNoChanges(): void
    {
        $diff = (new ModelSchemaDiff())->compare(
            ['a' => ['type' => 'string', 'length' => 32]],
            ['a' => ['type' => 'string', 'length' => 32]]
        );

        $this->assertSame([], $diff['adds']);
        $this->assertSame([], $diff['changes']);
        $this->assertSame([], $diff['drops']);
    }

    public function testAddsChangesAndDropsAreClassified(): void
    {
        $diff = (new ModelSchemaDiff())->compare(
            [
                'a' => ['type' => 'text'],
                'b' => ['type' => 'string', 'length' => 255],
            ],
            [
                'a' => ['type' => 'string', 'length' => 32],
                'c' => ['type' => 'integer'],
            ]
        );

        $this->assertSame(['b'], $diff['adds']);
        $this->assertSame(['c'], $diff['drops']);
        $this->assertArrayHasKey('a', $diff['changes']);
        $this->assertStringContainsString('type: string → text', $diff['changes']['a']);
    }

    public function testLengthChangeIsReported(): void
    {
        $diff = (new ModelSchemaDiff())->compare(
            ['a' => ['type' => 'string', 'length' => 191]],
            ['a' => ['type' => 'string', 'length' => 32]]
        );

        $this->assertArrayHasKey('a', $diff['changes']);
        $this->assertStringContainsString('length: 32 → 191', $diff['changes']['a']);
    }
}
