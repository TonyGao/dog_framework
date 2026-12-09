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
 *   user:<id>         指定人员（employee 亦可）
 *
 * 多个条件用逗号分隔（多选、可混合），各集合之间是**并集**：
 *   "company:<c1>,department:<d1>,user:<u1>" → 该公司下 ∪ 该部门下 ∪ 指定人员
 * Several tokens may be combined (comma separated); the sets are unioned.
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
        $out = ['companyIds' => [], 'departmentIds' => [], 'userIds' => [], 'active' => false];
        $scope = trim($scope);
        if ($scope === '') {
            return $out;
        }
        $out['active'] = true;

        $companyIds = [];
        $departmentIds = [];
        $userIds = [];

        foreach (self::parseTokens($scope) as [$mode, $id]) {

            if ($mode === 'myCompany' || $mode === 'myDepartment') {
                $user = $this->security->getUser();
                if (!$user instanceof Employee) {
                    continue;
                }
                if ($mode === 'myCompany') {
                    $company = $user->getCompany();
                    if ($company) {
                        $companyIds = array_merge($companyIds, $this->companyWithDescendants($company));
                    }
                } else {
                    $department = $user->getDepartment();
                    if ($department) {
                        $departmentIds = array_merge($departmentIds, $this->departmentWithDescendants($department));
                    }
                }
                continue;
            }

            if ($id === '') {
                continue;
            }

            if ($mode === 'company') {
                $company = $this->em->getRepository(Company::class)->find($id);
                if ($company) {
                    $companyIds = array_merge($companyIds, $this->companyWithDescendants($company));
                }
            } elseif ($mode === 'department') {
                $department = $this->em->getRepository(Department::class)->find($id);
                if ($department) {
                    $departmentIds = array_merge($departmentIds, $this->departmentWithDescendants($department));
                }
            } elseif ($mode === 'user' || $mode === 'employee') {
                $userIds[] = (string) $id;
            }
        }

        $out['companyIds'] = array_values(array_unique($companyIds));
        $out['departmentIds'] = array_values(array_unique($departmentIds));
        $out['userIds'] = array_values(array_unique($userIds));

        return $out;
    }

    /**
     * 把范围串拆成 token 列表 / Split a scope string into [mode, id] tokens.
     *
     * 支持逗号或竖线分隔（多选/混合），id 里允许出现冒号。
     * Comma or pipe separated (multi/mixed); an id may contain colons.
     *
     * @return array<int, array{0: string, 1: string}>
     */
    public static function parseTokens(string $scope): array
    {
        $out = [];
        foreach (preg_split('/\s*[,|]\s*/', trim($scope)) ?: [] as $token) {
            $token = trim((string) $token);
            if ($token === '') {
                continue;
            }
            $parts = explode(':', $token, 2);
            $out[] = [$parts[0], $parts[1] ?? ''];
        }

        return $out;
    }

    /**
     * 范围对应的（可选）部门 id 集合 / department ids covered by a resolved scope.
     *
     * 公司范围 → 这些公司下的部门；部门范围 → 已展开的子树；人员范围不参与。
     * Company scope expands to the departments owned by those companies; department scope is
     * already expanded with descendants; explicit users do not add departments.
     *
     * @param array{companyIds: string[], departmentIds: string[], userIds: string[], active: bool} $scope
     * @return string[]
     */
    public function departmentIds(array $scope): array
    {
        $ids = $scope['departmentIds'];
        if (!empty($scope['companyIds'])) {
            $rows = $this->em->getRepository(Department::class)->createQueryBuilder('d')
                ->select('d.id')
                ->where('d.company IN (:companies)')
                ->setParameter('companies', $scope['companyIds'])
                ->getQuery()
                ->getArrayResult();
            foreach ($rows as $row) {
                $id = (string) ($row['id'] ?? reset($row));
                if ($id !== '') {
                    $ids[] = $id;
                }
            }
        }

        return array_values(array_unique($ids));
    }

    /** 请求了范围却解析为空 → 应视为不可选 / a requested scope that resolves to nothing */
    public function resolvesToNothing(array $scope): bool
    {
        return !empty($scope['active'])
            && empty($scope['companyIds'])
            && empty($scope['departmentIds'])
            && empty($scope['userIds']);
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
