<?php

namespace App\Service\Form;

use App\Entity\Platform\WorkflowDefinition;
use App\Service\Workflow\WorkflowEngine;

/**
 * 工作流启动适配器 / workflow start adapter.
 *
 * `WorkflowEngine` 是 final，无法在单测中替换；这一层薄适配让表单提交服务可测试。
 * Thin adapter so the submission service can be unit-tested (WorkflowEngine is final).
 */
class FormWorkflowLauncher
{
    public function __construct(private readonly WorkflowEngine $engine) {}

    /**
     * @param array<string, mixed> $data
     */
    public function start(WorkflowDefinition $workflow, array $data, ?string $businessId, ?string $startedBy): void
    {
        $this->engine->start($workflow, $data, $businessId, $startedBy);
    }
}
