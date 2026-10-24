<?php

namespace App\Service\Organization\Option;

/**
 * 选项全局配置 / Option global configuration.
 *
 * 多租户开关与缓存世代，存于 var/data/option_config.json。
 * Multi-tenant switch and cache epoch stored in var/data/option_config.json.
 */
class OptionConfig
{
    private string $file;
    private ?array $cache = null;

    public function __construct(string $projectDir)
    {
        $this->file = rtrim($projectDir, '/').'/var/data/option_config.json';
    }

    public function isMultiTenant(): bool
    {
        return (bool) ($this->all()['multiTenantIsolation'] ?? false);
    }

    public function setMultiTenant(bool $value): void
    {
        $this->put('multiTenantIsolation', $value);
    }

    /** 缓存世代：任何变更自增，使旧缓存键失效 / cache epoch bumped on any change. */
    public function epoch(): int
    {
        return (int) ($this->all()['cacheEpoch'] ?? 0);
    }

    public function bumpEpoch(): void
    {
        $this->put('cacheEpoch', $this->epoch() + 1);
    }

    public function defaultLocale(): string
    {
        return (string) ($this->all()['defaultLocale'] ?? 'zh_CN');
    }

    /** @return array<string,mixed> */
    public function all(): array
    {
        if (null !== $this->cache) {
            return $this->cache;
        }
        if (!is_file($this->file)) {
            return $this->cache = [];
        }
        $data = json_decode((string) file_get_contents($this->file), true);

        return $this->cache = (is_array($data) ? $data : []);
    }

    private function put(string $key, mixed $value): void
    {
        $data = $this->all();
        $data[$key] = $value;
        $dir = dirname($this->file);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        file_put_contents($this->file, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $this->cache = $data;
    }
}
