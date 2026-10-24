<?php

namespace App\Service\Organization;

use App\Entity\Organization\Department;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 部门显示路径配置 / Department display-path configuration.
 *
 * 决定部门在选择器中显示「完整路径」还是「部门名称」：
 * 单个部门可通过 showFullPath 覆盖，null 时继承全局配置（存于 var/data/org_config.json）。
 * Decides whether a department is shown as its full path or just its name in
 * selectors. A department may override via `showFullPath`; null inherits the
 * global setting stored in var/data/org_config.json.
 */
class DepartmentDisplayService
{
    private string $configFile;

    public function __construct(
        string $projectDir,
        private EntityManagerInterface $em
    ) {
        $this->configFile = rtrim($projectDir, '/').'/var/data/org_config.json';
    }

    public function isGlobalFullPath(): bool
    {
        $config = $this->read();
        return array_key_exists('departmentFullPath', $config) ? (bool) $config['departmentFullPath'] : true;
    }

    public function setGlobalFullPath(bool $value): void
    {
        $config = $this->read();
        $config['departmentFullPath'] = $value;
        $this->write($config);
    }

    public function shouldShowFullPath(Department $department): bool
    {
        $override = $department->getShowFullPath();

        return null !== $override ? $override : $this->isGlobalFullPath();
    }

    /**
     * 部门完整路径：集团/公司用简称，部门用名称。 / Full path: alias for group/company, name for department.
     */
    public function fullPath(Department $department): string
    {
        $repo = $this->em->getRepository(Department::class);
        $name = '';
        foreach ($repo->getPath($department) as $node) {
            // 集团唯一，不拼入路径 / the corporation is unique, exclude it from the path
            if ('corperations' === $node->getType()) {
                continue;
            }
            if ('company' === $node->getType()) {
                $name .= $node->getAlias().'/';
            } elseif ('department' === $node->getType()) {
                $name .= $node->getName().'/';
            }
        }

        return rtrim($name, '/');
    }

    /**
     * 按配置返回用于展示的名称 / Display label honoring the configuration.
     */
    public function displayName(Department $department): string
    {
        if ($this->shouldShowFullPath($department)) {
            return $this->fullPath($department);
        }

        return (string) ($department->getName() ?: $department->getAlias());
    }

    private function read(): array
    {
        if (!is_file($this->configFile)) {
            return [];
        }
        $data = json_decode((string) file_get_contents($this->configFile), true);

        return is_array($data) ? $data : [];
    }

    private function write(array $config): void
    {
        $dir = dirname($this->configFile);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        file_put_contents(
            $this->configFile,
            json_encode($config, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        );
    }
}
