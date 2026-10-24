<?php

namespace App\Tests\App\Workflow;

use App\Service\Workflow\WorkflowSpecValidator;
use PHPUnit\Framework\TestCase;

class WorkflowSpecValidatorTest extends TestCase
{
    private WorkflowSpecValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new WorkflowSpecValidator();
    }

    public function testValidSpecPasses(): void
    {
        $this->validator->validate($this->validSpec());
        $this->addToAssertionCount(1);
    }

    public function testMissingEndThrows(): void
    {
        $spec = $this->validSpec();
        $spec['nodes'] = array_values(array_filter($spec['nodes'], static fn ($n) => $n['type'] !== 'end'));

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testDuplicateNodeKeyThrows(): void
    {
        $spec = $this->validSpec();
        $spec['nodes'][] = ['key' => 'start', 'type' => 'end'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testUnknownNodeTypeThrows(): void
    {
        $spec = $this->validSpec();
        $spec['nodes'][] = ['key' => 'x', 'type' => 'teleport'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testApprovalWithoutAssigneeThrows(): void
    {
        $spec = $this->validSpec();
        $spec['nodes'][1] = ['key' => 'a1', 'type' => 'approval'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testConditionWithoutExprThrows(): void
    {
        $spec = $this->validSpec();
        foreach ($spec['nodes'] as $i => $node) {
            if ($node['type'] === 'condition') {
                $spec['nodes'][$i] = ['key' => $node['key'], 'type' => 'condition', 'then' => 'a1', 'else' => 'end'];
            }
        }

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testBranchToUnknownNodeThrows(): void
    {
        $spec = $this->validSpec();
        foreach ($spec['nodes'] as $i => $node) {
            if ($node['type'] === 'condition') {
                $spec['nodes'][$i]['then'] = 'nope';
            }
        }

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testV2RoutesAndExitsPass(): void
    {
        $this->validator->validate($this->validV2Spec());
        $this->addToAssertionCount(1);
    }

    public function testV2ExitTargetUnknownThrows(): void
    {
        $spec = $this->validV2Spec();
        $spec['nodes'][1]['exits'][1]['target'] = 'nope';

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testV2ConditionalExitAfterDefaultThrows(): void
    {
        $spec = $this->validV2Spec();
        $spec['nodes'][1]['exits'] = [
            ['target' => 'end'],
            ['condition' => ['field' => 'amount', 'op' => 'gt', 'value' => 1], 'target' => 'end'],
        ];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testV2SignVotesRequiresThreshold(): void
    {
        $spec = $this->validV2Spec();
        $spec['nodes'][1]['routes'][0]['sign'] = ['mode' => 'votes'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testV2RouteAssigneeByUnknownThrows(): void
    {
        $spec = $this->validV2Spec();
        $spec['nodes'][1]['routes'][0]['assignee'] = ['by' => 'wizard'];

        $this->expectException(\InvalidArgumentException::class);
        $this->validator->validate($spec);
    }

    public function testV2ApprovalWithRoutesOnlyPasses(): void
    {
        $spec = $this->validV2Spec();
        unset($spec['nodes'][1]['assignee']);
        $this->validator->validate($spec);
        $this->addToAssertionCount(1);
    }

    private function validV2Spec(): array
    {
        return [
            'version' => 2,
            'nodes' => [
                ['key' => 'start', 'type' => 'start', 'exits' => [['target' => 'ap']]],
                [
                    'key' => 'ap', 'type' => 'approval', 'name' => '对公会计',
                    'routes' => [
                        [
                            'key' => 'r1', 'name' => '华东',
                            'condition' => ['field' => 'company', 'op' => 'eq', 'value' => 'east'],
                            'assignee' => ['by' => 'role', 'role' => 'acct_east'],
                            'sign' => ['mode' => 'any'],
                        ],
                        [
                            'key' => 'r2', 'name' => '华南',
                            'condition' => ['field' => 'company', 'op' => 'eq', 'value' => 'south'],
                            'assignee' => ['by' => 'role', 'role' => 'acct_south'],
                            'sign' => ['mode' => 'all'],
                        ],
                    ],
                    'fallback' => ['assignee' => ['by' => 'role', 'role' => 'acct_default']],
                    'exits' => [
                        ['key' => 'ok', 'condition' => ['result' => 'approved'], 'target' => 'end'],
                        ['key' => 'back', 'condition' => ['result' => 'rejected'], 'reject' => true, 'target' => 'start'],
                        ['target' => 'end'],
                    ],
                ],
                ['key' => 'end', 'type' => 'archive'],
            ],
        ];
    }

    private function validSpec(): array
    {
        return [
            'nodes' => [
                ['key' => 'start', 'type' => 'start'],
                ['key' => 'a1', 'type' => 'approval', 'name' => '直属上级', 'assignee' => ['by' => 'applicant']],
                ['key' => 'c1', 'type' => 'condition', 'expr' => 'amount > 5000', 'then' => 'a2', 'else' => 'end'],
                ['key' => 'a2', 'type' => 'approval', 'name' => '财务', 'assignee' => ['by' => 'role', 'role' => 'ROLE_FINANCE']],
                ['key' => 'end', 'type' => 'end'],
            ],
        ];
    }
}
