<?php

namespace App\Service\Organization;

/**
 * 组织模块全局配置 / Organization module settings.
 *
 * 存于 var/data/org_config.json（与部门显示路径配置共用同一文件）。
 * Stored in var/data/org_config.json (shared with the department display-path setting).
 */
class OrgConfigService
{
    private string $file;

    public function __construct(string $projectDir)
    {
        $this->file = rtrim($projectDir, '/').'/var/data/org_config.json';
    }

    /** 岗位是否允许重名（默认允许，兼容历史数据）/ whether positions may share a name (default: allow) */
    public function allowDuplicatePositionName(): bool
    {
        return (bool) $this->get('positionAllowDuplicateName', true);
    }

    public function setAllowDuplicatePositionName(bool $allow): void
    {
        $this->set('positionAllowDuplicateName', $allow);
    }

    public function get(string $key, mixed $default = null): mixed
    {
        $config = $this->read();

        return array_key_exists($key, $config) ? $config[$key] : $default;
    }

    public function set(string $key, mixed $value): void
    {
        $config = $this->read();
        $config[$key] = $value;
        $this->write($config);
    }

    private function read(): array
    {
        if (!is_file($this->file)) {
            return [];
        }
        $data = json_decode((string) file_get_contents($this->file), true);

        return is_array($data) ? $data : [];
    }

    private function write(array $config): void
    {
        $dir = dirname($this->file);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        file_put_contents(
            $this->file,
            json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        );
    }
}
