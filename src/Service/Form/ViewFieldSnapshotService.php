<?php

namespace App\Service\Form;

use App\Entity\Platform\Entity;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Entity\Platform\ViewFieldVersion;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 视图字段快照服务 / View field snapshot service.
 *
 * 每个视图版本保存一份不可变字段快照（§10.8）：保存时写当前版本，新建版本时复制，
 * 发布后冻结；运行期按版本读取快照，缺失时回退到工作集。
 * Keeps one immutable field snapshot per view version: written on save, copied on
 * version creation, frozen on publish; runtime reads the snapshot and falls back
 * to the working set for legacy data.
 */
class ViewFieldSnapshotService
{
    public function __construct(private readonly EntityManagerInterface $em) {}

    public function find(View $view, string $version): ?ViewFieldVersion
    {
        return $this->em->getRepository(ViewFieldVersion::class)
            ->findOneBy(['view' => $view, 'version' => $version]);
    }

    public function isFrozen(View $view, string $version): bool
    {
        $row = $this->find($view, $version);

        return $row !== null && $row->isFrozen();
    }

    /**
     * 从当前工作集（ViewField）写快照 / snapshot the current working set.
     *
     * 已冻结版本拒绝写入，返回现有快照 / a frozen version refuses writes.
     *
     * @throws \RuntimeException 版本已冻结 / version frozen
     */
    public function saveFromWorkingSet(View $view, string $version, bool $seeded = false): ViewFieldVersion
    {
        $row = $this->find($view, $version);
        if ($row !== null && $row->isFrozen()) {
            throw new \RuntimeException('view.version.frozen');
        }

        $snapshot = $this->snapshotOfWorkingSet($view, $version);
        $checksum = $this->checksum($snapshot);

        if ($row === null) {
            $row = new ViewFieldVersion();
            $row->setView($view)->setVersion($version);
            $this->em->persist($row);
        } elseif ($row->getChecksum() === $checksum) {
            // 内容未变，仅同步工作集标记 / unchanged: only remember the working version
            if ($this->markWorkingVersion($view, $version)) {
                $this->em->flush();
            }

            return $row;
        }

        $row->setSnapshot($snapshot)->setChecksum($checksum)->setSeeded($seeded);
        $this->markWorkingVersion($view, $version);
        $this->em->flush();

        return $row;
    }

    /**
     * 新建版本时复制快照 / copy the source snapshot to a new version.
     *
     * `$sourceVersion === null` 表示空白版本（空快照）；源版本没有快照时用当前工作集播种并标记 seeded。
     */
    public function copy(View $view, ?string $sourceVersion, string $targetVersion): ViewFieldVersion
    {
        $existing = $this->find($view, $targetVersion);
        if ($existing !== null) {
            return $existing;
        }

        $row = new ViewFieldVersion();
        $row->setView($view)->setVersion($targetVersion);

        if (null === $sourceVersion) {
            // 空白版本：空快照 / blank version: empty snapshot
            $snapshot = ['fields' => [], 'meta' => ['version' => $targetVersion]];
            $row->setSnapshot($snapshot)->setChecksum($this->checksum($snapshot))->setSeeded(false);
        } else {
            $source = $this->find($view, $sourceVersion);
            if ($source !== null) {
                $row->setSnapshot($source->getSnapshot())
                    ->setChecksum($source->getChecksum())
                    ->setSeeded($source->isSeeded());
            } else {
                $snapshot = $this->snapshotOfWorkingSet($view, $targetVersion);
                $row->setSnapshot($snapshot)
                    ->setChecksum($this->checksum($snapshot))
                    ->setSeeded(true);
            }
        }

        $this->em->persist($row);
        $this->em->flush();

        return $row;
    }

    /**
     * 冻结版本快照（缺失时先播种）/ freeze a version snapshot, seeding when missing.
     */
    public function freeze(View $view, string $version): void
    {
        $row = $this->find($view, $version);
        if ($row === null) {
            $row = $this->saveFromWorkingSet($view, $version, true);
        }
        if (!$row->isFrozen()) {
            $row->setFrozen(true);
            $this->em->flush();
        }
    }

    /**
     * 读取版本的字段快照；无快照返回 null（调用方回退工作集）。
     *
     * @return array<int, array<string, mixed>>|null
     */
    public function fields(View $view, string $version): ?array
    {
        $row = $this->find($view, $version);
        if ($row === null) {
            return null;
        }

        $fields = $row->getSnapshot()['fields'] ?? null;

        return \is_array($fields) ? $fields : null;
    }

    /**
     * 把快照还原成瞬态 ViewField（供 FormFieldRenderer 使用，不持久化）。
     *
     * @return ViewField[]
     */
    public function toViewFields(View $view, string $version): array
    {
        $fields = $this->fields($view, $version);
        if (null === $fields) {
            return [];
        }

        $result = [];
        $entityRepo = $this->em->getRepository(Entity::class);
        foreach ($fields as $data) {
            if (!\is_array($data) || empty($data['fieldName'])) {
                continue;
            }
            $field = new ViewField();
            $field->setView($view)
                ->setFieldName((string) $data['fieldName'])
                ->setFieldLabel((string) ($data['fieldLabel'] ?? $data['fieldName']))
                ->setFieldType((string) ($data['fieldType'] ?? 'string'))
                ->setSortOrder((int) ($data['sortOrder'] ?? 0))
                ->setConfig(\is_array($data['config'] ?? null) ? $data['config'] : []);

            $entityId = $data['entityId'] ?? null;
            if ($entityId) {
                $entity = $entityRepo->find($entityId);
                if ($entity instanceof Entity) {
                    $field->setEntity($entity);
                }
            }

            $result[] = $field;
        }

        return $result;
    }

    /**
     * 切换编辑版本：把该版本的字段快照回填为工作集 / checkout a version into the working set.
     *
     * 若工作集仍对应另一版本且该版本还没有快照，先把工作集播种为该版本的快照，
     * 避免未保存的编辑被下一次 checkout 丢弃。
     * If the working set still belongs to another version without a snapshot, seed
     * that snapshot first so unsaved edits are not lost on the next checkout.
     *
     * @return bool 是否真正重建了工作集 / whether the working set was rebuilt
     */
    public function checkout(View $view, string $version, bool $force = false): bool
    {
        $sectionConfig = $view->getSectionConfig() ?? [];
        $workingVersion = isset($sectionConfig['fieldWorkingVersion']) ? (string) $sectionConfig['fieldWorkingVersion'] : null;

        if (!$force && $workingVersion === $version) {
            return false;
        }

        // 先把工作集播种给"它真正对应的版本"，避免切换时丢失编辑
        if (null !== $workingVersion && $workingVersion !== $version && null === $this->find($view, $workingVersion)) {
            try {
                $this->saveFromWorkingSet($view, $workingVersion, true);
            } catch (\Throwable) {
                // 冻结或写入失败时继续切换 / keep switching when seeding fails
            }
        }

        $row = $this->find($view, $version);
        if ($row === null) {
            // 没有快照无法重建，保持工作集原样 / nothing to rebuild without a snapshot
            return false;
        }

        $existing = [];
        foreach ($this->em->getRepository(ViewField::class)->findBy(['view' => $view]) as $field) {
            $existing[$field->getFieldName()] = $field;
        }

        $seen = [];
        foreach ($row->getSnapshot()['fields'] ?? [] as $data) {
            if (!\is_array($data) || empty($data['fieldName'])) {
                continue;
            }
            $name = (string) $data['fieldName'];
            $seen[$name] = true;

            $field = $existing[$name] ?? null;
            if (null === $field) {
                $field = new ViewField();
                $field->setView($view)->setFieldName($name);
                $this->em->persist($field);
            }

            $field->setFieldLabel((string) ($data['fieldLabel'] ?? $name))
                ->setFieldType((string) ($data['fieldType'] ?? 'string'))
                ->setSortOrder((int) ($data['sortOrder'] ?? 0))
                ->setConfig(\is_array($data['config'] ?? null) ? $data['config'] : []);

            $entityId = $data['entityId'] ?? null;
            if ($entityId) {
                $entity = $this->em->getRepository(Entity::class)->find($entityId);
                $field->setEntity($entity instanceof Entity ? $entity : null);
            } else {
                $field->setEntity(null);
            }
        }

        foreach ($existing as $name => $field) {
            if (!isset($seen[$name])) {
                $this->em->remove($field);
            }
        }

        $sectionConfig['fieldWorkingVersion'] = $version;
        $view->setSectionConfig($sectionConfig);
        $this->em->persist($view);
        $this->em->flush();

        return true;
    }

    /**
     * 记录工作集当前对应的版本 / remember which version the working set represents.
     *
     * @return bool 是否发生变化 / whether the marker changed
     */
    private function markWorkingVersion(View $view, string $version): bool
    {
        $sectionConfig = $view->getSectionConfig() ?? [];
        if (($sectionConfig['fieldWorkingVersion'] ?? null) === $version) {
            return false;
        }
        $sectionConfig['fieldWorkingVersion'] = $version;
        $view->setSectionConfig($sectionConfig);
        $this->em->persist($view);

        return true;
    }

    /**
     * 直接替换版本快照（schema 迁移用，不改冻结标记）/ replace a snapshot (migration path).
     *
     * @param array<int, array<string, mixed>> $fields
     */
    public function replaceSnapshot(View $view, string $version, array $fields): void
    {
        $row = $this->find($view, $version);
        if (null === $row) {
            return;
        }

        $snapshot = ['fields' => array_values($fields), 'meta' => ['version' => $version]];
        $row->setSnapshot($snapshot)->setChecksum($this->checksum($snapshot));
        $this->em->flush();
    }

    /**
     * @return array{fields: array<int, array<string, mixed>>, meta: array<string, mixed>}
     */
    private function snapshotOfWorkingSet(View $view, string $version): array
    {
        $rows = $this->em->getRepository(ViewField::class)
            ->findBy(['view' => $view], ['sortOrder' => 'ASC']);

        $fields = [];
        foreach ($rows as $row) {
            $fields[] = [
                'fieldName' => $row->getFieldName(),
                'fieldType' => $row->getFieldType(),
                'fieldLabel' => $row->getFieldLabel(),
                'entityId' => $row->getEntity()?->getId() ? (string) $row->getEntity()->getId() : null,
                'sortOrder' => $row->getSortOrder(),
                'config' => $row->getConfig() ?? [],
            ];
        }

        return [
            'fields' => $fields,
            'meta' => ['version' => $version],
        ];
    }

    /**
     * 规范化校验和（忽略 meta，字段顺序稳定）/ stable checksum of the field list.
     */
    private function checksum(array $snapshot): string
    {
        $fields = $snapshot['fields'] ?? [];
        foreach ($fields as &$field) {
            if (isset($field['config']) && \is_array($field['config'])) {
                $field['config'] = $this->ksortRecursive($field['config']);
            }
        }
        unset($field);

        return hash('sha256', (string) json_encode($fields, JSON_UNESCAPED_UNICODE));
    }

    private function ksortRecursive(array $data): array
    {
        ksort($data);
        foreach ($data as $key => $value) {
            if (\is_array($value)) {
                $data[$key] = $this->ksortRecursive($value);
            }
        }

        return $data;
    }
}
