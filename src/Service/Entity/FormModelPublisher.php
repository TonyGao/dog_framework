<?php

namespace App\Service\Entity;

use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\EntityPropertyGroup;
use App\Entity\Platform\ModelVersion;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Lib\Str;
use App\Service\Form\FieldTypeMap;
use App\Service\Form\ViewFieldSnapshotService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * 表单模型发布 / publish a view's form model.
 *
 * 把视图版本内的字段声明编译成真实模型（实体类 + 表 + EntityProperty + 迁移），
 * 明细表编译为子模型（一对多）。P3.2 仍只支持新增列，改类型/删列阻断；发布后把
 * 视图绑定到模型，运行期按属性名映射。
 * Compiles fields into a real model plus child models for collections, records a
 * schema version, and binds the view to the model. Additive-only in P3.2.
 */
final class FormModelPublisher
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly EntityService $entityService,
        private readonly MigrationService $migrationService,
        private readonly ModelFileGenerator $fileGenerator,
        private readonly ModelSchemaBuilder $schemaBuilder,
        private readonly ModelSchemaDiff $schemaDiff,
        private readonly ModelChangePolicy $changePolicy,
        private readonly ViewFieldSnapshotService $snapshotService,
        private readonly \App\Service\Form\FieldRenameService $renamer,
        private readonly \App\Service\Form\CollectionDataMigrator $collectionMigrator,
        #[Autowire('%kernel.project_dir%')] private readonly string $projectDir,
    ) {}

    /**
     * 计算发布计划（不落库）/ build the publish plan without touching the database.
     *
     * @return array<string, mixed>
     */
    public function plan(View $view, string $version, array $options = []): array
    {
        $naming = $this->naming($view);
        $plan = [
            'ok' => false,
            'action' => 'plan',
            'view' => (string) $view->getName(),
            'version' => $version,
            'class' => $naming['class'],
            'fqn' => $naming['fqn'],
            'table' => $naming['table'],
            'adds' => [],
            'changes' => [],
            'evolves' => [],
            'retires' => [],
            'renames' => [],
            'unsupported' => [],
            'collections' => [],
            'existing' => false,
        ];

        $bound = $view->getFormEntity();
        if (null !== $bound && $bound->getFqn() !== $naming['fqn']) {
            $plan['action'] = 'bound';
            $plan['unsupported']['*'] = 'view is bound to another entity: '.$bound->getClassName();

            return $plan;
        }

        $built = $this->schemaBuilder->fromFields($this->fieldsOf($view, $version));
        $plan['unsupported'] = $built['unsupported'];

        $properties = $this->applyRenames($this->withReservedProperties($built['properties']), $options['renames'] ?? [], $plan['renames']);

        $entity = $this->findEntity($naming['fqn'], $naming['class']);
        $plan['existing'] = null !== $entity;
        $plan['action'] = $entity ? 'alter' : 'create';

        $existing = $this->existingProperties($entity);
        $diff = $this->schemaDiff->compare($properties, $existing);
        $plan['adds'] = $diff['adds'];
        $plan['retires'] = $diff['drops'];

        // 受控变更：安全变更放行，其余阻断 / safe changes pass, the rest block
        foreach ($diff['changes'] as $name => $detail) {
            if ($this->changePolicy->supports($existing[$name] ?? [], $properties[$name] ?? [])) {
                $plan['evolves'][$name] = $detail;
            } else {
                $plan['changes'][$name] = $detail;
            }
        }

        $ok = [] === $plan['unsupported'] && [] === $plan['changes'];

        foreach ($built['collections'] as $fieldName => $collection) {
            $child = $this->planChild($naming, $fieldName, $collection);
            $plan['collections'][$fieldName] = $child;
            if (!$child['ok']) {
                $ok = false;
            }
        }

        $plan['ok'] = $ok;

        return $plan;
    }

    /**
     * 执行发布 / apply the plan.
     *
     * @return array<string, mixed>
     */
    public function publish(View $view, string $version, bool $apply = false, array $options = []): array
    {
        $plan = $this->plan($view, $version, $options);
        if (!$plan['ok']) {
            return $plan + ['applied' => false];
        }
        if (!$apply) {
            return $plan + ['applied' => false, 'dryRun' => true];
        }

        $naming = $this->naming($view);
        $built = $this->schemaBuilder->fromFields($this->fieldsOf($view, $version));
        $built['properties'] = $this->withReservedProperties($built['properties']);
        $renames = [];
        $built['properties'] = $this->applyRenames($built['properties'], $options['renames'] ?? [], $renames);

        // 1. 先落子模型（明细表），保证父类关系目标存在 / child models first
        $children = [];
        foreach ($built['collections'] as $fieldName => $collection) {
            $children[$fieldName] = $this->applyChild($view, $naming, $fieldName, $collection, $version);
        }

        // 2. 父模型 / parent model
        $entity = $this->findEntity($naming['fqn'], $naming['class']);
        $isNew = null === $entity;
        if ($isNew) {
            $entity = $this->createEntity($naming, (string) $view->getLabel());
        }

        $group = $this->groupOf($entity, $naming['class']);
        $existingProps = $this->propertiesOf($entity);
        $this->persistProperties($entity, $group, $built['properties']);
        $this->applyPropertyEvolutions($existingProps, $built['properties']);

        // 已下线字段保留列并标为非业务字段 / retired fields keep their column
        $retired = [];
        foreach ($existingProps as $name => $row) {
            if (isset($built['properties'][$name])) {
                continue;
            }
            $row->setBusinessField(false);
            $property = $this->propertyFromEntityProperty($row);
            if (null !== $property) {
                $retired[] = $property;
            }
        }

        $relations = [];
        foreach ($children as $fieldName => $child) {
            $relations[] = [
                'name' => $fieldName,
                'kind' => 'oneToMany',
                'targetEntity' => $child['fqn'],
                'mappedBy' => 'parent',
                'label' => (string) ($built['collections'][$fieldName]['label'] ?? $fieldName),
            ];
        }

        $classPath = $this->writeClassFile(
            $naming,
            array_merge(array_values($built['properties']), $retired),
            $relations,
            $isNew
        );

        $this->migrationService->executeMigrationsDiff();
        $this->migrationService->executeMigrationsMigrate();

        // 2.1 新建子表后自动迁移历史 JSON 数据 / auto-migrate legacy JSON on first child table
        $migrationReport = [];
        if (($options['migrateJson'] ?? true) === true) {
            foreach ($children as $fieldName => $child) {
                if (empty($child['created'])) {
                    continue;
                }
                try {
                    $migrationReport[$fieldName] = $this->collectionMigrator->migrate(
                        $view,
                        (string) $fieldName,
                        true,
                        false,
                        $naming['fqn']
                    );
                } catch (\Throwable $e) {
                    $migrationReport[$fieldName] = [
                        'sources' => [],
                        'parents' => 0,
                        'entries' => 0,
                        'skipped' => 0,
                        'warnings' => [$e->getMessage()],
                    ];
                }
            }
        }

        // 3. 改名：新列已建好，把旧列数据搬过去（旧列保留）/ copy renamed column values
        $renameWarnings = $this->copyRenamedColumns($naming, $renames, $existingProps);

        // 3.1 改名：同步字段名与所有引用（条件/公式/关联/图形/设计稿/快照）
        // Rename: rewrite the field name and every reference so runtime stops pointing at the old field.
        foreach ($renames as $from => $to) {
            try {
                foreach ($this->renamer->renameReferences($view, $version, (string) $from, (string) $to) as $warning) {
                    $renameWarnings[] = $warning;
                }
            } catch (\Throwable $e) {
                $renameWarnings[] = $from.' → '.$to.': '.$e->getMessage();
            }
        }

        // 4. 绑定视图到模型 / bind the view to its model
        $view->setFormEntity($entity);
        $this->em->persist($view);

        $this->recordVersion($entity, $naming, $version, $built, $classPath, $children);
        $this->em->flush();

        return $plan + [
            'applied' => true,
            'classPath' => $classPath,
            'entityId' => (string) $entity->getId(),
            'children' => array_map(static fn (array $c) => ['class' => $c['class'], 'table' => $c['table']], $children),
            'renameWarnings' => $renameWarnings,
            'migrated' => $migrationReport,
        ];
    }

    /**
     * @param array<string, mixed> $collection
     * @return array<string, mixed>
     */
    private function planChild(array $naming, string $fieldName, array $collection): array
    {
        $childNaming = $this->childNaming($naming, $fieldName);
        $built = $this->schemaBuilder->fromEntryFields($collection['entryFields'] ?? []);
        $entity = $this->findEntity($childNaming['fqn'], $childNaming['class']);
        $existing = $this->existingProperties($entity);
        $diff = $this->schemaDiff->compare($built['properties'], $existing);

        $evolves = [];
        $changes = [];
        foreach ($diff['changes'] as $name => $detail) {
            if ($this->changePolicy->supports($existing[$name] ?? [], $built['properties'][$name] ?? [])) {
                $evolves[$name] = $detail;
            } else {
                $changes[$name] = $detail;
            }
        }

        return [
            'ok' => [] === $built['unsupported'] && [] === $changes,
            'class' => $childNaming['class'],
            'fqn' => $childNaming['fqn'],
            'table' => $childNaming['table'],
            'adds' => $diff['adds'],
            'evolves' => $evolves,
            'changes' => $changes,
            'retires' => $diff['drops'],
            'unsupported' => $built['unsupported'],
            'existing' => null !== $entity,
            'properties' => $built['properties'],
        ];
    }

    /**
     * @param array<string, mixed> $collection
     * @return array<string, mixed>
     */
    private function applyChild(View $view, array $naming, string $fieldName, array $collection, string $version): array
    {
        $childNaming = $this->childNaming($naming, $fieldName);
        $built = $this->schemaBuilder->fromEntryFields($collection['entryFields'] ?? []);

        $entity = $this->findEntity($childNaming['fqn'], $childNaming['class']);
        $isNew = null === $entity;
        if ($isNew) {
            $entity = $this->createEntity($childNaming, (string) ($collection['label'] ?? $fieldName));
        }

        $group = $this->groupOf($entity, $childNaming['class']);
        $existingProps = $this->propertiesOf($entity);
        $this->persistProperties($entity, $group, $built['properties']);
        $this->applyPropertyEvolutions($existingProps, $built['properties']);

        // 子表下线字段同样保留列 / retired child columns are kept
        $retired = [];
        foreach ($existingProps as $name => $row) {
            if (isset($built['properties'][$name])) {
                continue;
            }
            $row->setBusinessField(false);
            $property = $this->propertyFromEntityProperty($row);
            if (null !== $property) {
                $retired[] = $property;
            }
        }

        $relations = [[
            'name' => 'parent',
            'kind' => 'manyToOne',
            'targetEntity' => $naming['fqn'],
            'inversedBy' => $fieldName,
            'label' => '所属',
        ]];

        $classPath = $this->writeClassFile(
            $childNaming,
            array_merge(array_values($built['properties']), $retired),
            $relations,
            $isNew
        );

        $this->recordVersion($entity, $childNaming, $version, $built, $classPath, []);

        return ['class' => $childNaming['class'], 'fqn' => $childNaming['fqn'], 'table' => $childNaming['table'], 'created' => $isNew];
    }

    /**
     * @return ViewField[]
     */
    private function fieldsOf(View $view, string $version): array
    {
        if (null !== $this->snapshotService->find($view, $version)) {
            return $this->snapshotService->toViewFields($view, $version);
        }

        return $this->em->getRepository(ViewField::class)->findBy(['view' => $view], ['sortOrder' => 'ASC']);
    }

    private function findEntity(string $fqn, string $class): ?Entity
    {
        $repo = $this->em->getRepository(Entity::class);

        return $repo->findOneBy(['fqn' => $fqn]) ?: $repo->findOneBy(['className' => $class]);
    }

    /**
     * 保留列：记录所属的模型版本 / reserved column storing the record's schema version.
     *
     * @param array<string, array<string, mixed>> $properties
     * @return array<string, array<string, mixed>>
     */
    private function withReservedProperties(array $properties): array
    {
        $reserved = [
            'schema_version' => ['length' => 32, 'label' => 'Schema version'],
            'owner_employee_id' => ['length' => 36, 'label' => 'Owner employee'],
            'owner_department_id' => ['length' => 36, 'label' => 'Owner department'],
        ];
        foreach ($reserved as $name => $meta) {
            if (!isset($properties[$name])) {
                $properties[$name] = [
                    'name' => $name,
                    'label' => $meta['label'],
                    'type' => 'string',
                    'fieldType' => 'string',
                    'required' => false,
                    'unique' => false,
                    'length' => $meta['length'],
                ];
            }
        }

        return $properties;
    }

    /**
     * 应用改名映射：把期望字段从旧名移到新名 / move desired fields to their new names.
     *
     * @param array<string, array<string, mixed>> $properties
     * @param array<string, string> $renames
     * @param array<string, string> $applied
     * @return array<string, array<string, mixed>>
     */
    private function applyRenames(array $properties, array $renames, array &$applied): array
    {
        foreach ($renames as $from => $to) {
            $from = (string) $from;
            $to = (string) $to;
            if ('' === $from || '' === $to || $from === $to) {
                continue;
            }
            if (!isset($properties[$from]) || isset($properties[$to])) {
                continue;
            }
            $property = $properties[$from];
            unset($properties[$from]);
            $property['name'] = $to;
            $properties[$to] = $property;
            $applied[$from] = $to;
        }

        return $properties;
    }

    /**
     * @return array<string, EntityProperty>
     */
    private function propertiesOf(Entity $entity): array
    {
        $map = [];
        foreach ($this->em->getRepository(EntityProperty::class)->findBy(['entity' => $entity]) as $property) {
            $map[$property->getPropertyName()] = $property;
        }

        return $map;
    }

    /**
     * 已放行的类型/长度变更写回元数据 / persist supported type/length changes.
     *
     * @param array<string, EntityProperty> $rows
     * @param array<string, array<string, mixed>> $properties
     */
    private function applyPropertyEvolutions(array $rows, array $properties): void
    {
        foreach ($properties as $name => $property) {
            if (!isset($rows[$name])) {
                continue;
            }
            $row = $rows[$name];
            $row->setType((string) $property['type'])
                ->setComment((string) ($property['label'] ?? $name))
                ->setNullable(!($property['required'] ?? false))
                ->setBusinessField(!\in_array($name, ['schema_version', 'owner_employee_id', 'owner_department_id'], true));

            if (isset($property['length'])) {
                $row->setLength((int) $property['length']);
            }
            if (isset($property['precision'])) {
                $row->setDecimalPrecision((int) $property['precision']);
            }
            if (isset($property['scale'])) {
                $row->setDecimalScale((int) $property['scale']);
            }
        }

        $this->em->flush();
    }

    /**
     * 下线字段转成类属性（保留列）/ retired metadata back to a class property.
     *
     * @return array<string, mixed>|null
     */
    private function propertyFromEntityProperty(EntityProperty $row): ?array
    {
        $type = (string) $row->getType();
        $supported = ['string', 'text', 'integer', 'decimal', 'boolean', 'date', 'time', 'datetime', 'json', 'user', 'select', 'email', 'file', 'entity', 'department'];
        if (!\in_array($type, $supported, true)) {
            return null;
        }

        $property = [
            'name' => (string) $row->getPropertyName(),
            'label' => (string) ($row->getComment() ?: $row->getPropertyName()),
            'type' => $type,
        ];
        if ('string' === $type) {
            $property['length'] = $row->getLength() ?: 255;
        }
        if ('decimal' === $type) {
            $property['precision'] = $row->getDecimalPrecision() ?: 12;
            $property['scale'] = $row->getDecimalScale() ?: 2;
        }
        if (\in_array($type, ['entity', 'department'], true)) {
            $property['targetEntity'] = (string) $row->getTargetEntity();
        }

        return $property;
    }

    /**
     * 改名后把旧列的数据复制到新列（旧列保留）/ copy renamed values into the new column.
     *
     * @param array<string, mixed> $naming
     * @param array<string, string> $renames
     * @param array<string, EntityProperty> $existingProps
     * @return string[]
     */
    private function copyRenamedColumns(array $naming, array $renames, array $existingProps): array
    {
        if ([] === $renames) {
            return [];
        }

        $conn = $this->em->getConnection();
        $platform = $conn->getDatabasePlatform();
        $table = $platform->quoteIdentifier((string) $naming['table']);
        $warnings = [];

        foreach ($renames as $from => $to) {
            $row = $existingProps[$from] ?? null;
            if (null === $row) {
                continue;
            }
            // 实际列名由类属性名按命名策略生成 / the real column follows the property name
            $oldColumn = (string) $row->getPropertyName();
            $newColumn = (string) $to;
            if ('' === $oldColumn || '' === $newColumn || $oldColumn === $newColumn) {
                continue;
            }

            try {
                $conn->executeStatement(sprintf(
                    'UPDATE %s SET %s = %s WHERE %s IS NULL',
                    $table,
                    $platform->quoteIdentifier($newColumn),
                    $platform->quoteIdentifier($oldColumn),
                    $platform->quoteIdentifier($newColumn)
                ));
            } catch (\Throwable $e) {
                $warnings[] = $from.' → '.$to.': '.$e->getMessage();
            }
        }

        return $warnings;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function existingProperties(?Entity $entity): array
    {
        if (null === $entity) {
            return [];
        }

        $map = [];
        foreach ($this->em->getRepository(EntityProperty::class)->findBy(['entity' => $entity]) as $property) {
            $map[$property->getPropertyName()] = [
                'type' => (string) $property->getType(),
                'length' => $property->getLength(),
                'precision' => $property->getDecimalPrecision(),
                'scale' => $property->getDecimalScale(),
            ];
        }

        return $map;
    }

    /**
     * @return array{class: string, fqn: string, table: string, path: string}
     */
    private function naming(View $view): array
    {
        $path = trim((string) $view->getPath(), '/');
        $segments = '' === $path ? [] : explode('/', $path);
        $appSlug = $segments ? $this->slug((string) end($segments)) : 'app';
        $viewSlug = $this->slug((string) $view->getName()) ?: 'form';

        $appClass = $this->studly($appSlug);
        $class = $this->studly($viewSlug) ?: 'Form';

        return [
            'class' => $class,
            'fqn' => 'App\\Entity\\Generated\\'.$appClass.'\\'.$class,
            'table' => 'app_form_'.$appSlug.'_'.$viewSlug,
            'path' => 'src/Entity/Generated/'.$appClass.'/'.$class.'.php',
        ];
    }

    /**
     * @param array<string, mixed> $naming
     * @return array{class: string, fqn: string, table: string, path: string}
     */
    private function childNaming(array $naming, string $fieldName): array
    {
        $suffix = $this->studly($fieldName);
        $class = $naming['class'].$suffix;
        $dir = \dirname($naming['path']);

        return [
            'class' => $class,
            'fqn' => $naming['fqn'].$suffix,
            'table' => $naming['table'].'_'.$this->slug($fieldName),
            'path' => $dir.'/'.$class.'.php',
        ];
    }

    private function slug(string $value): string
    {
        return trim((string) preg_replace('/[^a-z0-9_]+/', '_', strtolower($value)), '_');
    }

    private function studly(string $value): string
    {
        return str_replace(' ', '', ucwords(str_replace(['_', '-'], ' ', $value)));
    }

    /**
     * @param array<string, mixed> $naming
     */
    private function createEntity(array $naming, string $label): Entity
    {
        $entity = new Entity();
        $entity->setClassName($naming['class'])
            ->setName($naming['class'].'.php')
            ->setToken(Str::generateFieldToken())
            ->setFqn($naming['fqn'])
            ->setDataTableName($naming['table'])
            ->setDescription($label)
            ->setCode($naming['class'])
            ->setIsCustomized(true)
            ->setDynamicProperty('parentAtEPG', $this->ensureNamespaceGroup());

        $this->em->persist($entity);
        $this->em->flush();
        $this->entityService->convertAndSaveEPG($entity);

        return $entity;
    }

    private function groupOf(Entity $entity, string $class): ?EntityPropertyGroup
    {
        return $this->em->getRepository(EntityPropertyGroup::class)->findOneBy([
            'name' => Str::tableize($class).'_base_info',
            'entityToken' => $entity->getToken(),
        ]);
    }

    /**
     * @param array<string, array<string, mixed>> $properties
     */
    private function persistProperties(Entity $entity, ?EntityPropertyGroup $group, array $properties): void
    {
        $existing = [];
        foreach ($this->em->getRepository(EntityProperty::class)->findBy(['entity' => $entity]) as $property) {
            $existing[$property->getPropertyName()] = true;
        }

        foreach ($properties as $name => $property) {
            if (isset($existing[$name])) {
                continue;
            }
            $this->em->persist($this->buildProperty($entity, $group, $property));
        }
        $this->em->flush();
    }

    private function ensureNamespaceGroup(): EntityPropertyGroup
    {
        $repo = $this->em->getRepository(EntityPropertyGroup::class);
        $existing = $repo->findOneBy(['name' => 'Generated', 'type' => 'namespace']);
        if (null !== $existing) {
            return $existing;
        }

        $group = new EntityPropertyGroup();
        $group->setName('Generated')->setLabel('Generated');
        try {
            $this->entityService->addFolderByEntity($group, 'namespace');
        } catch (\Throwable) {
            // 目录已存在时直接复用 / reuse an existing folder
        }

        return $group;
    }

    /**
     * @param array<string, mixed> $property
     */
    private function buildProperty(Entity $entity, ?EntityPropertyGroup $group, array $property): EntityProperty
    {
        $name = (string) $property['name'];
        $prop = new EntityProperty();
        $prop->setToken(Str::generateFieldToken())
            ->setIsCustomized(true)
            ->setBusinessField(!\in_array($name, ['schema_version', 'owner_employee_id', 'owner_department_id'], true))
            ->setPropertyName($name)
            ->setComment((string) ($property['label'] ?? $name))
            ->setType((string) $property['type'])
            ->setFieldName(Str::tableize($name))
            ->setNullable(!($property['required'] ?? false))
            ->setUniqueable((bool) ($property['unique'] ?? false))
            ->setEntity($entity)
            ->setGroup($group);

        $controlType = (string) ($property['fieldType'] ?? '');
        if ('' !== $controlType) {
            $prop->setFormType(FieldTypeMap::formType($controlType));
        }
        if (isset($property['length'])) {
            $prop->setLength((int) $property['length']);
        }
        if (isset($property['precision'])) {
            $prop->setDecimalPrecision((int) $property['precision']);
        }
        if (isset($property['scale'])) {
            $prop->setDecimalScale((int) $property['scale']);
        }
        if (!empty($property['choices'])) {
            $prop->setFormOptions(['choices' => $property['choices']]);
        }

        return $prop;
    }

    /**
     * @param array<string, mixed> $naming
     * @param array<int, array<string, mixed>> $properties
     * @param array<int, array<string, mixed>> $relations
     */
    private function writeClassFile(array $naming, array $properties, array $relations, bool $isNew): string
    {
        $absolute = $this->projectDir.'/'.$naming['path'];
        $dir = \dirname($absolute);
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        if (!$isNew && is_file($absolute)) {
            $backupDir = $this->projectDir.'/var/backup/entity/';
            if (!is_dir($backupDir)) {
                mkdir($backupDir, 0777, true);
            }
            copy($absolute, $backupDir.basename($absolute, '.php').date('YmdHis').'.php');
        }

        $source = $this->fileGenerator->generate(
            $naming['fqn'],
            $naming['class'],
            $naming['table'],
            array_merge($properties, $relations)
        );
        $tmp = $absolute.'.tmp';
        file_put_contents($tmp, $source);
        rename($tmp, $absolute);

        return $naming['path'];
    }

    /**
     * @param array<string, mixed> $naming
     * @param array<string, mixed> $built
     * @param array<string, array<string, mixed>> $children
     */
    private function recordVersion(Entity $entity, array $naming, string $version, array $built, string $classPath, array $children): void
    {
        $repo = $this->em->getRepository(ModelVersion::class);
        $row = $repo->findOneBy(['entity' => $entity, 'version' => $version]);
        if (null === $row) {
            $row = new ModelVersion();
            $row->setEntity($entity)->setVersion($version);
            $this->em->persist($row);
        }

        $schema = [
            'properties' => array_values($built['properties']),
            'collections' => $children,
        ];
        $row->setModelKey($naming['class'])
            ->setSchema($schema)
            ->setChecksum(hash('sha256', (string) json_encode($schema, JSON_UNESCAPED_UNICODE)))
            ->setClassPath($classPath)
            ->setTableName($naming['table']);

        $this->em->flush();
    }
}
