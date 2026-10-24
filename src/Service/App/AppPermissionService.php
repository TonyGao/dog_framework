<?php

namespace App\Service\App;

use App\Entity\Organization\Employee;
use App\Entity\Platform\App;
use App\Entity\Platform\AppMember;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 应用权限服务 / Application permission service.
 *
 * 基于 AppMember（主体：员工/部门/岗位/角色）判定角色与数据范围。
 * Determines app role and data scope from AppMember subjects.
 */
final class AppPermissionService
{
    private const ROLE_RANK = [
        AppMember::ROLE_VIEWER => 1,
        AppMember::ROLE_EDITOR => 2,
        AppMember::ROLE_OWNER => 3,
    ];

    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {}

    /**
     * 当前用户在该应用的角色（取最高）。null=非成员。
     */
    public function roleFor(?Employee $user, App $app): ?string
    {
        if ($user === null) {
            return null;
        }

        $best = null;
        foreach ($this->membersOf($app) as $member) {
            if ($this->matches($member, $user)) {
                if ($best === null || self::ROLE_RANK[$member->getRole()] > self::ROLE_RANK[$best]) {
                    $best = $member->getRole();
                }
            }
        }

        return $best;
    }

    public function can(?Employee $user, App $app, string $action): bool
    {
        $role = $this->roleFor($user, $app);

        // 系统管理员兜底 / system admin fallback
        if ($role === null) {
            return $user !== null
                && \in_array('ROLE_ADMIN', $user->getRoles(), true)
                && $action !== 'unauthorized';
        }

        return match ($action) {
            'view' => true,
            'create', 'edit' => \in_array($role, [AppMember::ROLE_OWNER, AppMember::ROLE_EDITOR], true),
            'delete', 'audit', 'publish', 'manage' => $role === AppMember::ROLE_OWNER,
            default => false,
        };
    }

    public function dataScope(?Employee $user, App $app): string
    {
        $bestScope = null;
        $bestRank = 0;
        foreach ($this->membersOf($app) as $member) {
            if ($user !== null && $this->matches($member, $user)) {
                $rank = self::ROLE_RANK[$member->getRole()];
                if ($rank >= $bestRank) {
                    $bestRank = $rank;
                    $bestScope = $member->getDataScope();
                }
            }
        }

        return $bestScope ?? AppMember::SCOPE_SELF;
    }

    /**
     * 生成数据范围过滤提示（供列表/查询消费）/ Build a data-scope filter hint for queries.
     *
     * @return array{scope: string, employeeId: ?string, departmentId: ?string}
     */
    public function dataScopeFilter(?Employee $user, App $app): array
    {
        return [
            'scope' => $this->dataScope($user, $app),
            'employeeId' => $user ? (string) $user->getId() : null,
            'departmentId' => $user?->getDepartment() ? (string) $user->getDepartment()->getId() : null,
        ];
    }

    /**
     * @return AppMember[]
     */
    private function membersOf(App $app): array
    {
        return $this->em->getRepository(AppMember::class)->findBy(['app' => $app]);
    }

    private function matches(AppMember $member, Employee $user): bool
    {
        $id = (string) $user->getId();

        return match ($member->getSubjectType()) {
            AppMember::SUBJECT_EMPLOYEE => $member->getSubjectId() === $id,
            AppMember::SUBJECT_DEPARTMENT => $user->getDepartment() !== null
                && $member->getSubjectId() === (string) $user->getDepartment()->getId(),
            AppMember::SUBJECT_POSITION => $user->getPosition() !== null
                && $member->getSubjectId() === (string) $user->getPosition()->getId(),
            'company' => $user->getCompany() !== null
                && $member->getSubjectId() === (string) $user->getCompany()->getId(),
            // 单集团模式：集团范围视为适用全组织 / single-corporation mode: corporation scope covers all
            'corporation' => true,
            AppMember::SUBJECT_ROLE => \in_array($member->getSubjectId(), $user->getRoles(), true),
            default => false,
        };
    }
}
