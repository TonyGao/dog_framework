<?php

namespace App\Service\Platform;

use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 菜单树排序 / Menu tree ordering.
 *
 * 根据拖拽后的菜单树重算嵌套集 lft/rgt/lvl/parent，菜单管理保存顺序后调用。
 * Recomputes nested-set lft/rgt/lvl/parent from the dragged tree.
 */
class MenuOrderService
{
    private const MAX_DEPTH = 64;

    public function __construct(private readonly EntityManagerInterface $em)
    {
    }

    /**
     * 按树结构重算所有菜单的嵌套集位置并写库 / recompute and persist nested-set positions.
     *
     * @param array<int, mixed> $tree 根菜单的直接子节点树 / direct children of the root, nested {id, children}
     *
     * @throws \InvalidArgumentException 树结构与已有菜单不一致 / tree does not match existing menus
     */
    public function reorder(array $tree): void
    {
        $conn = $this->em->getConnection();
        $rows = $conn->fetchAllAssociative('SELECT id, lvl FROM admin_menu');

        $rootId = null;
        $knownIds = [];
        foreach ($rows as $row) {
            $id = (string) $row['id'];
            $knownIds[] = $id;
            if ((int) $row['lvl'] === 0) {
                $rootId = $id;
            }
        }

        if (null === $rootId) {
            throw new \RuntimeException('Root menu not found.');
        }

        $layout = $this->computeLayout($rootId, $knownIds, $tree);

        $conn->transactional(static function (Connection $conn) use ($layout, $rootId): void {
            $sql = 'UPDATE admin_menu SET parent_id = :parent, lvl = :lvl, lft = :lft, rgt = :rgt, tree_root = :root WHERE id = :id';
            foreach ($layout['rows'] as $id => $meta) {
                $conn->executeStatement($sql, [
                    'parent' => $meta['parent'],
                    'lvl' => $meta['lvl'],
                    'lft' => $meta['lft'],
                    'rgt' => $meta['rgt'],
                    'root' => $rootId,
                    'id' => $id,
                ]);
            }
        });
    }

    /**
     * 纯计算：校验树并生成每个菜单的新位置 / validate the tree and compute new positions.
     *
     * @param string[] $knownIds all menu ids including the root
     * @param array<int, mixed> $tree nested nodes: ['id' => string, 'children' => [...]]
     *
     * @return array{root: string, rows: array<string, array{parent: ?string, lvl: int, lft: int, rgt: int}>}
     *
     * @throws \InvalidArgumentException
     */
    public function computeLayout(string $rootId, array $knownIds, array $tree): array
    {
        $known = array_fill_keys(array_map('strval', $knownIds), true);
        if (!isset($known[$rootId])) {
            throw new \InvalidArgumentException('Root menu is not in the known menus.');
        }

        $seen = [];
        $childrenMap = [];
        $walkNodes = function (array $nodes, string $parentId, int $level) use (&$walkNodes, &$seen, &$childrenMap, $known, $rootId): void {
            if ($level > self::MAX_DEPTH) {
                throw new \InvalidArgumentException('Menu tree is too deep.');
            }
            foreach ($nodes as $node) {
                if (!\is_array($node)) {
                    throw new \InvalidArgumentException('Invalid menu node.');
                }
                $id = isset($node['id']) && \is_scalar($node['id']) ? trim((string) $node['id']) : '';
                if ('' === $id || !isset($known[$id])) {
                    throw new \InvalidArgumentException('Unknown menu id in tree.');
                }
                if ($id === $rootId || isset($seen[$id])) {
                    throw new \InvalidArgumentException('Duplicate or root menu id in tree.');
                }
                $seen[$id] = true;
                $childrenMap[$parentId][] = $id;

                $children = $node['children'] ?? [];
                if (!\is_array($children)) {
                    throw new \InvalidArgumentException('Invalid menu children.');
                }
                $walkNodes($children, $id, $level + 1);
            }
        };
        $walkNodes($tree, $rootId, 1);

        if (\count($seen) !== \count($known) - 1) {
            throw new \InvalidArgumentException('Menu tree is incomplete.');
        }

        $counter = 1;
        $rows = [];
        $rows[$rootId] = ['parent' => null, 'lvl' => 0, 'lft' => $counter++, 'rgt' => 0];

        $assign = function (string $id, int $level) use (&$assign, &$counter, &$rows, $childrenMap): void {
            foreach ($childrenMap[$id] ?? [] as $child) {
                $rows[$child] = ['parent' => $id, 'lvl' => $level, 'lft' => $counter++, 'rgt' => 0];
                $assign($child, $level + 1);
                $rows[$child]['rgt'] = $counter++;
            }
        };
        $assign($rootId, 1);
        $rows[$rootId]['rgt'] = $counter;

        return ['root' => $rootId, 'rows' => $rows];
    }
}
