<?php

namespace App\Command;

use App\Security\PhpRuntimeSecurity;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * PHP 运行时安全检查 / PHP runtime security check.
 *
 * 本项目由 FrankenPHP 提供 Web 服务，因此除了当前 CLI 的 PHP，还要检查项目根目录里
 * `frankenphp` 二进制内置的 PHP：Web 端才是真正暴露的攻击面。
 * This project serves HTTP through FrankenPHP, so the PHP embedded in the project's
 * `frankenphp` binary matters as much as the CLI one.
 */
#[AsCommand(
    name: 'ef:php-security-check',
    description: '检查 PHP 运行时是否已修复 CVE-2026-109618 / CVE-2026-109619（2026-10-21 的两个 RCE）',
)]
class EfPhpSecurityCheckCommand extends Command
{
    protected function configure(): void
    {
        $this
            ->addOption('strict', null, InputOption::VALUE_NONE, '任一运行时（含 CLI）未修复即返回失败 / fail when any runtime is vulnerable')
            ->addOption('json', null, InputOption::VALUE_NONE, '以 JSON 输出 / machine readable');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $web = $this->detectFrankenPhp();
        $fpm = $this->detectPhpFpm();

        $webVulnerable = $web !== null && PhpRuntimeSecurity::isVulnerable($web['php']);
        $cliVulnerable = PhpRuntimeSecurity::isVulnerable(PHP_VERSION);
        $fpmVulnerable = $fpm !== null && PhpRuntimeSecurity::isVulnerable($fpm['php']);
        $strict = (bool) $input->getOption('strict');

        if ($input->getOption('json')) {
            $output->writeln(json_encode([
                'advisory' => PhpRuntimeSecurity::ADVISORY,
                'cves' => PhpRuntimeSecurity::CVES,
                'web' => $web ? ['frankenphp' => $web['frankenphp'], 'php' => $web['php'], 'vulnerable' => $webVulnerable] : null,
                'cli' => ['php' => PHP_VERSION, 'sapi' => PHP_SAPI, 'vulnerable' => $cliVulnerable],
                'fpm' => $fpm ? ['php' => $fpm['php'], 'running' => $fpm['running'], 'vulnerable' => $fpmVulnerable] : null,
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

            return $this->exitCode($web !== null, $webVulnerable, $cliVulnerable, $strict);
        }

        $rows = [];
        if ($web !== null) {
            $rows[] = ['Web（FrankenPHP ' . $web['frankenphp'] . '）', $web['php'], $this->statusText($web['php'])];
        }
        $rows[] = ['CLI（当前 PHP）', PHP_VERSION, $this->statusText(PHP_VERSION)];
        if ($fpm !== null) {
            $rows[] = [
                'FPM（php-fpm' . ($fpm['running'] ? '，运行中' : '，未运行') . '）',
                $fpm['php'],
                $this->statusText($fpm['php']) . ' · 仅提示',
            ];
        }

        $io->title('PHP 运行时安全检查 / PHP runtime security check');
        $io->writeln('  公告: ' . PhpRuntimeSecurity::CVES . '（未认证远程代码执行 / unauthenticated RCE）');
        $io->writeln('  修复版本: ' . implode(' / ', array_values(PhpRuntimeSecurity::FIXED)) . ' · ' . PhpRuntimeSecurity::ADVISORY);
        $io->newLine();
        $io->table(['运行环境', 'PHP 版本', '状态'], $rows);

        if ($web === null) {
            $io->warning('未找到项目根目录的可执行文件 ./frankenphp，无法确认 Web 运行时的 PHP 版本。');
        }
        if ($webVulnerable) {
            $io->error([
                'Web 运行时的 PHP 未修复，等于把未认证 RCE 暴露在网络上。',
                '请把 ./frankenphp 换成内置 PHP >= ' . PhpRuntimeSecurity::floorFor($web['php']) . ' 的 FrankenPHP（v1.13.2 起为 PHP 8.5.12）。',
            ]);
            $this->writeMitigations($io);
        }
        if ($cliVulnerable) {
            $io->note([
                'CLI 的 PHP 未修复（' . PHP_VERSION . '，建议 >= ' . PhpRuntimeSecurity::floorFor(PHP_VERSION) . '）：不影响 Web 请求，',
                '但 bin/console、composer、测试与常驻 worker 都跑在它上面，请尽快升级发行版自带的 PHP。',
            ]);
        }
        if ($fpmVulnerable) {
            $io->note([
                '本机 PATH 上的 php-fpm 仍是 ' . $fpm['php'] . '（建议 >= ' . PhpRuntimeSecurity::floorFor($fpm['php']) . '）。'
                . ($fpm['running'] ? '它当前在运行，' : '它当前未运行，')
                . '本项目 Web 由 FrankenPHP 提供；若不使用 FPM，可停掉服务，否则请升级并重启。',
            ]);
        }

        return $this->exitCode($web !== null, $webVulnerable, $cliVulnerable, $strict);
    }

    /** 退出码：Web 未修复即失败；--strict 时 CLI 未修复也算失败 / exit status */
    private function exitCode(bool $hasWeb, bool $webVulnerable, bool $cliVulnerable, bool $strict): int
    {
        if ($hasWeb) {
            return $webVulnerable || ($strict && $cliVulnerable) ? Command::FAILURE : Command::SUCCESS;
        }

        return $cliVulnerable ? Command::FAILURE : Command::SUCCESS;
    }

    /** 读取项目根目录 frankenphp 二进制报告的版本 / versions reported by the local binary */
    private function detectFrankenPhp(): ?array
    {
        $bin = dirname(__DIR__, 2) . '/frankenphp';
        if (!is_file($bin) || !is_executable($bin) || !function_exists('exec')) {
            return null;
        }
        $out = [];
        $code = 0;
        @exec(escapeshellarg($bin) . ' version 2>&1', $out, $code);
        $text = implode("\n", $out);
        if ($code !== 0
            || !preg_match('/FrankenPHP\s+v?([0-9][^\s]*)/i', $text, $fp)
            || !preg_match('/PHP\s+([0-9]+\.[0-9]+\.[0-9]+)/i', $text, $php)) {
            return null;
        }

        return ['frankenphp' => $fp[1], 'php' => $php[1]];
    }

    /**
     * 读取 PATH 上 php-fpm 的版本，并判断是否有 master 进程在跑。
     * 注意：这里检测的是二进制；升级后已在运行的 master 需重启才会换版本。
     * Reads the php-fpm binary on PATH and whether a master process is running.
     * The binary version is what a restart would run; a live master keeps the old one.
     */
    private function detectPhpFpm(): ?array
    {
        if (!function_exists('exec')) {
            return null;
        }
        $out = [];
        $code = 0;
        @exec('php-fpm -v 2>&1', $out, $code);
        $text = implode("\n", $out);
        if ($code !== 0 || !preg_match('/PHP\s+([0-9]+\.[0-9]+\.[0-9]+)/i', $text, $m)) {
            return null;
        }

        $running = false;
        $status = 0;
        $probe = [];
        @exec('pgrep -f "php-fpm: master" 2>/dev/null', $probe, $status);
        $running = $status === 0 && $probe !== [];

        return ['php' => $m[1], 'running' => $running];
    }

    private function statusText(string $version): string
    {
        $floor = PhpRuntimeSecurity::floorFor($version);
        if (!PhpRuntimeSecurity::isVulnerable($version)) {
            return $floor === null ? '已修复' : '已修复 (>= ' . $floor . ')';
        }

        return $floor === null ? '受影响（分支已 EOL）' : '需升级到 ' . $floor . ' 及以上';
    }

    private function writeMitigations(SymfonyStyle $io): void
    {
        $io->writeln('  无法立即升级时的临时缓解（不能替代升级）:');
        $io->writeln('   · OOM 路径：php_admin_value memory_limit=-1，并用容器/cgroup 限制内存；不要用 RLIMIT_AS/DATA');
        $io->writeln('   · 残留状态路径：php_ini session.upload_progress.enabled=0，并重启所有 worker');
    }
}
