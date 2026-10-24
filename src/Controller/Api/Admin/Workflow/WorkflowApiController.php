<?php

namespace App\Controller\Api\Admin\Workflow;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Platform\WorkflowDefinition;
use App\Entity\Platform\WorkflowInstance;
use App\Entity\Platform\WorkflowTask;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 工作流 API / Workflow API.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/workflow')]
class WorkflowApiController extends BaseController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly \App\Service\Workflow\WorkflowEngine $engine,
        private readonly \App\Service\Workflow\WorkflowSpecValidator $validator,
        private readonly \App\Service\Workflow\WorkflowSimulator $simulator,
    ) {}

    /**
     * 校验流程定义（不保存）/ Validate a spec without saving.
     */
    #[Route('/{id}/validate', name: 'api_workflow_validate', methods: ['POST'])]
    public function validateSpec(string $id, Request $request): ApiResponse
    {
        $spec = $request->toArray()['spec'] ?? null;
        if (!\is_array($spec)) {
            return ApiResponse::error('', 'app.workflow.error.spec_required');
        }
        $spec['version'] = (int) ($spec['version'] ?? 2);

        try {
            $this->validator->validate($spec);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode(['ok' => true]), 200, 'app.workflow.msg.valid');
    }

    /**
     * 模拟流程路径 / Simulate the path with given data.
     */
    #[Route('/{id}/simulate', name: 'api_workflow_simulate', methods: ['POST'])]
    public function simulate(string $id, Request $request): ApiResponse
    {
        $payload = $request->toArray();
        $spec = $payload['spec'] ?? null;
        if (!\is_array($spec)) {
            $workflow = $this->em->getRepository(WorkflowDefinition::class)->find($id);
            $spec = $workflow?->getSpec() ?? [];
        }

        return ApiResponse::success(json_encode($this->simulator->simulate($spec, (array) ($payload['data'] ?? []))), 200, 'app.workflow.msg.simulated');
    }

    /**
     * 转办待办 / Transfer a task.
     */
    #[Route('/task/{taskId}/transfer', name: 'api_workflow_transfer', methods: ['POST'])]
    public function transfer(string $taskId, Request $request): ApiResponse
    {
        $payload = $request->toArray();
        try {
            $this->engine->transfer($taskId, (string) ($payload['assigneeType'] ?? 'employee'), (string) ($payload['assigneeId'] ?? ''));
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.workflow.msg.transferred');
    }

    /**
     * 加签 / Add a signer to a node.
     */
    #[Route('/instance/{id}/add-signer', name: 'api_workflow_add_signer', methods: ['POST'])]
    public function addSigner(string $id, Request $request): ApiResponse
    {
        $payload = $request->toArray();
        try {
            $this->engine->addSigner($id, (string) ($payload['nodeKey'] ?? ''), (string) ($payload['assigneeType'] ?? 'employee'), (string) ($payload['assigneeId'] ?? ''));
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.workflow.msg.signer_added');
    }

    /**
     * 保存流程定义 / Save a workflow spec.
     */
    #[Route('/{id}/spec', name: 'api_workflow_save_spec', methods: ['POST'])]
    public function saveSpec(string $id, Request $request): ApiResponse
    {
        $workflow = $this->em->getRepository(WorkflowDefinition::class)->find($id);
        if ($workflow === null) {
            return ApiResponse::error('', 'app.workflow.error.not_found');
        }

        $spec = $request->toArray()['spec'] ?? null;
        if (!\is_array($spec)) {
            return ApiResponse::error('', 'app.workflow.error.spec_required');
        }

        try {
            $this->engine->saveSpec($workflow, $spec);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode(['id' => (string) $workflow->getId()]), 200, 'app.workflow.msg.saved');
    }

    #[Route('/{id}/enable', name: 'api_workflow_enable', methods: ['POST'])]
    public function enable(string $id, Request $request): ApiResponse
    {
        $workflow = $this->em->getRepository(WorkflowDefinition::class)->find($id);
        if ($workflow === null) {
            return ApiResponse::error('', 'app.workflow.error.not_found');
        }

        $workflow->setEnabled((bool) ($request->toArray()['enabled'] ?? true));
        $this->em->flush();

        return ApiResponse::success();
    }

    /**
     * 发起流程 / Start a workflow.
     */
    #[Route('/instance/start', name: 'api_workflow_start', methods: ['POST'])]
    public function start(Request $request): ApiResponse
    {
        $payload = $request->toArray();
        $workflow = $this->em->getRepository(WorkflowDefinition::class)->find((string) ($payload['workflowId'] ?? ''));
        if ($workflow === null) {
            return ApiResponse::error('', 'app.workflow.error.not_found');
        }

        try {
            $instance = $this->engine->start(
                $workflow,
                (array) ($payload['data'] ?? []),
                $payload['businessId'] ?? null,
                $this->currentEmployeeId()
            );
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($this->serializeInstance($instance)), 200, 'app.workflow.msg.started');
    }

    /**
     * 处理待办 / Act on a task.
     */
    #[Route('/task/{taskId}/action', name: 'api_workflow_action', methods: ['POST'])]
    public function action(string $taskId, Request $request): ApiResponse
    {
        $payload = $request->toArray();
        $action = (string) ($payload['action'] ?? 'approve');

        try {
            $instance = $this->engine->complete($taskId, $action, $payload['comment'] ?? null);
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($this->serializeInstance($instance)), 200, 'app.workflow.msg.done');
    }

    #[Route('/tasks', name: 'api_workflow_tasks', methods: ['GET'])]
    public function tasks(): ApiResponse
    {
        $tasks = $this->engine->tasksFor($this->currentEmployeeId() ?? '');

        return ApiResponse::success(json_encode(array_map(fn (WorkflowTask $t) => [
            'id' => (string) $t->getId(),
            'nodeKey' => $t->getNodeKey(),
            'action' => $t->getAction(),
            'status' => $t->getStatus(),
            'instanceId' => (string) $t->getInstance()?->getId(),
            'workflow' => $t->getInstance()?->getWorkflow()?->getName(),
            'createdAt' => $t->getCreatedAt()?->format('Y-m-d H:i'),
        ], $tasks)));
    }

    #[Route('/instance/{id}', name: 'api_workflow_instance', methods: ['GET'])]
    public function instance(string $id): ApiResponse
    {
        $instance = $this->em->getRepository(WorkflowInstance::class)->find($id);
        if ($instance === null) {
            return ApiResponse::error('', 'app.workflow.error.instance_not_found');
        }

        return ApiResponse::success(json_encode($this->serializeInstance($instance)));
    }

    /**
     * 流程效率报表 / Workflow efficiency report.
     */
    #[Route('/{id}/report', name: 'api_workflow_report', methods: ['GET'])]
    public function report(string $id): ApiResponse
    {
        $workflow = $this->em->getRepository(WorkflowDefinition::class)->find($id);
        if ($workflow === null) {
            return ApiResponse::error('', 'app.workflow.error.not_found');
        }

        $instances = $this->em->getRepository(WorkflowInstance::class)->findBy(['workflow' => $workflow]);
        $byStatus = ['running' => 0, 'approved' => 0, 'rejected' => 0, 'canceled' => 0];
        $durations = [];
        foreach ($instances as $inst) {
            $st = $inst->getStatus();
            $byStatus[$st] = ($byStatus[$st] ?? 0) + 1;
            if ($inst->getFinishedAt() && $inst->getStartedAt()) {
                $durations[] = $inst->getFinishedAt()->getTimestamp() - $inst->getStartedAt()->getTimestamp();
            }
        }

        $tasks = $this->em->getRepository(WorkflowTask::class)->createQueryBuilder('t')
            ->andWhere('t.instance IN (SELECT i.id FROM '.WorkflowInstance::class.' i WHERE i.workflow = :w)')
            ->setParameter('w', $workflow)
            ->getQuery()->getResult();

        $perNode = [];
        foreach ($tasks as $task) {
            $key = $task->getNodeKey();
            if (!isset($perNode[$key])) {
                $perNode[$key] = ['node' => $key, 'total' => 0, 'pending' => 0, 'done' => 0, 'avgMinutes' => 0, '_sum' => 0, '_n' => 0];
            }
            ++$perNode[$key]['total'];
            if ($task->getStatus() === 'pending') {
                ++$perNode[$key]['pending'];
            }
            if ($task->getStatus() === 'done') {
                ++$perNode[$key]['done'];
            }
            if ($task->getActedAt() && $task->getCreatedAt()) {
                $perNode[$key]['_sum'] += $task->getActedAt()->getTimestamp() - $task->getCreatedAt()->getTimestamp();
                ++$perNode[$key]['_n'];
            }
        }
        foreach ($perNode as &$row) {
            $row['avgMinutes'] = $row['_n'] > 0 ? round($row['_sum'] / $row['_n'] / 60, 1) : 0;
            unset($row['_sum'], $row['_n']);
        }
        unset($row);

        $avgInstance = $durations ? round(array_sum($durations) / \count($durations) / 60, 1) : 0;

        return ApiResponse::success(json_encode([
            'instances' => \count($instances),
            'byStatus' => $byStatus,
            'avgInstanceMinutes' => $avgInstance,
            'nodes' => array_values($perNode),
        ]), 200, 'app.workflow.msg.reported');
    }

    private function currentEmployeeId(): ?string
    {
        $user = $this->getUser();
        if ($user !== null && method_exists($user, 'getId')) {
            return (string) $user->getId();
        }

        return null;
    }

    private function serializeInstance(WorkflowInstance $instance): array
    {
        return [
            'id' => (string) $instance->getId(),
            'workflow' => $instance->getWorkflow()?->getName(),
            'status' => $instance->getStatus(),
            'currentNodeKey' => $instance->getCurrentNodeKey(),
        ];
    }
}
