<?php

namespace App\Tests\App\App;

use App\Service\App\RecordScope;
use PHPUnit\Framework\TestCase;

class ScopedRecordFixture
{
    public function __construct(private ?string $employeeId, private ?string $departmentId)
    {
    }

    public function getOwnerEmployeeId(): ?string
    {
        return $this->employeeId;
    }

    public function getOwnerDepartmentId(): ?string
    {
        return $this->departmentId;
    }
}

/**
 * 行级数据范围 / record data scope.
 */
class RecordScopeTest extends TestCase
{
    private RecordScope $scope;

    protected function setUp(): void
    {
        $this->scope = new RecordScope();
    }

    /**
     * @return array{restricted: bool, scope: string, employeeId: ?string, departmentId: ?string, departmentIds: string[]}
     */
    private function resolved(string $scope, ?string $employeeId = 'emp-1', ?string $departmentId = 'dept-1', array $departmentIds = []): array
    {
        return [
            'restricted' => true,
            'scope' => $scope,
            'employeeId' => $employeeId,
            'departmentId' => $departmentId,
            'departmentIds' => $departmentIds,
        ];
    }

    public function testUnrestrictedHasNoCriteria(): void
    {
        $resolved = $this->resolved(RecordScope::SCOPE_ALL);
        $resolved['restricted'] = false;

        $this->assertSame([], $this->scope->criteria($resolved));
    }

    public function testSelfScopeFiltersByEmployee(): void
    {
        $this->assertSame(
            ['owner_employee_id' => 'emp-1'],
            $this->scope->criteria($this->resolved(RecordScope::SCOPE_SELF))
        );
    }

    public function testDepartmentScopes(): void
    {
        $this->assertSame(
            ['owner_department_id' => 'dept-1'],
            $this->scope->criteria($this->resolved(RecordScope::SCOPE_DEPARTMENT))
        );
        $this->assertSame(
            ['owner_department_id' => ['dept-1', 'dept-2']],
            $this->scope->criteria($this->resolved(RecordScope::SCOPE_DEPARTMENT_AND_BELOW, 'emp-1', 'dept-1', ['dept-1', 'dept-2']))
        );
    }

    public function testMissingIdentityYieldsImpossibleCriteria(): void
    {
        $this->assertSame(
            ['owner_employee_id' => '__none__'],
            $this->scope->criteria($this->resolved(RecordScope::SCOPE_SELF, null))
        );
    }

    public function testAllowsByScope(): void
    {
        $mine = new ScopedRecordFixture('emp-1', 'dept-1');
        $others = new ScopedRecordFixture('emp-2', 'dept-2');

        $this->assertTrue($this->scope->allows($mine, $this->resolved(RecordScope::SCOPE_SELF)));
        $this->assertFalse($this->scope->allows($others, $this->resolved(RecordScope::SCOPE_SELF)));

        $this->assertTrue($this->scope->allows($mine, $this->resolved(RecordScope::SCOPE_DEPARTMENT)));
        $this->assertFalse($this->scope->allows($others, $this->resolved(RecordScope::SCOPE_DEPARTMENT)));

        $this->assertTrue($this->scope->allows($mine, $this->resolved(RecordScope::SCOPE_DEPARTMENT_AND_BELOW, 'emp-1', 'dept-1', ['dept-1', 'dept-2'])));
        $this->assertTrue($this->scope->allows($others, $this->resolved(RecordScope::SCOPE_DEPARTMENT_AND_BELOW, 'emp-1', 'dept-1', ['dept-1', 'dept-2'])));
    }

    public function testAllScopeAllowsEverything(): void
    {
        $others = new ScopedRecordFixture(null, null);
        $this->assertTrue($this->scope->allows($others, $this->resolved(RecordScope::SCOPE_ALL)));
    }
}
