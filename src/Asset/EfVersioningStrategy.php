<?php

namespace App\Asset;

use Symfony\Component\Asset\VersionStrategy\VersionStrategyInterface;

/**
 * 资源版本策略 / Asset versioning strategy.
 *
 * dev/test：按文件 mtime 生成版本号，任何 JS/CSS 改动都会立即换 URL，避免
 *   浏览器在 Caddy 的 `immutable` 长缓存下继续使用旧文件。
 * prod：使用发布版本号（APP_VERSION）。
 *
 * dev/test: derive the version from the file mtime so any JS/CSS edit changes
 *   the URL immediately, instead of being masked by Caddy's immutable cache.
 * prod: use the release version (APP_VERSION).
 */
class EfVersioningStrategy implements VersionStrategyInterface
{
    private string $version;
    private bool $perFile;

    public function __construct(string $env, string $appVersion, private readonly string $projectDir = '')
    {
        $this->perFile = in_array($env, ['dev', 'test'], true);
        $this->version = $this->perFile ? sha1(random_bytes(10)) : $appVersion;
    }

    public function getVersion(string $path): string
    {
        if (!$this->perFile) {
            return $this->version;
        }

        $clean = ltrim((string) parse_url($path, PHP_URL_PATH), '/');
        if ('' !== $clean && '' !== $this->projectDir) {
            $file = $this->projectDir . '/public/' . $clean;
            if (is_file($file)) {
                return (string) filemtime($file);
            }
        }

        // 找不到文件时退回进程级随机值（例如 bundle 资源）/ fall back to the process version.
        return $this->version;
    }

    public function applyVersion(string $path): string
    {
        return sprintf('%s?v=%s', $path, $this->getVersion($path));
    }
}
