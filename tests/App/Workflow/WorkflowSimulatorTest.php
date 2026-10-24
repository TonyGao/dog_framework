<?php

namespace App\Tests\App\Workflow;

use App\Service\Workflow\WorkflowConditionEvaluator;
use App\Service\Workflow\WorkflowSimulator;
use PHPUnit\Framework\TestCase;

class WorkflowSimulatorTest extends TestCase
{
    private WorkflowSimulator $simulator;

    protected function setUp(): void
    {
        $this->simulator = new WorkflowSimulator(new WorkflowConditionEvaluator());
    }

    public function testLinearPath(): void
    {
        $spec = ['version' => 2, 'nodes' => [
            ['key' => 'start', 'type' => 'start', 'exits' => [['target' => 'ap']]],
            ['key' => 'ap', 'type' => 'approval', 'assignee' => ['by' => 'applicant'], 'exits' => [['target' => 'end']]],
            ['key' => 'end', 'type' => 'archive'],
        ]];
        $r = $this->simulator->simulate($spec, []);
        $this->assertSame(['start', 'ap', 'end'], array_column($r['path'], 'key'));
        $this->assertTrue($r['endReached']);
    }

    public function testConditionalBranchByData(): void
    {
        $spec = ['version' => 2, 'nodes' => [
            ['key' => 'start', 'type' => 'start', 'exits' => [['target' => 'r']]],
            ['key' => 'r', 'type' => 'router', 'exits' => [
                ['condition' => ['field' => 'amount', 'op' => 'gt', 'value' => 5000], 'target' => 'big'],
                ['target' => 'small'],
            ]],
            ['key' => 'big', 'type' => 'approval', 'assignee' => ['by' => 'role', 'role' => 'boss'], 'exits' => [['target' => 'end']]],
            ['key' => 'small', 'type' => 'approval', 'assignee' => ['by' => 'applicant'], 'exits' => [['target' => 'end']]],
            ['key' => 'end', 'type' => 'archive'],
        ]];

        $big = array_column($this->simulator->simulate($spec, ['amount' => 9000])['path'], 'key');
        $this->assertContains('big', $big);
        $this->assertNotContains('small', $big);

        $small = array_column($this->simulator->simulate($spec, ['amount' => 100])['path'], 'key');
        $this->assertContains('small', $small);
        $this->assertNotContains('big', $small);
    }

    public function testParallelLaunchesAllBranches(): void
    {
        $spec = ['version' => 2, 'nodes' => [
            ['key' => 'start', 'type' => 'start', 'exits' => [['target' => 'pg']]],
            ['key' => 'pg', 'type' => 'parallel', 'exits' => [['target' => 'a'], ['target' => 'b']]],
            ['key' => 'a', 'type' => 'approval', 'assignee' => ['by' => 'role', 'role' => 'x'], 'exits' => [['target' => 'jn']]],
            ['key' => 'b', 'type' => 'approval', 'assignee' => ['by' => 'role', 'role' => 'y'], 'exits' => [['target' => 'jn']]],
            ['key' => 'jn', 'type' => 'join', 'needs' => 2, 'exits' => [['target' => 'end']]],
            ['key' => 'end', 'type' => 'archive'],
        ]];
        $keys = array_column($this->simulator->simulate($spec, [])['path'], 'key');
        $this->assertContains('a', $keys);
        $this->assertContains('b', $keys);
        $this->assertContains('jn', $keys);
    }
}
