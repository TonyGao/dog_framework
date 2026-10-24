<?php

namespace App\Service\Workflow;

/**
 * 流程 DSL 校验 / Workflow spec validator.
 *
 * 支持 v2（泛微范式：节点内分支 routes + 出口 exits）。无 version 视为 v1（线性简版）。
 * Supports v2 (routes + exits); missing version is treated as v1.
 *
 * @throws \InvalidArgumentException 校验失败（message 为翻译 key，可带 `:detail`）
 */
final class WorkflowSpecValidator
{
    public const TYPES = ['start', 'approval', 'submit', 'handle', 'cc', 'router', 'condition', 'parallel', 'join', 'archive', 'end', 'auto'];
    public const ASSIGN_BY = ['applicant', 'currentUser', 'user', 'role', 'position', 'positionLevel', 'department_manager_of', 'field', 'orgScope', 'contact'];
    private const SIGN_MODES = ['any', 'all', 'seq', 'votes', 'percent'];

    public function validate(array $spec): void
    {
        $nodes = $spec['nodes'] ?? null;
        if (!\is_array($nodes) || \count($nodes) < 2) {
            throw new \InvalidArgumentException('app.workflow.error.nodes_required');
        }

        $version = (int) ($spec['version'] ?? 1);
        $keys = [];
        $hasStart = false;
        $hasEnd = false;
        foreach ($nodes as $node) {
            if (!\is_array($node)) {
                throw new \InvalidArgumentException('app.workflow.error.node_invalid');
            }
            $key = (string) ($node['key'] ?? '');
            $type = (string) ($node['type'] ?? '');
            if ($key === '') {
                throw new \InvalidArgumentException('app.workflow.error.node_key_required');
            }
            if (isset($keys[$key])) {
                throw new \InvalidArgumentException('app.workflow.error.node_duplicate:'.$key);
            }
            $keys[$key] = $type;
            if (!\in_array($type, self::TYPES, true)) {
                throw new \InvalidArgumentException('app.workflow.error.node_type_unknown:'.$type);
            }
            if ($type === 'start') {
                $hasStart = true;
            }
            if ($type === 'archive' || $type === 'end') {
                $hasEnd = true;
            }
        }

        if (!$hasStart || !$hasEnd) {
            throw new \InvalidArgumentException('app.workflow.error.start_end_required');
        }

        foreach ($nodes as $node) {
            $key = (string) $node['key'];
            $type = (string) $node['type'];

            if ($version >= 2) {
                $this->validateExits($node, $key, $keys, $type);
                $this->validateRoutes($node, $key);
            } else {
                $this->validateLegacy($node, $key, $keys);
            }

            if (\in_array($type, ['approval', 'submit', 'handle'], true)) {
                $hasAssignee = !empty($node['assignee']) || !empty($node['routes']) || !empty($node['fallback']);
                if (!$hasAssignee) {
                    throw new \InvalidArgumentException('app.workflow.error.assignee_required:'.$key);
                }
            }
            if (!empty($node['assignee'])) {
                $this->validateAssignee($node['assignee'], $key);
            }
        }
    }

    private function validateExits(array $node, string $key, array $keys, string $type): void
    {
        $exits = $node['exits'] ?? null;
        if (empty($exits)) {
            return;
        }
        if (!\is_array($exits)) {
            throw new \InvalidArgumentException('app.workflow.error.exits_invalid:'.$key);
        }

        $enforceDefaultLast = $type !== 'parallel';
        $sawUnconditional = false;
        foreach ($exits as $exit) {
            if (!\is_array($exit)) {
                throw new \InvalidArgumentException('app.workflow.error.exits_invalid:'.$key);
            }
            if ($sawUnconditional && $enforceDefaultLast) {
                // 无条件（默认）出口必须位于最后 / the default exit must be last
                throw new \InvalidArgumentException('app.workflow.error.exit_after_default:'.$key);
            }
            $target = (string) ($exit['target'] ?? '');
            if ($target === '' || !isset($keys[$target])) {
                throw new \InvalidArgumentException('app.workflow.error.exit_target_unknown:'.($target !== '' ? $target : $key));
            }
            if (empty($exit['condition'])) {
                $sawUnconditional = true;
            }
        }
    }

    private function validateRoutes(array $node, string $key): void
    {
        $routes = $node['routes'] ?? null;
        if (empty($routes)) {
            return;
        }
        if (!\is_array($routes)) {
            throw new \InvalidArgumentException('app.workflow.error.routes_invalid:'.$key);
        }
        foreach ($routes as $route) {
            if (!\is_array($route)) {
                throw new \InvalidArgumentException('app.workflow.error.routes_invalid:'.$key);
            }
            if (!empty($route['assignee'])) {
                $this->validateAssignee($route['assignee'], $key);
            }
            $this->validateSign($route['sign'] ?? null, $key);
        }
        $this->validateSign($node['fallback']['sign'] ?? null, $key);
        if (!empty($node['fallback']['assignee'])) {
            $this->validateAssignee($node['fallback']['assignee'], $key);
        }
    }

    private function validateLegacy(array $node, string $key, array $keys): void
    {
        if (($node['type'] ?? '') === 'condition' && (string) ($node['expr'] ?? '') === '') {
            throw new \InvalidArgumentException('app.workflow.error.condition_expr_required:'.$key);
        }
        foreach (['then', 'else'] as $branch) {
            $target = $node[$branch] ?? null;
            if ($target !== null && !isset($keys[(string) $target])) {
                throw new \InvalidArgumentException('app.workflow.error.branch_unknown:'.$target);
            }
        }
    }

    private function validateAssignee(?array $assignee, string $nodeKey): void
    {
        if ($assignee === null || empty($assignee['by'])) {
            throw new \InvalidArgumentException('app.workflow.error.assignee_required:'.$nodeKey);
        }
        $by = (string) $assignee['by'];
        if (!\in_array($by, self::ASSIGN_BY, true)) {
            throw new \InvalidArgumentException('app.workflow.error.assignee_by_unknown:'.$by);
        }
        if ($by === 'user' && empty($assignee['id'])) {
            throw new \InvalidArgumentException('app.workflow.error.assignee_param_required:'.$nodeKey);
        }
        if (\in_array($by, ['field', 'department_manager_of'], true) && empty($assignee['field'])) {
            throw new \InvalidArgumentException('app.workflow.error.assignee_param_required:'.$nodeKey);
        }
        if ($by === 'role' && empty($assignee['role'])) {
            throw new \InvalidArgumentException('app.workflow.error.assignee_param_required:'.$nodeKey);
        }
    }

    private function validateSign(?array $sign, string $nodeKey): void
    {
        if ($sign === null || empty($sign['mode'])) {
            return;
        }
        $mode = (string) $sign['mode'];
        if (!\in_array($mode, self::SIGN_MODES, true)) {
            throw new \InvalidArgumentException('app.workflow.error.sign_mode_unknown:'.$mode);
        }
        if ($mode === 'votes' && empty($sign['votes'])) {
            throw new \InvalidArgumentException('app.workflow.error.sign_votes_required:'.$nodeKey);
        }
        if ($mode === 'percent' && empty($sign['percent'])) {
            throw new \InvalidArgumentException('app.workflow.error.sign_percent_required:'.$nodeKey);
        }
    }
}
