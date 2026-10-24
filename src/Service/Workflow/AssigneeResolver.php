<?php

namespace App\Service\Workflow;

use App\Entity\Organization\Employee;
use App\Entity\Platform\WorkflowInstance;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 处理人解析 / Assignee resolver.
 *
 * 把流程节点的 assignee 规则解析为具体处理人集合。
 * Resolves a node's assignee rule into concrete assignees.
 */
final class AssigneeResolver
{
    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {}

    /**
     * @return array<int, array{type: string, id: string}>
     */
    public function resolve(array $rule, WorkflowInstance $instance): array
    {
        $by = (string) ($rule['by'] ?? '');

        return match ($by) {
            'applicant', 'currentUser' => $this->applicant($instance),
            'user' => $this->byUser($rule),
            'field' => $this->byField($rule, $instance),
            'role' => $this->byRole($rule),
            'department_manager_of' => $this->byDepartmentManager($rule, $instance),
            default => [],
        };
    }

    private function applicant(WorkflowInstance $instance): array
    {
        $id = $instance->getStartedBy();

        return $id ? [['type' => 'employee', 'id' => (string) $id]] : [];
    }

    private function byUser(array $rule): array
    {
        $id = (string) ($rule['id'] ?? '');

        return $id !== '' ? [['type' => 'employee', 'id' => $id]] : [];
    }

    private function byField(array $rule, WorkflowInstance $instance): array
    {
        $field = (string) ($rule['field'] ?? '');
        $value = $instance->getData()[$field] ?? null;

        return $value ? [['type' => 'employee', 'id' => (string) $value]] : [];
    }

    /**
     * @return array<int, array{type: string, id: string}>
     */
    private function byRole(array $rule): array
    {
        $role = (string) ($rule['role'] ?? '');
        if ($role === '') {
            return [];
        }

        try {
            $rows = $this->em->createQuery(
                'SELECT e.id FROM '.Employee::class.' e WHERE e.roles LIKE :pattern'
            )->setParameter('pattern', '%"'.$role.'"%')->getScalarResult();
        } catch (\Throwable) {
            return [];
        }

        return array_map(static fn ($r) => ['type' => 'employee', 'id' => (string) $r['id']], $rows);
    }

    private function byDepartmentManager(array $rule, WorkflowInstance $instance): array
    {
        $field = (string) ($rule['field'] ?? '');
        $employeeId = $instance->getData()[$field] ?? null;
        if (!$employeeId) {
            return [];
        }

        $employee = $this->em->getRepository(Employee::class)->find((string) $employeeId);
        $department = $employee?->getDepartment();
        $manager = $department?->getManager();
        if (!$manager) {
            return [];
        }

        return [['type' => 'employee', 'id' => (string) $manager->getId()]];
    }
}
