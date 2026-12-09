<?php

namespace App\Service\App;

/**
 * 记录数据范围 / record data scope.
 *
 * 依据应用成员的数据范围（self / department / department_and_below / all）生成查询条件
 * 与单条记录的可见性判断。生成模型的归属列由发布流程追加：
 * `owner_employee_id` / `owner_department_id`。
 * Builds query criteria and single-record visibility from the member's data scope.
 * Owner columns are appended by the model publisher.
 */
final class RecordScope
{
    public const SCOPE_SELF = 'self';
    public const SCOPE_DEPARTMENT = 'department';
    public const SCOPE_DEPARTMENT_AND_BELOW = 'department_and_below';
    public const SCOPE_ALL = 'all';

    /**
     * @param array{restricted: bool, scope: string, employeeId: ?string, departmentId: ?string, departmentIds: string[]} $resolved
     * @return array<string, mixed>
     */
    public function criteria(array $resolved): array
    {
        if (empty($resolved['restricted'])) {
            return [];
        }

        $none = ['owner_employee_id' => '__none__'];

        return match ($resolved['scope'] ?? self::SCOPE_SELF) {
            self::SCOPE_ALL => [],
            self::SCOPE_DEPARTMENT => null !== ($resolved['departmentId'] ?? null)
                ? ['owner_department_id' => $resolved['departmentId']]
                : $none,
            self::SCOPE_DEPARTMENT_AND_BELOW => !empty($resolved['departmentIds'])
                ? ['owner_department_id' => $resolved['departmentIds']]
                : $none,
            default => null !== ($resolved['employeeId'] ?? null)
                ? ['owner_employee_id' => $resolved['employeeId']]
                : $none,
        };
    }

    /**
     * @param array{restricted: bool, scope: string, employeeId: ?string, departmentId: ?string, departmentIds: string[]} $resolved
     */
    public function allows(object $record, array $resolved): bool
    {
        if (empty($resolved['restricted'])) {
            return true;
        }

        $ownerEmployee = method_exists($record, 'getOwnerEmployeeId') ? (string) $record->getOwnerEmployeeId() : '';
        $ownerDepartment = method_exists($record, 'getOwnerDepartmentId') ? (string) $record->getOwnerDepartmentId() : '';

        return match ($resolved['scope'] ?? self::SCOPE_SELF) {
            self::SCOPE_ALL => true,
            self::SCOPE_DEPARTMENT => '' !== $ownerDepartment && $ownerDepartment === ($resolved['departmentId'] ?? null),
            self::SCOPE_DEPARTMENT_AND_BELOW => '' !== $ownerDepartment && \in_array($ownerDepartment, $resolved['departmentIds'] ?? [], true),
            default => '' !== $ownerEmployee && $ownerEmployee === ($resolved['employeeId'] ?? null),
        };
    }
}
