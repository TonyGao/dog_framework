<?php

namespace App\Controller\Api\Admin\Organization;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Organization\Company;
use App\Entity\Organization\Corporation;
use App\Entity\Organization\Department;
use App\Entity\Organization\Employee;
use App\Entity\Organization\Position;
use App\Entity\Organization\PositionLevel;
use App\Service\Organization\OrgScopeFilter;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 组织范围查询 / Organization scope lookup.
 *
 * 供「通用选择器」按类型（集团/公司/部门/人员）检索候选项。
 * Provides candidates for the generic scope selector grouped by subject type.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/org/scope')]
class OrgScopeApiController extends BaseController
{
    #[Route('/corporations', name: 'api_org_scope_corporations', methods: ['GET'])]
    public function corporations(EntityManagerInterface $em): ApiResponse
    {
        $items = array_map(static fn (Corporation $c) => [
            'id' => (string) $c->getId(),
            'label' => $c->getName() ?: ('#'.$c->getId()),
        ], $em->getRepository(Corporation::class)->findAll());

        return ApiResponse::success(json_encode($items));
    }

    #[Route('/companies', name: 'api_org_scope_companies', methods: ['GET'])]
    public function companies(Request $request, EntityManagerInterface $em, OrgScopeFilter $scopeFilter): ApiResponse
    {
        $key = trim((string) $request->query->get('key', ''));
        /** @var Company[] $all */
        $all = $em->getRepository(Company::class)->findBy([], ['name' => 'ASC']);

        // 可选范围限制 / apply the optional scope restriction
        $scope = $scopeFilter->resolve(trim((string) $request->query->get('scope', '')));
        if (!empty($scope['companyIds'])) {
            $allowed = array_flip($scope['companyIds']);
            $all = array_values(array_filter($all, static fn (Company $c) => isset($allowed[(string) $c->getId()])));
        } elseif ($scopeFilter->resolvesToNothing($scope)) {
            $all = [];
        }

        // 命中集合：无关键字时全部；有关键字时仅命中节点 + 其所有祖先（保证树路径可呈现）。
        // Hit set: all when no keyword; otherwise matched nodes plus their ancestors (so the tree path renders).
        $selected = [];
        if ($key === '') {
            foreach ($all as $c) {
                $selected[(string) $c->getId()] = false;
            }
        } else {
            foreach ($all as $c) {
                $name = (string) $c->getName();
                $alias = (string) $c->getAlias();
                if (mb_stripos($name, $key) === false && mb_stripos($alias, $key) === false) {
                    continue;
                }
                $selected[(string) $c->getId()] = true;
                for ($p = $c->getParent(); $p !== null; $p = $p->getParent()) {
                    $pid = (string) $p->getId();
                    if (!array_key_exists($pid, $selected)) {
                        $selected[$pid] = false;
                    }
                }
            }
        }

        $items = [];
        foreach ($all as $c) {
            $id = (string) $c->getId();
            if (!array_key_exists($id, $selected)) {
                continue;
            }
            $items[] = [
                'id' => $id,
                'label' => $c->getName() ?: (string) ($c->getAlias() ?? ''),
                'parentId' => $c->getParent() ? (string) $c->getParent()->getId() : null,
                'matched' => $selected[$id],
            ];
        }

        return ApiResponse::success(json_encode($items));
    }

    #[Route('/departments', name: 'api_org_scope_departments', methods: ['GET'])]
    public function departments(Request $request, EntityManagerInterface $em, \App\Service\Organization\DepartmentDisplayService $display, OrgScopeFilter $scopeFilter): ApiResponse
    {
        $key = trim((string) $request->query->get('key', ''));
        $repo = $em->getRepository(Department::class);
        /** @var Department[] $all */
        $all = $repo->findBy([], ['lft' => 'ASC']);

        // 可选范围限制 / optional scope restriction (by company set or department subtree)
        $scope = $scopeFilter->resolve(trim((string) $request->query->get('scope', '')));
        $companyAllowed = !empty($scope['companyIds']) ? array_flip($scope['companyIds']) : null;
        $deptAllowed = !empty($scope['departmentIds']) ? array_flip($scope['departmentIds']) : null;
        if ($companyAllowed !== null || $deptAllowed !== null) {
            $all = array_values(array_filter($all, static function (Department $d) use ($companyAllowed, $deptAllowed) {
                $cid = $d->getCompany() ? (string) $d->getCompany()->getId() : '';
                if ($companyAllowed !== null && isset($companyAllowed[$cid])) {
                    return true;
                }

                return $deptAllowed !== null && isset($deptAllowed[(string) $d->getId()]);
            }));
        } elseif ($scopeFilter->resolvesToNothing($scope)) {
            $all = [];
        }

        // 命中集合：无关键字时全部（含公司/集团作为层级上下文）；有关键字时匹配任意层级节点
        // （部门或公司/集团），并带出其祖先与后代，便于按公司名称搜索定位。
        // Hit set: all nodes when no keyword; otherwise match any node (department or company/group)
        // by name/alias, including its ancestors and descendants so companies can be searched too.
        $selected = [];
        if ($key === '') {
            foreach ($all as $d) {
                $selected[(string) $d->getId()] = false;
            }
        } else {
            $byId = [];
            $children = [];
            foreach ($all as $d) {
                $id = (string) $d->getId();
                $byId[$id] = $d;
                $pid = $d->getParent() ? (string) $d->getParent()->getId() : '';
                $children[$pid][] = $id;
            }

            $matched = [];
            foreach ($all as $d) {
                $name = (string) $d->getName();
                $alias = (string) $d->getAlias();
                if (mb_stripos($name, $key) !== false || mb_stripos($alias, $key) !== false) {
                    $matched[(string) $d->getId()] = true;
                }
            }

            foreach (array_keys($matched) as $mid) {
                $selected[$mid] = true;
                // 祖先 / ancestors
                for ($p = $byId[$mid]->getParent(); $p !== null; $p = $p->getParent()) {
                    $pid = (string) $p->getId();
                    if (!array_key_exists($pid, $selected)) {
                        $selected[$pid] = false;
                    }
                }
                // 后代 / descendants
                $stack = $children[$mid] ?? [];
                while (!empty($stack)) {
                    $cid = array_pop($stack);
                    if (!array_key_exists($cid, $selected)) {
                        $selected[$cid] = false;
                    }
                    if (!empty($children[$cid])) {
                        foreach ($children[$cid] as $gc) {
                            $stack[] = $gc;
                        }
                    }
                }
            }
        }

        $items = [];
        foreach ($all as $d) {
            $id = (string) $d->getId();
            if (!array_key_exists($id, $selected)) {
                continue;
            }
            // 部门用名称、公司/集团用简称（与部门选择器一致），便于按公司名称搜索定位并高亮。
            // Name for departments, alias for company/group (matching the department selector).
            $label = 'department' === $d->getType()
                ? ($d->getName() ?: (string) ($d->getAlias() ?? ''))
                : ((string) ($d->getAlias() ?? '') ?: $d->getName());
            $items[] = [
                'id' => $id,
                'label' => $label,
                'path' => $display->displayName($d),
                'parentId' => $d->getParent() ? (string) $d->getParent()->getId() : null,
                'matched' => $selected[$id],
                // 仅部门类型可选，公司/集团仅作为层级上下文展示。
                'selectable' => $d->getType() === 'department',
            ];
        }

        return ApiResponse::success(json_encode($items));
    }

    #[Route('/users', name: 'api_org_scope_users', methods: ['GET'])]
    public function users(Request $request, EntityManagerInterface $em, OrgScopeFilter $scopeFilter): ApiResponse
    {
        $key = trim((string) $request->query->get('key', ''));
        $qb = $em->getRepository(Employee::class)->createQueryBuilder('e')
            ->where('e.employmentStatus = :status')->setParameter('status', 'active')
            ->andWhere('(e.isSystem = false OR e.isSystem IS NULL)')
            ->orderBy('e.name', 'ASC')->setMaxResults(50);

        // 可选范围限制（公司集合 / 部门子树）/ optional scope restriction
        $scope = $scopeFilter->resolve(trim((string) $request->query->get('scope', '')));
        if (!empty($scope['companyIds'])) {
            $qb->andWhere('e.company IN (:scopeCompanies)')->setParameter('scopeCompanies', $scope['companyIds']);
        }
        if (!empty($scope['departmentIds'])) {
            $qb->andWhere('e.department IN (:scopeDepartments)')->setParameter('scopeDepartments', $scope['departmentIds']);
        }
        if ($scopeFilter->resolvesToNothing($scope)) {
            $qb->andWhere('1 = 0');
        }

        if ($key !== '') {
            $qb->andWhere('e.name LIKE :k OR e.employeeNo LIKE :k OR e.englishName LIKE :k')
                ->setParameter('k', '%'.$key.'%');
        }
        $items = array_map(static fn (Employee $e) => [
            'id' => (string) $e->getId(),
            'label' => $e->getName().($e->getEmployeeNo() ? '（'.$e->getEmployeeNo().'）' : ''),
        ], $qb->getQuery()->getResult());

        return ApiResponse::success(json_encode($items));
    }

    #[Route('/positions', name: 'api_org_scope_positions', methods: ['GET'])]
    public function positions(EntityManagerInterface $em): ApiResponse
    {
        $items = array_map(static fn (Position $p) => [
            'id' => (string) $p->getId(),
            'label' => (string) ($p->getName() ?: $p->getId()),
        ], $em->getRepository(Position::class)->findBy([], ['name' => 'ASC']));

        return ApiResponse::success(json_encode($items));
    }

    #[Route('/position-levels', name: 'api_org_scope_position_levels', methods: ['GET'])]
    public function positionLevels(EntityManagerInterface $em): ApiResponse
    {
        $items = array_map(static fn (PositionLevel $l) => [
            'id' => (string) $l->getId(),
            'label' => (string) ($l->getName() ?: $l->getId()),
        ], $em->getRepository(PositionLevel::class)->findBy([], ['name' => 'ASC']));

        return ApiResponse::success(json_encode($items));
    }
}
