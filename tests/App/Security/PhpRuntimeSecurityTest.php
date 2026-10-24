<?php

namespace App\Tests\App\Security;

use App\Security\PhpRuntimeSecurity;
use PHPUnit\Framework\TestCase;

/**
 * PHP 运行时安全基线（CVE-2026-109618 / CVE-2026-109619）/ PHP runtime security baseline.
 */
class PhpRuntimeSecurityTest extends TestCase
{
    public static function affectedVersions(): array
    {
        return [
            '8.2 before fix' => ['8.2.34'],
            '8.3 before fix' => ['8.3.35'],
            '8.4 before fix' => ['8.4.26'],
            '8.5 before fix' => ['8.5.11'],
            '8.1 EOL' => ['8.1.31'],
            '7.4 EOL' => ['7.4.33'],
        ];
    }

    public static function fixedVersions(): array
    {
        return [
            '8.2 fixed' => ['8.2.35'],
            '8.3 fixed' => ['8.3.36'],
            '8.4 fixed' => ['8.4.27'],
            '8.5 fixed' => ['8.5.12'],
            '8.5 newer' => ['8.5.13'],
            '8.6 unknown branch' => ['8.6.0'],
        ];
    }

    /**
     * @dataProvider affectedVersions
     */
    public function testAffectedVersionsAreVulnerable(string $version): void
    {
        $this->assertTrue(PhpRuntimeSecurity::isVulnerable($version), $version . ' 应判定为受影响 / should be vulnerable');
    }

    /**
     * @dataProvider fixedVersions
     */
    public function testFixedVersionsAreSafe(string $version): void
    {
        $this->assertFalse(PhpRuntimeSecurity::isVulnerable($version), $version . ' 应判定为已修复 / should be fixed');
    }

    public function testFloorFollowsTheBranch(): void
    {
        $this->assertSame('8.5.12', PhpRuntimeSecurity::floorFor('8.5.8'));
        $this->assertSame('8.4.27', PhpRuntimeSecurity::floorFor('8.4.0'));
        $this->assertNull(PhpRuntimeSecurity::floorFor('8.6.0'));
    }
}
