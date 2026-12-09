<?php

namespace App\Service\Organization\Option;

use App\Entity\Platform\OptionItem;
use App\Entity\Platform\OptionFolder;
use App\Entity\Platform\OptionSet;
use App\Entity\Platform\OptionSetVersion;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 选项集维护服务 / Option set maintenance service.
 *
 * 负责选项集与选项项的增删改查、级联维护、导入导出，以及发布/版本/diff。
 * CRUD for option sets/items, cascade maintenance, import/export, publish/version/diff.
 */
class OptionSetService
{
    public function __construct(
        private EntityManagerInterface $em,
        private OptionValueConverter $converter,
        private OptionConfig $config
    ) {
    }

    /** 提交并推进缓存世代 / flush and bump the option cache epoch. */
    private function flush(): void
    {
        $this->em->flush();
        $this->config->bumpEpoch();
    }

    /* -------------------- 选项集 / sets -------------------- */

    public function listSets(?string $namespace = null, ?string $q = null): array
    {
        $qb = $this->em->getRepository(OptionSet::class)->createQueryBuilder('s')
            ->andWhere('s.deletedAt IS NULL')
            ->orderBy('s.orderNum', 'ASC');
        if ($namespace) {
            $qb->andWhere('s.namespace = :ns')->setParameter('ns', $namespace);
        }
        if ($q) {
            $qb->andWhere('s.name LIKE :q OR s.code LIKE :q')->setParameter('q', '%'.$q.'%');
        }

        $out = [];
        foreach ($qb->getQuery()->getResult() as $set) {
            $out[] = $this->setToArray($set, true);
        }

        return $out;
    }

    public function getSet(string $id): ?OptionSet
    {
        return $this->em->getRepository(OptionSet::class)->find($id);
    }

    public function getSetByCode(string $code): ?OptionSet
    {
        return $this->em->getRepository(OptionSet::class)->findOneBy(['code' => $code]);
    }

    public function createSet(array $data): OptionSet
    {
        $code = trim((string) ($data['code'] ?? ''));
        if ($code === '') {
            throw new \InvalidArgumentException('option.err.code_required');
        }
        if ($this->getSetByCode($code)) {
            throw new \InvalidArgumentException('option.err.code_exists');
        }
        $valueType = (string) ($data['valueType'] ?? '');
        if (!OptionValueType::isValid($valueType)) {
            $valueType = 'string';
        }
        $set = new OptionSet();
        $set->setCode($code)
            ->setName((string) ($data['name'] ?? $code))
            ->setNamespace((string) ($data['namespace'] ?? 'sys'))
            ->setScope((string) ($data['scope'] ?? 'system'))
            ->setCascade((bool) ($data['cascade'] ?? false))
            ->setValueType($valueType)
            ->setValueConfig($data['valueConfig'] ?? null)
            ->setDescription($data['description'] ?? null)
            ->setIsSystem((bool) ($data['isSystem'] ?? false));
        if (array_key_exists('folderId', $data)) {
            $set->setFolder($this->resolveFolder($data['folderId'], $set->getNamespace()));
        }
        $this->em->persist($set);
        $this->flush();

        return $set;
    }

    public function updateSet(string $id, array $data): OptionSet
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        if (array_key_exists('name', $data)) {
            $set->setName((string) $data['name']);
        }
        if (array_key_exists('namespace', $data)) {
            $set->setNamespace((string) $data['namespace']);
            $folder = $set->getFolder();
            if ($folder && $folder->getNamespace() !== $set->getNamespace()) {
                $set->setFolder(null);
            }
        }
        if (array_key_exists('folderId', $data)) {
            $set->setFolder($this->resolveFolder($data['folderId'], $set->getNamespace()));
        }
        if (!$set->isSystem()) {
            if (array_key_exists('scope', $data)) {
                $set->setScope((string) $data['scope']);
            }
            if (!empty($data['valueType']) && OptionValueType::isValid((string) $data['valueType'])) {
                $set->setValueType((string) $data['valueType']);
            }
        }
        if (array_key_exists('cascade', $data)) {
            $set->setCascade((bool) $data['cascade']);
        }
        if (array_key_exists('valueConfig', $data)) {
            $set->setValueConfig($data['valueConfig']);
        }
        if (array_key_exists('description', $data)) {
            $set->setDescription($data['description']);
        }
        if (array_key_exists('state', $data)) {
            $set->setState((bool) $data['state']);
        }
        $this->flush();

        return $set;
    }

    public function deleteSet(string $id): void
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        if ($set->isSystem()) {
            throw new \InvalidArgumentException('option.err.system_locked');
        }
        $this->em->getRepository(OptionSetVersion::class)->createQueryBuilder('v')
            ->delete()->where('v.set = :s')->setParameter('s', $set)->getQuery()->execute();
        $this->em->remove($set);
        $this->flush();
    }

    /* -------------------- 选项项 / items -------------------- */

    public function getItemsTree(OptionSet $set): array
    {
        $byParent = [];
        foreach ($set->getItems() as $item) {
            $pid = $item->getParent() ? (string) $item->getParent()->getId() : '';
            $byParent[$pid][] = $item;
        }
        $build = function (string $pid) use (&$build, $byParent): array {
            $out = [];
            foreach ($byParent[$pid] ?? [] as $item) {
                $out[] = $this->itemToArray($item, $build((string) $item->getId()));
            }

            return $out;
        };

        return $build('');
    }

    public function saveItems(string $setId, array $items): void
    {
        $set = $this->getSet($setId) ?? throw new \InvalidArgumentException('option.err.not_found');
        foreach ($set->getItems()->toArray() as $old) {
            $set->getItems()->removeElement($old);
            $this->em->remove($old);
        }
        $this->flush();
        $this->persistItems($set, $items, null, 0, '');
        $set->setDraftRev($set->getDraftRev() + 1);
        $this->flush();
    }

    private function persistItems(OptionSet $set, array $items, ?OptionItem $parent, int $level, string $parentPath): void
    {
        $sort = 0;
        foreach ($items as $row) {
            ++$sort;
            $value = $this->toCanonical($set, (string) ($row['value'] ?? ''));
            $item = new OptionItem();
            $item->setSet($set)
                ->setParent($parent)
                ->setValue($value)
                ->setValueType($set->getValueType())
                ->setLabel((string) ($row['label'] ?? $value))
                ->setLabels($row['labels'] ?? null)
                ->setColor($row['color'] ?? null)
                ->setIcon($row['icon'] ?? null)
                ->setLevel($level)
                ->setSortOrder((int) ($row['sortOrder'] ?? $sort))
                ->setPath('' === $parentPath ? $value : $parentPath.'/'.$value)
                ->setState((bool) ($row['state'] ?? true));
            $this->em->persist($item);
            // 同步到集合并保持发布快照正确 / keep the in-memory collection in sync for publish snapshots
            $set->addItem($item);
            if (!empty($row['children'])) {
                $this->persistItems($set, $row['children'], $item, $level + 1, (string) $item->getPath());
            }
        }
    }

    public function toCanonical(OptionSet $set, string $raw): string
    {
        try {
            return $this->converter->toCanonical($raw, $set->getValueType(), $set->getValueConfig() ?? []);
        } catch (\Throwable) {
            return trim($raw);
        }
    }

    /**
     * 类型变更预检 / Dry-run for a value type change.
     */
    public function checkType(string $id, string $valueType, array $valueConfig = []): array
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $from = $set->getValueType();
        $report = [
            'from' => $from,
            'to' => $valueType,
            'compatibility' => $this->converter->compatibility($from, $valueType),
            'convertible' => 0,
            'normalized' => 0,
            'lossy' => 0,
            'failed' => [],
        ];
        foreach ($set->getItems() as $item) {
            $r = $this->converter->convert($item->getValue(), $from, $valueType, $valueConfig);
            if (!$r['ok']) {
                $report['failed'][] = $item->getValue();
            } elseif ($r['lossy']) {
                ++$report['lossy'];
            } elseif ($r['value'] !== $item->getValue()) {
                ++$report['normalized'];
            } else {
                ++$report['convertible'];
            }
        }

        return $report;
    }

    /**
     * 执行类型变更（作用于草稿，需先 dry-run；有损需显式策略）。
     * Applies a value type change to the draft (dry-run first; lossy needs a rule).
     */
    public function applyType(string $id, string $valueType, array $valueConfig = [], bool $allowLossy = false): array
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $from = $set->getValueType();
        $compat = $this->converter->compatibility($from, $valueType);
        if ('forbidden' === $compat) {
            throw new \InvalidArgumentException('option.err.incompatible_type');
        }
        if ('lossy' === $compat && !$allowLossy) {
            throw new \InvalidArgumentException('option.err.lossy_confirm');
        }

        $map = [];
        $failed = [];
        foreach ($set->getItems() as $item) {
            $r = $this->converter->convert($item->getValue(), $from, $valueType, $valueConfig);
            if (!$r['ok']) {
                $failed[] = $item->getValue();
                continue;
            }
            $map[$item->getValue()] = $r['value'];
        }
        if ($failed) {
            throw new \InvalidArgumentException('option.err.has_failed');
        }

        $extra = $set->getExtra() ?? [];
        $extra['prev_value_type'] = $from;
        $set->setExtra($extra);
        $set->setValueType($valueType)->setValueConfig($valueConfig ?: null);
        foreach ($set->getItems() as $item) {
            if (isset($map[$item->getValue()])) {
                $ie = $item->getExtra() ?? [];
                $ie['legacy_value'] = $item->getValue();
                $item->setExtra($ie);
                $item->setValue($map[$item->getValue()])->setValueType($valueType);
            }
        }
        $set->setDraftRev($set->getDraftRev() + 1);
        $this->flush();

        return ['mapped' => count($map), 'failed' => $failed, 'from' => $from, 'to' => $valueType];
    }

    /**
     * 回滚上一次类型变更 / Roll back the last value type change.
     */
    public function rollbackType(string $id): array
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $extra = $set->getExtra() ?? [];
        $prev = $extra['prev_value_type'] ?? null;
        if (!$prev) {
            throw new \InvalidArgumentException('option.err.nothing_to_rollback');
        }
        $n = 0;
        foreach ($set->getItems() as $item) {
            $ie = $item->getExtra() ?? [];
            if (!empty($ie['legacy_value'])) {
                $item->setValue((string) $ie['legacy_value'])->setValueType($prev);
                unset($ie['legacy_value']);
                $item->setExtra($ie ?: null);
                ++$n;
            }
        }
        unset($extra['prev_value_type']);
        $set->setExtra($extra ?: null)->setValueType($prev);
        $set->setDraftRev($set->getDraftRev() + 1);
        $this->flush();

        return ['restored' => $n, 'valueType' => $prev];
    }

    /* -------------------- 发布 / 版本 / diff -------------------- */

    public function publish(string $id, ?string $note = null, ?string $by = null): OptionSetVersion
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $tree = $this->getItemsTree($set);

        $version = new OptionSetVersion();
        $version->setSet($set)
            ->setVersion(($set->getCurrentVersion() ?? 0) + 1)
            ->setValueType($set->getValueType())
            ->setValueConfig($set->getValueConfig())
            ->setCascade($set->isCascade())
            ->setSnapshot($tree)
            ->setChecksum(substr(hash('sha256', json_encode($tree)), 0, 32))
            ->setStatus('published')
            ->setNote($note)
            ->setPublishedBy($by)
            ->setPublishedAt(new \DateTime('now', new \DateTimeZone('UTC')));

        $set->setCurrentVersion($version->getVersion())
            ->setPublishedAt($version->getPublishedAt())
            ->setStatus('published')
            ->setDraftRev(0);

        $this->em->persist($version);
        $this->flush();

        return $version;
    }

    public function versions(string $id): array
    {        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $rows = $this->em->getRepository(OptionSetVersion::class)->findBy(['set' => $set], ['version' => 'DESC']);

        return array_map(static fn (OptionSetVersion $v) => [
            'version' => $v->getVersion(),
            'status' => $v->getStatus(),
            'note' => $v->getNote(),
            'checksum' => $v->getChecksum(),
            'publishedAt' => $v->getPublishedAt()?->format('Y-m-d H:i:s'),
            'publishedBy' => $v->getPublishedBy(),
            'itemCount' => count($v->getSnapshot()),
        ], $rows);
    }

    /**
     * 归档某版本（不可删除已发布版本，仅标记不再推荐）/ Archive a version (published versions are never deleted).
     */
    public function archiveVersion(string $id, int $version): void
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $v = $this->em->getRepository(OptionSetVersion::class)->findOneBy(['set' => $set, 'version' => $version]);
        if (!$v) {
            throw new \InvalidArgumentException('option.err.not_found');
        }
        $v->setStatus('archived');
        $this->flush();
    }

    /** 草稿 vs 当前发布版本的差异 / diff between draft and current published version. */
    public function diff(string $id): array
    {
        $set = $this->getSet($id) ?? throw new \InvalidArgumentException('option.err.not_found');
        $draft = $this->flatten($this->getItemsTree($set));
        $baseline = [];
        if ($set->getCurrentVersion() !== null) {
            $current = $this->em->getRepository(OptionSetVersion::class)
                ->findOneBy(['set' => $set, 'version' => $set->getCurrentVersion()]);
            $baseline = $current ? $this->flatten($current->getSnapshot()) : [];
        }

        $added = $renamed = $disabled = $deleted = 0;
        $details = [];
        foreach ($draft as $value => $item) {
            if (!isset($baseline[$value])) {
                ++$added;
                $details[] = ['type' => 'add', 'value' => $value, 'label' => $item['label']];
            } else {
                if (($baseline[$value]['label'] ?? '') !== ($item['label'] ?? '')) {
                    ++$renamed;
                    $details[] = ['type' => 'rename', 'value' => $value, 'from' => $baseline[$value]['label'], 'to' => $item['label']];
                }
                if (($baseline[$value]['state'] ?? true) && !($item['state'] ?? true)) {
                    ++$disabled;
                    $details[] = ['type' => 'disable', 'value' => $value, 'label' => $item['label']];
                }
            }
        }
        foreach ($baseline as $value => $item) {
            if (!isset($draft[$value])) {
                ++$deleted;
                $details[] = ['type' => 'delete', 'value' => $value, 'label' => $item['label']];
            }
        }

        $typeChange = $set->getCurrentVersion() !== null
            && $set->getStatus() === 'published'
            && $this->publishedValueType($set) !== $set->getValueType();

        $result = [
            'counts' => ['add' => $added, 'rename' => $renamed, 'disable' => $disabled, 'delete' => $deleted, 'typeChange' => $typeChange ? 1 : 0],
            'details' => $details,
            'valueType' => $set->getValueType(),
            'publishedValueType' => $this->publishedValueType($set),
        ];
        if ($typeChange) {
            // 类型变更预检（可转换/需规范化/有损/失败）/ type-change dry-run report
            $result['typeCheck'] = $this->checkType($id, $set->getValueType(), $set->getValueConfig() ?? []);
        }

        return $result;
    }

    private function publishedValueType(OptionSet $set): ?string
    {
        if ($set->getCurrentVersion() === null) {
            return null;
        }
        $current = $this->em->getRepository(OptionSetVersion::class)
            ->findOneBy(['set' => $set, 'version' => $set->getCurrentVersion()]);

        return $current?->getValueType();
    }

    private function flatten(array $tree): array
    {
        $out = [];
        $walk = function (array $nodes) use (&$walk, &$out): void {
            foreach ($nodes as $node) {
                $out[(string) $node['value']] = $node;
                if (!empty($node['children'])) {
                    $walk($node['children']);
                }
            }
        };
        $walk($tree);

        return $out;
    }

    /* -------------------- 导入 / 导出 -------------------- */

    public function export(string $code): array
    {
        $set = $this->getSetByCode($code) ?? throw new \InvalidArgumentException('option.err.not_found');

        return [
            'code' => $set->getCode(),
            'name' => $set->getName(),
            'namespace' => $set->getNamespace(),
            'scope' => $set->getScope(),
            'cascade' => $set->isCascade(),
            'value_type' => $set->getValueType(),
            'value_config' => $set->getValueConfig(),
            'items' => $this->getItemsTree($set),
        ];
    }

    public function import(array $payload): OptionSet
    {
        $code = (string) ($payload['code'] ?? '');
        $set = $this->getSetByCode($code);
        if (!$set) {
            $set = $this->createSet($payload);
        }
        $this->saveItems((string) $set->getId(), $payload['items'] ?? []);

        return $set;
    }

    /* -------------------- 目录 / folders -------------------- */

    /** @return list<array<string,mixed>> */
    public function listFolders(?string $namespace = null): array
    {
        $qb = $this->em->getRepository(OptionFolder::class)->createQueryBuilder('f')
            ->andWhere('f.deletedAt IS NULL')
            ->orderBy('f.orderNum', 'ASC');
        if (null !== $namespace && '' !== $namespace) {
            $qb->andWhere('f.namespace = :ns')->setParameter('ns', $namespace);
        }
        $out = [];
        foreach ($qb->getQuery()->getResult() as $folder) {
            $out[] = $this->folderToArray($folder);
        }

        return $out;
    }

    public function getFolder(string $id): ?OptionFolder
    {
        return $this->em->getRepository(OptionFolder::class)->find($id);
    }

    public function createFolder(array $data): OptionFolder
    {
        $namespace = (string) ($data['namespace'] ?? 'sys');
        $name = trim((string) ($data['name'] ?? ''));
        if ('' === $name) {
            throw new \InvalidArgumentException('option.err.folder_name_required');
        }
        $folder = new OptionFolder();
        $folder->setNamespace($namespace)
            ->setName($name)
            ->setParent($this->resolveFolder($data['parentId'] ?? null, $namespace));
        $this->em->persist($folder);
        $this->flush();

        return $folder;
    }

    public function updateFolder(string $id, array $data): OptionFolder
    {
        $folder = $this->getFolder($id) ?? throw new \InvalidArgumentException('option.err.folder_not_found');
        if (array_key_exists('name', $data)) {
            $name = trim((string) $data['name']);
            if ('' === $name) {
                throw new \InvalidArgumentException('option.err.folder_name_required');
            }
            $folder->setName($name);
        }
        if (array_key_exists('parentId', $data)) {
            $parent = $this->resolveFolder($data['parentId'], $folder->getNamespace());
            $walk = $parent;
            while ($walk) {
                if ($walk->getId() == $folder->getId()) {
                    throw new \InvalidArgumentException('option.err.folder_cycle');
                }
                $walk = $walk->getParent();
            }
            $folder->setParent($parent);
        }
        $this->flush();

        return $folder;
    }

    public function deleteFolder(string $id): void
    {
        $folder = $this->getFolder($id) ?? throw new \InvalidArgumentException('option.err.folder_not_found');
        $parent = $folder->getParent();
        foreach ($folder->getChildren()->toArray() as $child) {
            $child->setParent($parent);
        }
        foreach ($folder->getSets()->toArray() as $set) {
            $set->setFolder($parent);
        }
        $this->em->flush();
        $this->em->remove($folder);
        $this->flush();
    }

    /**
     * 移动树节点（目录或选项集）到指定位置 / Move a tree node (folder or option set).
     *
     * position: inside（放入目标目录/命名空间根）、before / after（与目标同级排序）。
     * position: inside (into target folder/namespace root), before / after (reorder among siblings).
     */
    public function moveNode(array $data): array
    {
        $type = (string) ($data['type'] ?? '');
        $id = trim((string) ($data['id'] ?? ''));
        $targetType = (string) ($data['targetType'] ?? '');
        $targetId = trim((string) ($data['targetId'] ?? ''));
        $position = (string) ($data['position'] ?? 'inside');

        if (!in_array($type, ['folder', 'set'], true) || !in_array($position, ['inside', 'before', 'after'], true)) {
            throw new \InvalidArgumentException('option.err.move_invalid');
        }

        $node = 'folder' === $type ? $this->getFolder($id) : $this->getSet($id);
        if (!$node) {
            throw new \InvalidArgumentException('option.err.not_found');
        }
        if ($id === $targetId) {
            return ['type' => $type, 'id' => $id];
        }
        $namespace = $node->getNamespace();

        /** @var OptionFolder|OptionSet|null $target */
        $target = null;
        if ('inside' === $position) {
            if (in_array($targetType, ['namespace', 'root'], true)) {
                if ('' !== $targetId && $targetId !== $namespace) {
                    throw new \InvalidArgumentException('option.err.move_namespace');
                }
            } elseif ('folder' === $targetType) {
                $target = $this->getFolder($targetId) ?? throw new \InvalidArgumentException('option.err.folder_not_found');
                if ($target->getNamespace() !== $namespace) {
                    throw new \InvalidArgumentException('option.err.move_namespace');
                }
            } else {
                throw new \InvalidArgumentException('option.err.move_invalid');
            }
        } elseif ('folder' === $targetType) {
            if ('set' === $type) {
                throw new \InvalidArgumentException('option.err.move_invalid');
            }
            $target = $this->getFolder($targetId) ?? throw new \InvalidArgumentException('option.err.folder_not_found');
            if ($target->getNamespace() !== $namespace) {
                throw new \InvalidArgumentException('option.err.move_namespace');
            }
        } elseif ('set' === $targetType) {
            if ('folder' === $type) {
                throw new \InvalidArgumentException('option.err.move_invalid');
            }
            $target = $this->getSet($targetId) ?? throw new \InvalidArgumentException('option.err.not_found');
            if ($target->getNamespace() !== $namespace) {
                throw new \InvalidArgumentException('option.err.move_namespace');
            }
        } else {
            throw new \InvalidArgumentException('option.err.move_invalid');
        }

        if ('folder' === $type) {
            /** @var OptionFolder $node */
            $newParent = null;
            if ('inside' === $position) {
                $newParent = $target instanceof OptionFolder ? $target : null;
            } elseif ($target instanceof OptionFolder) {
                $newParent = $target->getParent();
            }

            // 防止移动到自身或子目录 / reject moving into itself or a descendant
            $walk = $newParent;
            while ($walk) {
                if ($walk->getId() == $node->getId()) {
                    throw new \InvalidArgumentException('option.err.folder_cycle');
                }
                $walk = $walk->getParent();
            }

            $node->setParent($newParent);
            $siblings = $this->em->getRepository(OptionFolder::class)
                ->findBy(['namespace' => $namespace, 'parent' => $newParent], ['orderNum' => 'ASC']);
            $siblings = array_values(array_filter($siblings, static fn (OptionFolder $f) => (string) $f->getId() !== (string) $node->getId()));
            $index = $this->insertIndex($siblings, $target, $position);
            array_splice($siblings, $index, 0, [$node]);
            foreach ($siblings as $i => $sibling) {
                $sibling->setOrderNum($i + 1);
            }
        } else {
            /** @var OptionSet $node */
            $newFolder = null;
            if ('inside' === $position) {
                $newFolder = $target instanceof OptionFolder ? $target : null;
            } elseif ($target instanceof OptionSet) {
                $newFolder = $target->getFolder();
            }

            $node->setFolder($newFolder);
            $siblings = $this->em->getRepository(OptionSet::class)
                ->findBy(['namespace' => $namespace, 'folder' => $newFolder], ['orderNum' => 'ASC']);
            $siblings = array_values(array_filter($siblings, static fn (OptionSet $s) => (string) $s->getId() !== (string) $node->getId()));
            $index = $this->insertIndex($siblings, $target, $position);
            array_splice($siblings, $index, 0, [$node]);
            foreach ($siblings as $i => $sibling) {
                $sibling->setOrderNum($i + 1);
            }
        }

        $this->flush();

        return ['type' => $type, 'id' => (string) $node->getId()];
    }

    /**
     * 计算插入位置 / Compute the insertion index among siblings.
     *
     * @param list<object> $siblings
     */
    private function insertIndex(array $siblings, ?object $target, string $position): int
    {
        $index = count($siblings);
        if ('inside' === $position || null === $target) {
            return $index;
        }
        foreach ($siblings as $i => $sibling) {
            if ((string) $sibling->getId() === (string) $target->getId()) {
                return 'before' === $position ? $i : $i + 1;
            }
        }

        return $index;
    }

    private function resolveFolder(mixed $folderId, string $namespace): ?OptionFolder
    {
        $id = trim((string) ($folderId ?? ''));
        if ('' === $id) {
            return null;
        }
        $folder = $this->getFolder($id);
        if (!$folder) {
            throw new \InvalidArgumentException('option.err.folder_not_found');
        }
        if ($folder->getNamespace() !== $namespace) {
            throw new \InvalidArgumentException('option.err.folder_namespace');
        }

        return $folder;
    }

    /** @return array<string,mixed> */
    public function folderToArray(OptionFolder $folder): array
    {
        return [
            'id' => (string) $folder->getId(),
            'namespace' => $folder->getNamespace(),
            'name' => $folder->getName(),
            'parentId' => $folder->getParent() ? (string) $folder->getParent()->getId() : null,
            'sortOrder' => $folder->getOrderNum(),
            'setCount' => $folder->getSets()->count(),
        ];
    }

    /* -------------------- 视图模型 / view models -------------------- */

    public function setToArray(OptionSet $set, bool $withCount = false): array
    {
        $out = [
            'id' => (string) $set->getId(),
            'code' => $set->getCode(),
            'name' => $set->getName(),
            'namespace' => $set->getNamespace(),
            'scope' => $set->getScope(),
            'isSystem' => $set->isSystem(),
            'cascade' => $set->isCascade(),
            'valueType' => $set->getValueType(),
            'valueConfig' => $set->getValueConfig(),
            'description' => $set->getDescription(),
            'state' => $set->isState(),
            'status' => $set->getStatus(),
            'currentVersion' => $set->getCurrentVersion(),
            'draftRev' => $set->getDraftRev(),
            'publishedAt' => $set->getPublishedAt()?->format('Y-m-d H:i:s'),
            'folderId' => $set->getFolder() ? (string) $set->getFolder()->getId() : null,
            'folderName' => $set->getFolder()?->getName(),
        ];
        if ($withCount) {
            $out['itemCount'] = $set->getItems()->count();
        }

        return $out;
    }

    private function itemToArray(OptionItem $item, array $children): array
    {
        return [
            'id' => (string) $item->getId(),
            'value' => $item->getValue(),
            'label' => $item->getLabel(),
            'labels' => $item->getLabels(),
            'color' => $item->getColor(),
            'icon' => $item->getIcon(),
            'state' => $item->isState(),
            'sortOrder' => $item->getSortOrder(),
            'valueType' => $item->getValueType(),
            'level' => $item->getLevel(),
            'path' => $item->getPath(),
            'children' => $children,
        ];
    }
}
