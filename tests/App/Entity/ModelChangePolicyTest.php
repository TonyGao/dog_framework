<?php

namespace App\Tests\App\Entity;

use App\Service\Entity\ModelChangePolicy;
use PHPUnit\Framework\TestCase;

/**
 * 受控 schema 变更策略 / controlled schema change policy.
 */
class ModelChangePolicyTest extends TestCase
{
    private ModelChangePolicy $policy;

    protected function setUp(): void
    {
        $this->policy = new ModelChangePolicy();
    }

    public function testAllowsLongerStrings(): void
    {
        $this->assertTrue($this->policy->supports(
            ['type' => 'string', 'length' => 32],
            ['type' => 'string', 'length' => 191]
        ));
        $this->assertFalse($this->policy->supports(
            ['type' => 'string', 'length' => 191],
            ['type' => 'string', 'length' => 32]
        ));
    }

    public function testAllowsStringToText(): void
    {
        $this->assertTrue($this->policy->supports(
            ['type' => 'string', 'length' => 255],
            ['type' => 'text']
        ));
        $this->assertFalse($this->policy->supports(
            ['type' => 'text'],
            ['type' => 'string', 'length' => 255]
        ));
    }

    public function testDecimalMustGrow(): void
    {
        $this->assertTrue($this->policy->supports(
            ['type' => 'decimal', 'precision' => 12, 'scale' => 2],
            ['type' => 'decimal', 'precision' => 20, 'scale' => 4]
        ));
        $this->assertFalse($this->policy->supports(
            ['type' => 'decimal', 'precision' => 12, 'scale' => 2],
            ['type' => 'decimal', 'precision' => 12, 'scale' => 1]
        ));
    }

    public function testOtherTypeChangesAreBlocked(): void
    {
        $this->assertFalse($this->policy->supports(
            ['type' => 'integer'],
            ['type' => 'decimal', 'precision' => 12, 'scale' => 2]
        ));
        $this->assertTrue($this->policy->supports(['type' => 'date'], ['type' => 'date']));
    }
}
