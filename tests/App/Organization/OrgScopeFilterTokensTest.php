<?php

namespace App\Tests\App\Organization;

use App\Service\Organization\OrgScopeFilter;
use PHPUnit\Framework\TestCase;

/**
 * 可选范围串解析（多选 / 混合）/ Scope string token parsing (multi-select / mixed).
 */
class OrgScopeFilterTokensTest extends TestCase
{
    public function testEmptyScopeHasNoTokens(): void
    {
        self::assertSame([], OrgScopeFilter::parseTokens(''));
        self::assertSame([], OrgScopeFilter::parseTokens('   '));
        self::assertSame([], OrgScopeFilter::parseTokens(',,|  ,'));
    }

    public function testSingleToken(): void
    {
        self::assertSame([['company', 'abc']], OrgScopeFilter::parseTokens('company:abc'));
        self::assertSame([['myCompany', '']], OrgScopeFilter::parseTokens(' myCompany '));
    }

    public function testMixedTokensSeparatedByCommaOrPipe(): void
    {
        self::assertSame(
            [['company', 'c1'], ['department', 'd1'], ['user', 'u1']],
            OrgScopeFilter::parseTokens('company:c1, department:d1|user:u1')
        );
    }

    public function testIdMayContainColon(): void
    {
        self::assertSame([['department', 'a:b']], OrgScopeFilter::parseTokens('department:a:b'));
    }

    public function testEmployeeAliasIsKeptAsWritten(): void
    {
        // employee 与 user 在 resolve() 中等价，解析层保留原样 / alias is normalized in resolve()
        self::assertSame([['employee', 'u1']], OrgScopeFilter::parseTokens('employee:u1'));
    }
}
