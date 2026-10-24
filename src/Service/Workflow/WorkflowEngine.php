<?php

namespace App\Service\Workflow;

use App\Entity\Platform\WorkflowDefinition;
use App\Entity\Platform\WorkflowInstance;
use App\Entity\Platform\WorkflowNode;
use App\Entity\Platform\WorkflowTask;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 工作流引擎（v2 泛微范式）/ Workflow engine (v2).
 *
 * 出口驱动 + 节点内办理人分支 + 会签聚合 + 并行分支/汇聚。
 * Exit-driven routing + in-node routes + countersign + parallel/join.
 */
final class WorkflowEngine
{
    private const MAX_STEPS = 200;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly WorkflowSpecValidator $validator,
        private readonly AssigneeResolver $assigneeResolver,
        private readonly WorkflowConditionEvaluator $conditions,
    ) {}

    public function saveSpec(WorkflowDefinition $workflow, array $spec): void
    {
        $spec['version'] = (int) ($spec['version'] ?? 2);
        $this->validator->validate($spec);

        $this->em->createQueryBuilder()->delete(WorkflowNode::class, 'n')
            ->where('n.workflow = :w')->setParameter('w', $workflow)
            ->getQuery()->execute();

        $workflow->setSpec($spec);

        $sort = 0;
        foreach ($spec['nodes'] as $node) {
            $entity = new WorkflowNode();
            $entity->setWorkflow($workflow)
                ->setNodeKey((string) $node['key'])
                ->setType((string) $node['type'])
                ->setName(isset($node['name']) ? (string) $node['name'] : null)
                ->setAssignee($node['assignee'] ?? null)
                ->setRoutes($node['routes'] ?? null)
                ->setFallback($node['fallback'] ?? null)
                ->setExits($node['exits'] ?? null)
                ->setConditionExpr(isset($node['expr']) ? (string) $node['expr'] : null)
                ->setFieldPerm($node['fieldPerm'] ?? null)
                ->setTimeoutHours(isset($node['timeoutHours']) ? (int) $node['timeoutHours'] : null)
                ->setSortOrder($sort++);
            $this->em->persist($entity);
        }

        $this->em->persist($workflow);
        $this->em->flush();
    }

    public function start(WorkflowDefinition $workflow, array $data, ?string $businessId = null, ?string $startedBy = null): WorkflowInstance
    {
        if (!$workflow->isEnabled()) {
            throw new \RuntimeException('app.workflow.error.disabled');
        }

        $instance = new WorkflowInstance();
        $instance->setWorkflow($workflow)
            ->setData($data)
            ->setBusinessId($businessId)
            ->setBusinessEntity($workflow->getEntity()?->getFqn())
            ->setStartedBy($startedBy)
            ->setStartedAt(new \DateTime())
            ->setWorkflowVersion($workflow->getVersion())
            ->setStatus('running')
            ->setActive([])
            ->setArrivals([]);

        $this->em->persist($instance);
        $this->em->flush();

        $startKey = $this->firstNodeKey($workflow->getSpec(), 'start');
        $this->run($instance, $startKey ? [['nodeKey' => $startKey]] : []);
        $this->em->flush();

        return $instance;
    }

    public function complete(string $taskId, string $action, ?string $comment = null): WorkflowInstance
    {
        $task = $this->em->getRepository(WorkflowTask::class)->find($taskId);
        if ($task === null) {
            throw new \RuntimeException('app.workflow.error.task_not_found');
        }
        if ($task->getStatus() !== 'pending') {
            throw new \RuntimeException('app.workflow.error.task_done');
        }

        $instance = $task->getInstance();
        $spec = $instance->getWorkflow()->getSpec();
        $node = $this->nodeByKey($spec, $task->getNodeKey());
        if ($node === null) {
            throw new \RuntimeException('app.workflow.error.node_missing');
        }

        $task->setStatus('done')->setAction($action)->setComment($comment)->setActedAt(new \DateTime());
        $this->em->persist($task);
        $this->em->flush();

        $result = $this->resolveNodeResult($instance, $node, $task, $action);
        if ($result === null) {
            $this->em->flush();

            return $instance;
        }

        $this->cancelPendingOfNode($instance, (string) $node['key']);

        // 移除该节点活动令牌 / drop tokens of this node
        $active = array_values(array_filter(
            $instance->getActive() ?? [],
            static fn ($tk) => (string) ($tk['nodeKey'] ?? '') !== (string) $node['key']
        ));

        if ($result === 'approved') {
            foreach ($this->nextTargets($instance, $node, 'approved', false) as $target) {
                $active[] = ['nodeKey' => $target];
            }
            $this->run($instance, $active);
        } else {
            $this->reject($instance, $node, $active);
        }

        $this->em->flush();

        return $instance;
    }

    /**
     * 加签：在当前节点新增处理人 / Add an approver to the current node.
     */
    public function addSigner(string $instanceId, string $nodeKey, string $assigneeType, string $assigneeId): void
    {
        $instance = $this->findInstance($instanceId);
        $this->createTasks($instance, $nodeKey, null, [['type' => $assigneeType, 'id' => $assigneeId]], 'pending', null);
        $this->em->flush();
    }

    /**
     * 转办：将待办改派他人 / Reassign a task to another user.
     */
    public function transfer(string $taskId, string $assigneeType, string $assigneeId): WorkflowTask
    {
        $task = $this->em->getRepository(WorkflowTask::class)->find($taskId);
        if ($task === null || $task->getStatus() !== 'pending') {
            throw new \RuntimeException('app.workflow.error.task_not_found');
        }
        $task->setAssigneeType($assigneeType)->setAssigneeId($assigneeId);
        $this->em->persist($task);
        $this->em->flush();

        return $task;
    }

    public function withdraw(string $instanceId): WorkflowInstance
    {
        $instance = $this->findInstance($instanceId);
        $instance->setStatus('canceled')->setFinishedAt(new \DateTime())->setCurrentNodeKey(null)->setCurrentRouteKey(null)->setActive([]);
        $this->cancelPending($instance);
        $this->em->persist($instance);
        $this->em->flush();

        return $instance;
    }

    /**
     * @return WorkflowTask[]
     */
    public function tasksFor(string $assigneeId, bool $onlyPending = true): array
    {
        $qb = $this->em->getRepository(WorkflowTask::class)->createQueryBuilder('t')
            ->andWhere('t.assigneeId = :a')->setParameter('a', $assigneeId)
            ->orderBy('t.createdAt', 'DESC');
        if ($onlyPending) {
            $qb->andWhere('t.status = :s')->setParameter('s', 'pending');
        }

        return $qb->getQuery()->getResult();
    }

    /* -------------------- internals -------------------- */

    /**
     * 处理令牌队列 / Process the token queue.
     *
     * @param array<int, array{nodeKey: string, resubmit?: bool}> $tokens
     */
    private function run(WorkflowInstance $instance, array $tokens): void
    {
        $spec = $instance->getWorkflow()->getSpec();
        $guard = 0;
        $waiting = [];

        while (!empty($tokens) && $guard++ < self::MAX_STEPS) {
            $token = array_shift($tokens);
            $node = $this->nodeByKey($spec, (string) ($token['nodeKey'] ?? ''));
            if ($node === null) {
                continue;
            }
            $type = (string) ($node['type'] ?? '');

            if (\in_array($type, ['archive', 'end'], true)) {
                continue; // 分支结束 / branch ends
            }

            if (\in_array($type, ['approval', 'submit', 'handle'], true)) {
                if (!empty($token['waiting'])) {
                    $waiting[] = $token; // 已在等待，勿重复建待办 / already waiting
                    continue;
                }
                $created = $this->createNodeTasks($instance, $node);
                if ($created === 'auto-approved') {
                    foreach ($this->nextTargets($instance, $node, 'approved', false) as $t) {
                        $tokens[] = ['nodeKey' => $t];
                    }
                    continue;
                }
                if ($created === 'auto-rejected') {
                    $this->cancelPendingOfNode($instance, (string) $node['key']);
                    $this->reject($instance, $node, array_merge($tokens, $waiting));

                    return;
                }
                $token['waiting'] = true;
                $waiting[] = $token;
                continue;
            }

            if ($type === 'parallel') {
                foreach ($this->nextTargets($instance, $node, 'approved', true) as $t) {
                    $tokens[] = ['nodeKey' => $t];
                }
                continue;
            }

            if ($type === 'join') {
                $arrivals = $instance->getArrivals() ?? [];
                $key = (string) $node['key'];
                $arrivals[$key] = (int) ($arrivals[$key] ?? 0) + 1;
                $needs = max(1, (int) ($node['needs'] ?? 1));
                if ($arrivals[$key] >= $needs) {
                    unset($arrivals[$key]);
                    $instance->setArrivals($arrivals);
                    foreach ($this->nextTargets($instance, $node, 'approved', false) as $t) {
                        $tokens[] = ['nodeKey' => $t];
                    }
                } else {
                    $instance->setArrivals($arrivals);
                }
                continue;
            }

            if ($type === 'cc') {
                $this->createTasks($instance, (string) $node['key'], null, $this->assigneeResolver->resolve($node['assignee'] ?? [], $instance), 'done', null);
                foreach ($this->nextTargets($instance, $node, 'approved', false) as $t) {
                    $tokens[] = ['nodeKey' => $t];
                }
                continue;
            }

            if ($type === 'start' && !empty($token['resubmit'])) {
                // 退回发起人：生成待办等待重新提交 / reject-to-start waits for resubmission
                $assignees = $this->assigneeResolver->resolve($node['assignee'] ?? ['by' => 'applicant'], $instance);
                if (empty($assignees)) {
                    $assignees = $this->assigneeResolver->resolve(['by' => 'applicant'], $instance);
                }
                $this->createTasks($instance, (string) $node['key'], null, $assignees, 'pending', null);
                $token['waiting'] = true;
                $waiting[] = $token;
                continue;
            }

            // start / router / condition / auto：按出口继续
            foreach ($this->nextTargets($instance, $node, 'approved', false) as $t) {
                $tokens[] = ['nodeKey' => $t];
            }
        }

        $active = array_merge($tokens, $waiting);
        $instance->setActive($active);
        $instance->setCurrentNodeKey($active[0]['nodeKey'] ?? null);
        if (empty($active)) {
            $this->finish($instance);
        }
        $this->em->persist($instance);
    }

    /**
     * 计算后继节点 / Resolve next targets.
     *
     * @return string[]
     */
    private function nextTargets(WorkflowInstance $instance, array $node, string $result, bool $all): array
    {
        $spec = $instance->getWorkflow()->getSpec();
        $data = $instance->getData() ?? [];

        if (!empty($node['exits']) && \is_array($node['exits'])) {
            $out = [];
            foreach ($node['exits'] as $exit) {
                $matched = empty($exit['condition']) || $this->conditions->matches($exit['condition'], $data, ['result' => $result]);
                if ($matched && !empty($exit['target'])) {
                    $this->applyExitActions($instance, $exit);
                    $out[] = (string) $exit['target'];
                    if (!$all) {
                        return $out;
                    }
                }
            }
            if ($out) {
                return $out;
            }
            if (!$all) {
                return [];
            }
        }

        // 兼容 v1 / legacy fallback
        $nodes = $spec['nodes'] ?? [];
        foreach ($nodes as $i => $n) {
            if (($n['key'] ?? null) !== ($node['key'] ?? null)) {
                continue;
            }
            if (($n['type'] ?? '') === 'condition') {
                $cond = $this->legacyCondition($n, $instance) ? ($n['then'] ?? null) : ($n['else'] ?? null);

                return $cond ? [(string) $cond] : [];
            }
            $next = $nodes[$i + 1]['key'] ?? null;

            return $next ? [(string) $next] : [];
        }

        return [];
    }

    /**
     * 出口附加规则 / exit actions: setField / notify.
     */
    private function applyExitActions(WorkflowInstance $instance, array $exit): void
    {
        foreach (($exit['actions'] ?? []) as $act) {
            if (!\is_array($act)) {
                continue;
            }
            $type = (string) ($act['type'] ?? '');
            if ($type === 'setField') {
                $field = (string) ($act['field'] ?? '');
                if ($field === '') {
                    continue;
                }
                $data = $instance->getData() ?? [];
                $data[$field] = $act['value'] ?? null;
                $instance->setData($data);
                $this->em->persist($instance);
            } elseif ($type === 'notify') {
                $assignees = $this->assigneeResolver->resolve($act['assignee'] ?? [], $instance);
                if (!empty($assignees)) {
                    $this->createTasks($instance, (string) ($exit['key'] ?? ''), null, $assignees, 'done', null);
                }
            }
        }
    }

    private function createNodeTasks(WorkflowInstance $instance, array $node): string
    {
        $nodeKey = (string) $node['key'];
        $data = $instance->getData() ?? [];

        if (!empty($node['routes']) && \is_array($node['routes'])) {
            foreach ($node['routes'] as $route) {
                if (!$this->conditions->matches($route['condition'] ?? null, $data, [])) {
                    continue;
                }
                $assignees = $this->assigneeResolver->resolve($route['assignee'] ?? [], $instance);
                if (empty($assignees)) {
                    continue;
                }
                $routeKey = isset($route['key']) ? (string) $route['key'] : null;
                $this->createTasks($instance, $nodeKey, $routeKey, $assignees, 'pending', $route['sign'] ?? null);
                $instance->setCurrentRouteKey($routeKey);

                return '';
            }
            if (!empty($node['fallback']['assignee'])) {
                $assignees = $this->assigneeResolver->resolve($node['fallback']['assignee'], $instance);
                if (!empty($assignees)) {
                    $this->createTasks($instance, $nodeKey, null, $assignees, 'pending', $node['fallback']['sign'] ?? null);
                    $instance->setCurrentRouteKey(null);

                    return '';
                }
            }

            return $this->applyNoAssigneeStrategy($node);
        }

        $assignees = $this->assigneeResolver->resolve($node['assignee'] ?? [], $instance);
        if (empty($assignees)) {
            return $this->applyNoAssigneeStrategy($node);
        }
        $this->createTasks($instance, $nodeKey, null, $assignees, 'pending', $node['sign'] ?? null);
        $instance->setCurrentRouteKey(null);

        return '';
    }

    private function applyNoAssigneeStrategy(array $node): string
    {
        return ((string) ($node['noAssignee'] ?? 'autoApprove')) === 'autoReject' ? 'auto-rejected' : 'auto-approved';
    }

    private function resolveNodeResult(WorkflowInstance $instance, array $node, WorkflowTask $task, string $action): ?string
    {
        $nodeKey = (string) $node['key'];
        $pending = $this->pendingCount($instance, $nodeKey);
        $approved = $this->approvedCount($instance, $nodeKey);
        $total = $pending + $approved;
        $sign = $this->signForTask($node, $task);
        $mode = (string) ($sign['mode'] ?? 'any');

        if ($action === 'reject') {
            return 'rejected';
        }

        switch ($mode) {
            case 'all':
                return $pending === 0 ? 'approved' : null;
            case 'votes':
                $threshold = (int) ($sign['votes'] ?? 1);
                if ($approved >= $threshold) {
                    return 'approved';
                }

                return ($approved + $pending) < $threshold ? 'rejected' : null;
            case 'percent':
                $percent = (float) ($sign['percent'] ?? 100);
                $needed = (int) ceil($total * $percent / 100);
                if ($approved >= $needed) {
                    return 'approved';
                }

                return ($approved + $pending) < $needed ? 'rejected' : null;
            case 'seq':
                return $pending > 0 ? null : 'approved';
            case 'any':
            default:
                return 'approved';
        }
    }

    /**
     * 退回：走退回出口（若目标为开始节点则等待重新提交）/ Reject via reject exit.
     */
    private function reject(WorkflowInstance $instance, array $node, array $tokens): void
    {
        $spec = $instance->getWorkflow()->getSpec();
        $target = null;
        foreach (($node['exits'] ?? []) as $exit) {
            $isReject = !empty($exit['reject']) || (($exit['condition']['result'] ?? null) === 'rejected');
            if ($isReject && !empty($exit['target'])) {
                $target = (string) $exit['target'];
                break;
            }
        }

        if ($target === null) {
            $instance->setStatus('rejected')->setFinishedAt(new \DateTime())->setCurrentNodeKey(null)->setCurrentRouteKey(null)->setActive([]);
            $this->cancelPending($instance);
            $this->em->persist($instance);

            return;
        }

        $targetNode = $this->nodeByKey($spec, $target);
        $token = ['nodeKey' => $target];
        if (($targetNode['type'] ?? '') === 'start') {
            $token['resubmit'] = true;
        }
        $tokens[] = $token;
        $this->run($instance, $tokens);
    }

    /**
     * @param array<int, array{type: string, id: string}> $assignees
     */
    private function createTasks(WorkflowInstance $instance, string $nodeKey, ?string $routeKey, array $assignees, string $status, ?array $sign): void
    {
        $mode = (string) ($sign['mode'] ?? 'any');
        $list = ($status === 'pending' && $mode === 'seq') ? \array_slice($assignees, 0, 1) : $assignees;

        foreach ($list as $assignee) {
            $task = new WorkflowTask();
            $task->setInstance($instance)
                ->setNodeKey($nodeKey)
                ->setRouteKey($routeKey)
                ->setAssigneeType((string) $assignee['type'])
                ->setAssigneeId((string) $assignee['id'])
                ->setStatus($status)
                ->setAction($status === 'done' ? 'cc' : 'pending')
                ->setActedAt($status === 'done' ? new \DateTime() : null);
            $this->em->persist($task);
        }
    }

    private function signForTask(array $node, WorkflowTask $task): array
    {
        $routeKey = $task->getRouteKey();
        if ($routeKey && !empty($node['routes']) && \is_array($node['routes'])) {
            foreach ($node['routes'] as $route) {
                if ((string) ($route['key'] ?? '') === $routeKey) {
                    return $route['sign'] ?? [];
                }
            }
        }
        if ($routeKey === null && !empty($node['fallback']['sign'])) {
            return $node['fallback']['sign'];
        }

        return \is_array($node['sign'] ?? null) ? $node['sign'] : [];
    }

    private function pendingCount(WorkflowInstance $instance, string $nodeKey): int
    {
        return (int) $this->em->getRepository(WorkflowTask::class)->createQueryBuilder('t')
            ->select('COUNT(t.id)')
            ->andWhere('t.instance = :i')->setParameter('i', $instance)
            ->andWhere('t.nodeKey = :n')->setParameter('n', $nodeKey)
            ->andWhere('t.status = :s')->setParameter('s', 'pending')
            ->getQuery()->getSingleScalarResult();
    }

    private function approvedCount(WorkflowInstance $instance, string $nodeKey): int
    {
        return (int) $this->em->getRepository(WorkflowTask::class)->createQueryBuilder('t')
            ->select('COUNT(t.id)')
            ->andWhere('t.instance = :i')->setParameter('i', $instance)
            ->andWhere('t.nodeKey = :n')->setParameter('n', $nodeKey)
            ->andWhere('t.status = :s')->setParameter('s', 'done')
            ->andWhere('t.action = :a')->setParameter('a', 'approve')
            ->getQuery()->getSingleScalarResult();
    }

    private function cancelPendingOfNode(WorkflowInstance $instance, string $nodeKey): void
    {
        $tasks = $this->em->getRepository(WorkflowTask::class)->findBy(['instance' => $instance, 'nodeKey' => $nodeKey, 'status' => 'pending']);
        foreach ($tasks as $task) {
            $task->setStatus('canceled');
            $this->em->persist($task);
        }
    }

    private function cancelPending(WorkflowInstance $instance): void
    {
        $tasks = $this->em->getRepository(WorkflowTask::class)->findBy(['instance' => $instance, 'status' => 'pending']);
        foreach ($tasks as $task) {
            $task->setStatus('canceled');
            $this->em->persist($task);
        }
    }

    private function legacyCondition(array $node, WorkflowInstance $instance): bool
    {
        $expr = (string) ($node['expr'] ?? '');
        if ($expr === '') {
            return true;
        }

        try {
            return (bool) (new \Symfony\Component\ExpressionLanguage\ExpressionLanguage())->evaluate($expr, $instance->getData() ?? []);
        } catch (\Throwable) {
            return false;
        }
    }

    private function finish(WorkflowInstance $instance): void
    {
        $instance->setStatus('approved')->setFinishedAt(new \DateTime())->setCurrentNodeKey(null)->setCurrentRouteKey(null)->setActive([]);
        $this->em->persist($instance);
    }

    private function findInstance(string $id): WorkflowInstance
    {
        $instance = $this->em->getRepository(WorkflowInstance::class)->find($id);
        if ($instance === null) {
            throw new \RuntimeException('app.workflow.error.instance_not_found');
        }

        return $instance;
    }

    private function nodeByKey(array $spec, string $key): ?array
    {
        foreach ($spec['nodes'] ?? [] as $node) {
            if (($node['key'] ?? null) === $key) {
                return $node;
            }
        }

        return null;
    }

    private function firstNodeKey(array $spec, string $type): ?string
    {
        foreach ($spec['nodes'] ?? [] as $node) {
            if (($node['type'] ?? null) === $type) {
                return (string) $node['key'];
            }
        }

        return null;
    }
}
