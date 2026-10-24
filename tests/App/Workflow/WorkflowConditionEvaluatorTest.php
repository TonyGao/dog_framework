<?php

namespace App\Tests\App\Workflow;

use App\Service\Workflow\WorkflowConditionEvaluator;
use PHPUnit\Framework\TestCase;

class WorkflowConditionEvaluatorTest extends TestCase
{
    private WorkflowConditionEvaluator $evaluator;

    protected function setUp(): void
    {
        $this->evaluator = new WorkflowConditionEvaluator();
    }

    public function testEmptyConditionMatches(): void
    {
        $this->assertTrue($this->evaluator->matches(null, []));
        $this->assertTrue($this->evaluator->matches([], []));
    }

    public function testEqAndNe(): void
    {
        $data = ['company' => 'east'];
        $this->assertTrue($this->evaluator->matches(['field' => 'company', 'op' => 'eq', 'value' => 'east'], $data));
        $this->assertFalse($this->evaluator->matches(['field' => 'company', 'op' => 'eq', 'value' => 'west'], $data));
        $this->assertTrue($this->evaluator->matches(['field' => 'company', 'op' => 'ne', 'value' => 'west'], $data));
    }

    public function testNumericOps(): void
    {
        $data = ['amount' => 8000];
        $this->assertTrue($this->evaluator->matches(['field' => 'amount', 'op' => 'gt', 'value' => 5000], $data));
        $this->assertFalse($this->evaluator->matches(['field' => 'amount', 'op' => 'lt', 'value' => 5000], $data));
        $this->assertTrue($this->evaluator->matches(['field' => 'amount', 'op' => 'ge', 'value' => 8000], $data));
    }

    public function testInAndContains(): void
    {
        $data = ['company' => ['east', 'south'], 'name' => 'hello world'];
        $this->assertTrue($this->evaluator->matches(['field' => 'company', 'op' => 'in', 'value' => ['east']], $data));
        $this->assertFalse($this->evaluator->matches(['field' => 'company', 'op' => 'notIn', 'value' => ['east']], $data));
        $this->assertTrue($this->evaluator->matches(['field' => 'name', 'op' => 'contains', 'value' => 'world'], $data));
    }

    public function testEmptyAndResultAndGroups(): void
    {
        $this->assertTrue($this->evaluator->matches(['field' => 'x', 'op' => 'empty'], []));
        $this->assertTrue($this->evaluator->matches(['result' => 'approved'], [], ['result' => 'approved']));
        $this->assertFalse($this->evaluator->matches(['result' => 'approved'], [], ['result' => 'rejected']));
        $this->assertTrue($this->evaluator->matches(['all' => [['field' => 'a', 'op' => 'eq', 'value' => 1]]], ['a' => 1]));
        $this->assertFalse($this->evaluator->matches(['all' => [['field' => 'a', 'op' => 'eq', 'value' => 2]]], ['a' => 1]));
        $this->assertTrue($this->evaluator->matches(['any' => [['field' => 'a', 'op' => 'eq', 'value' => 2], ['field' => 'a', 'op' => 'eq', 'value' => 1]]], ['a' => 1]));
    }
}
