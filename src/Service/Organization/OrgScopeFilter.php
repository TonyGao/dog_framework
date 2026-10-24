<?php

namespace App\Service\Organization;

use App\Entity\Organization\Company;
use App\Entity\Organization\Department;
use App\Entity\Organization\Employee;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;

/**
 * 组织「可选范围」解析 / Resolve an organization scope restriction.
 *
 * 用于限定组织类控件（公司/部门/人员）的可选范围，scope 取值：
 *   ''                不限（默认）
 *   myCompany         当前登录用户所属公司（及其下级公司）
 *   myDepartment      当前登录用户所属部门（及其下级部门）
 *   company:<id>      指定公司（及其下级公司）
 *   department:<id>   指定部门（及其下级部门）
 *
 * 返回 id 集合而非树区间，便于直接套用到任意查询（d.company IN / e.department IN）。
 * Returns id sets (not tree intervals) so any query can apply them directly.
 */
class OrgScopeFilter
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly Security $security,
    ) {}

    /**
     * @return array{companyIds: string[], departmentIds: string[], active: bool}
     *   active=true 表示「请求了范围限制」；若两组 id 均为空，应视为**不可选**（严格模式），
     *   而不是放开为不限。 / active means a restriction was requested; an empty result must
     *   restrict to nothing (strict) rather than fall back to "no restriction".
     */
    public function resolve(string $scope): array
    {
        $out = ['companyIds' => [], 'departmentIds' => [], 'active' => false];
        $scope = trim($scope);
        if ($scope === '') {
            return $out;
        }
        $out['active'] = true;

        $parts = explode(':', $scope, 2);
        $mode = $parts[0];
        $id = $parts[1] ?? '';

        if ($mode === 'myCompany' || $mode === 'myDepartment') {
            $user = $this->security->getUser();
            if (!$user instanceof Employee) {
                return $out;
            }
            if ($mode === 'myCompany') {
                $company = $user->getCompany();
                if ($company) {
                    $out['companyIds'] = $this->companyWithDescendants($company);
                }
            } else {
                $department = $user->getDepartment();
                if ($department) {
                    $out['departmentIds'] = $this->departmentWithDescendants($department);
                }
            }

            return $out;
        }

        if ($mode === 'company' && $id !== '') {
            $company = $this->em->getRepository(Company::class)->find($id);
            if ($company) {
                $out['companyIds'] = $this->companyWithDescendants($company);
            }

            return $out;
        }

        if ($mode === 'department' && $id !== '') {
            $department = $this->em->getRepository(Department::class)->find($id);
            if ($department) {
                $out['departmentIds'] = $this->departmentWithDescendants($department);
            }
        }

        return $out;
    }

    /** 请求了范围却解析为空 → 应视为不可选 / a requested scope that resolves to nothing */
    public function resolvesToNothing(array $scope): bool
    {
        return !empty($scope['active']) && empty($scope['companyIds']) && empty($scope['departmentIds']);
    }

    /** 指定公司及其所有下级公司 id / the company and all descendant company ids */
    private function companyWithDescendants(Company $company): array
    {
        $repo = $this->em->getRepository(Company::class);
        $ids = [(string) $company->getId()];
        $stack = [$company];
        while (!empty($stack)) {
            $current = array_pop($stack);
            foreach ($repo->findBy(['parent' => $current]) as $child) {
                $ids[] = (string) $child->getId();
                $stack[] = $child;
            }
        }

        return array_values(array_unique($ids));
    }

    /** 指定部门及其所有下级部门 id / the department and all descendant department ids */
    private function departmentWithDescendants(Department $department): array
    {
        $repo = $this->em->getRepository(Department::class);
        $ids = [(string) $department->getId()];
        $stack = [$department];
        while (!empty($stack)) {
            $current = array_pop($stack);
            foreach ($repo->findBy(['parent' => $current]) as $child) {
                $ids[] = (string) $child->getId();
                $stack[] = $child;
            }
        }

        return array_values(array_unique($ids));
    }
}
