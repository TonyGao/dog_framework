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
    // 请求内缓存：部门树页面会逐节点取路径，避免每个节点都走父链查询。
    // Per-request caches: the department tree asks for a path per node; avoid N+1 queries.
    private ?array $deptMap = null;
    private array $pathCache = [];
    private ?bool $globalFullPath = null;

    public function __construct(
        private EntityManagerInterface $em,
        private OrgConfigService $config
    ) {}

    public function isGlobalFullPath(): bool
    {
        if ($this->globalFullPath === null) {
            $this->globalFullPath = (bool) $this->config->get('departmentFullPath', true);
        }

        return $this->globalFullPath;
    }

    public function setGlobalFullPath(bool $value): void
    {
        $this->globalFullPath = $value;
        $this->config->set('departmentFullPath', $value);
    }

    public function shouldShowFullPath(Department $department): bool
    {
        $override = $department->getShowFullPath();

        return null !== $override ? $override : $this->isGlobalFullPath();
    }

    /**
     * 部门完整路径：集团/公司用简称，部门用名称。 / Full path: alias for group/company, name for department.
     *
     * 从已加载的部门映射里沿 parent 走，避免 Gedmo `getPath()` 每层都查库。
     * Walk the eagerly loaded department map instead of Gedmo getPath() (which queries per level).
     */
    public function fullPath(Department $department): string
    {
        $deptId = (string) $department->getId();
        if (isset($this->pathCache[$deptId])) {
            return $this->pathCache[$deptId];
        }

        $this->buildDeptMap();
        $segments = [];
        $node = $department;
        $guard = 0;
        while ($node && $guard++ < 100) {
            $type = (string) $node->getType();
            // 集团唯一，不拼入路径 / the corporation is unique, exclude it from the path
            if ('corperations' === $type) {
                break;
            }
            if ('company' === $type) {
                $segments[] = (string) ($node->getAlias() ?: $node->getName());
            } elseif ('department' === $type) {
                $segments[] = (string) $node->getName();
            }

            $parent = $node->getParent();
            if (!$parent) {
                break;
            }
            $parentId = (string) $parent->getId();
            $node = $this->deptMap[$parentId] ?? $parent;
        }

        $path = implode('/', array_reverse($segments));

        return $this->pathCache[$deptId] = $path;
    }

    /** 一次加载全部部门，父链在内存里走 / load all departments once for in-memory parent walks */
    private function buildDeptMap(): void
    {
        if ($this->deptMap !== null) {
            return;
        }
        $this->deptMap = [];
        foreach ($this->em->getRepository(Department::class)->findAll() as $department) {
            $this->deptMap[(string) $department->getId()] = $department;
        }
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
}
