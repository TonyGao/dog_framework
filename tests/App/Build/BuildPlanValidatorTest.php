<?php

namespace App\Tests\App\Build;

use App\Service\App\Build\BuildPlanValidator;
use PHPUnit\Framework\TestCase;

class BuildPlanValidatorTest extends TestCase
{
    private BuildPlanValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new BuildPlanValidator();
    }

    public function testValidPlanPasses(): void
    {
        $this->validator->validate($this->validPlan());
        $this->addToAssertionCount(1);
    }

    public function testMissingAppThrows(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate(['steps' => [['type' => 'entity', 'key' => 'A', 'properties' => [['name' => 'x']]]]]);
    }

    public function testMissingStepsThrows(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate(['app' => ['code' => 'x', 'name' => 'X']]);
    }

    public function testUnknownStepTypeThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][] = ['type' => 'unknown_step'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testDuplicateKeyThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][] = ['type' => 'entity', 'key' => 'ExpenseClaim', 'properties' => [['name' => 'foo']]];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testUnknownPropertyTypeThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][0]['properties'][] = ['name' => 'weird', 'type' => 'not_a_type'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testEntityPropertyWithoutTargetThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][0]['properties'][] = ['name' => 'owner', 'type' => 'entity'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testFormReferencingUnknownEntityThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][1]['entity'] = 'lowercase_unknown';

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testWorkflowWithoutEndThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][3]['nodes'] = [
            ['key' => 'n1', 'type' => 'start'],
            ['key' => 'n2', 'type' => 'approval', 'assignee' => ['by' => 'applicant']],
        ];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testApprovalWithoutAssigneeThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][3]['nodes'][1] = ['key' => 'n2', 'type' => 'approval', 'name' => 'x'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    public function testConditionWithoutExprThrows(): void
    {
        $plan = $this->validPlan();
        $plan['steps'][3]['nodes'][2] = ['key' => 'n3', 'type' => 'condition', 'then' => 'n2', 'else' => 'n4'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($plan);
    }

    /**
     * 合法方案示例 / A valid sample plan.
     */
    private function validPlan(): array
    {
        return [
            'app' => ['code' => 'expense_claim', 'name' => '费用报销'],
            'steps' => [
                [
                    'type' => 'entity',
                    'key' => 'ExpenseClaim',
                    'name' => '报销单',
                    'properties' => [
                        ['name' => 'title', 'label' => '事由', 'type' => 'string', 'required' => true],
                        ['name' => 'amount', 'label' => '金额', 'type' => 'decimal', 'precision' => 12, 'scale' => 2],
                    ],
                ],
                ['type' => 'form', 'key' => 'ExpenseClaimForm', 'entity' => 'ExpenseClaim'],
                ['type' => 'list', 'key' => 'ExpenseClaimList', 'entity' => 'ExpenseClaim'],
                [
                    'type' => 'workflow',
                    'key' => 'ExpenseClaimFlow',
                    'form' => 'ExpenseClaimForm',
                    'entity' => 'ExpenseClaim',
                    'nodes' => [
                        ['key' => 'n1', 'type' => 'start'],
                        ['key' => 'n2', 'type' => 'approval', 'assignee' => ['by' => 'applicant']],
                        ['key' => 'n3', 'type' => 'condition', 'expr' => 'amount > 5000', 'then' => 'n2', 'else' => 'n4'],
                        ['key' => 'n4', 'type' => 'end'],
                    ],
                ],
            ],
        ];
    }
}
