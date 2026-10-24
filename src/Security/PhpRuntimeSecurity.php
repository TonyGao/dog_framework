<?php

namespace App\Security;

/**
 * PHP 运行时安全基线 / PHP runtime security baseline.
 *
 * 2026-10-21 的 PHP 安全版本同时修复两个未认证 RCE：
 *  - CVE-2026-109618：OOM 处理中断后请求内存未完整初始化，cleanup 把无效数据当有效数据；
 *  - CVE-2026-109619：请求所属内部状态在内存释放后被同一 worker 的后续请求复用。
 *
 * 修复版本：8.2.35 / 8.3.36 / 8.4.27 / 8.5.12；≤ 8.1 已 EOL，只有源码 backport。
 * Fixed by 8.2.35 / 8.3.36 / 8.4.27 / 8.5.12; branches ≤ 8.1 are EOL.
 */
final class PhpRuntimeSecurity
{
    /** 各分支的最低修复版本 / minimum fixed version per branch */
    public const FIXED = [
        '8.2' => '8.2.35',
        '8.3' => '8.3.36',
        '8.4' => '8.4.27',
        '8.5' => '8.5.12',
    ];

    public const ADVISORY = 'https://www.php.net/archive/2026.php#2026-10-21-5';

    public const CVES = 'CVE-2026-109618 / CVE-2026-109619';

    /** 版本所属分支（8.5.12 → 8.5）/ the branch a version belongs to (8.5.12 → 8.5) */
    public static function branchOf(string $version): string
    {
        $parts = explode('.', $version);

        return ($parts[0] ?? '') . '.' . ($parts[1] ?? '');
    }

    /** 该分支的最低修复版本；未知分支（含 8.6+）返回 null / null for an unknown (newer) branch */
    public static function floorFor(string $version): ?string
    {
        return self::FIXED[self::branchOf($version)] ?? null;
    }

    /** 是否仍受这两个漏洞影响 / whether the runtime is still affected */
    public static function isVulnerable(string $version): bool
    {
        $floor = self::floorFor($version);
        if ($floor === null) {
            // 8.1 及更早已停止维护；8.6+ 等新分支默认认为已修复
            // ≤ 8.1 is EOL; an unknown newer branch is assumed fixed.
            return version_compare($version, '8.2.35', '<');
        }

        return version_compare($version, $floor, '<');
    }
}
