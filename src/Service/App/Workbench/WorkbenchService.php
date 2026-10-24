<?php

namespace App\Service\App\Workbench;

use App\Entity\Organization\Employee;
use App\Entity\Platform\Workbench;
use App\Entity\Platform\WorkbenchElement;
use App\Service\Workflow\WorkflowEngine;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 工作台服务 / Workbench service.
 *
 * 按 员工 > 部门 > 角色 > 全局 > 默认 的优先级解析用户工作台，并渲染元素数据。
 * Resolves the current user's workbench (employee > department > role > global > default)
 * and renders element data.
 */
final class WorkbenchService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly WorkflowEngine $engine,
    ) {}

    public function resolveForCurrentUser(?Employee $user): ?array
    {
        $workbench = $this->findWorkbench($user);
        if ($workbench === null) {
            return null;
        }

        $elements = $this->em->getRepository(WorkbenchElement::class)
            ->findBy(['workbench' => $workbench], ['sortOrder' => 'ASC']);

        return [
            'id' => (string) $workbench->getId(),
            'name' => $workbench->getName(),
            'elements' => array_map(fn (WorkbenchElement $e) => $this->renderElement($e, $user), $elements),
        ];
    }

    private function findWorkbench(?Employee $user): ?Workbench
    {
        $repo = $this->em->getRepository(Workbench::class);

        if ($user !== null) {
            $byEmployee = $repo->findOneBy(['scopeType' => 'employee', 'scopeValue' => (string) $user->getId()]);
            if ($byEmployee !== null) {
                return $byEmployee;
            }

            $department = $user->getDepartment();
            if ($department !== null) {
                $byDepartment = $repo->findOneBy(['scopeType' => 'department', 'scopeValue' => (string) $department->getId()]);
                if ($byDepartment !== null) {
                    return $byDepartment;
                }
            }

            foreach ($user->getRoles() as $role) {
                $byRole = $repo->findOneBy(['scopeType' => 'role', 'scopeValue' => $role]);
                if ($byRole !== null) {
                    return $byRole;
                }
            }
        }

        return $repo->findOneBy(['scopeType' => 'global'])
            ?? $repo->findOneBy(['isDefault' => true]);
    }

    private function renderElement(WorkbenchElement $element, ?Employee $user): array
    {
        $data = [
            'kind' => $element->getKind(),
            'title' => $element->getTitle(),
            'config' => $element->getConfig(),
            'colSpan' => $element->getColSpan(),
        ];

        if ($element->getKind() === 'todo' && $user !== null) {
            $tasks = $this->engine->tasksFor((string) $user->getId());
            $data['count'] = \count($tasks);
            $data['items'] = array_map(static fn ($t) => [
                'id' => (string) $t->getId(),
                'workflow' => $t->getInstance()?->getWorkflow()?->getName(),
                'node' => $t->getNodeKey(),
            ], $tasks);
        }

        if ($element->getKind() === 'datagrid') {
            $gridId = $element->getConfig()['gridId'] ?? null;
            if ($gridId) {
                $data['dataUrl'] = '/api/admin/app/list/'.$gridId.'/data';
            }
        }

        return $data;
    }
}
