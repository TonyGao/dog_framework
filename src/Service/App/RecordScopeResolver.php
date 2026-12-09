<?php

namespace App\Service\App;

use App\Entity\Organization\Employee;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\View;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;

/**
 * 解析视图的数据范围 / resolve the record data scope for a view.
 *
 * 管理员与未挂应用/旧模型（没有归属列）不限；其余按 AppMember 的 dataScope 过滤。
 * Admins, standalone views and legacy models without owner columns are unrestricted;
 * everything else follows the member's dataScope.
 */
class RecordScopeResolver
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AppPermissionService $permissionService,
        private readonly Security $security,
    ) {}

    /**
     * @return array{restricted: bool, scope: string, employeeId: ?string, departmentId: ?string, departmentIds: string[]}
     */
    public function resolve(View $view, ?Employee $user): array
    {
        $unrestricted = [
            'restricted' => false,
            'scope' => RecordScope::SCOPE_ALL,
            'employeeId' => $user ? (string) $user->getId() : null,
            'departmentId' => $user?->getDepartment() ? (string) $user->getDepartment()->getId() : null,
            'departmentIds' => [],
        ];

        if ($this->security->isGranted('ROLE_ADMIN')) {
            return $unrestricted;
        }

        $resource = $this->em->getRepository(AppResource::class)->findOneBy([
            'assetType' => AppResource::TYPE_VIEW,
            'assetId' => (string) $view->getId(),
        ]);
        if (null === $resource) {
            return $unrestricted;
        }

        // 旧模型没有归属列：不做行级过滤 / legacy models have no owner columns
        $fqn = (string) $view->getFormEntity()?->getFqn();
        if ('' === $fqn || !class_exists($fqn)) {
            return $unrestricted;
        }
        try {
            $meta = $this->em->getClassMetadata($fqn);
            if (!$meta->hasField('owner_employee_id') && !$meta->hasField('owner_department_id')) {
                return $unrestricted;
            }
        } catch (\Throwable) {
            return $unrestricted;
        }

        $scope = $user ? $this->permissionService->dataScope($user, $resource->getApp()) : RecordScope::SCOPE_SELF;
        $departmentId = $user?->getDepartment() ? (string) $user->getDepartment()->getId() : null;
        $departmentIds = RecordScope::SCOPE_DEPARTMENT_AND_BELOW === $scope && null !== $departmentId
            ? $this->departmentSubtreeIds($departmentId)
            : [];

        return [
            'restricted' => true,
            'scope' => $scope,
            'employeeId' => $user ? (string) $user->getId() : null,
            'departmentId' => $departmentId,
            'departmentIds' => $departmentIds,
        ];
    }

    /**
     * 部门子树（嵌套集）/ department subtree ids from the nested set.
     *
     * @return string[]
     */
    private function departmentSubtreeIds(string $departmentId): array
    {
        try {
            return array_map('strval', $this->em->getConnection()->fetchFirstColumn(
                'SELECT d.id FROM org_department d, org_department r WHERE r.id = ? AND d.lft >= r.lft AND d.rgt <= r.rgt',
                [$departmentId]
            ));
        } catch (\Throwable) {
            return [];
        }
    }
}
