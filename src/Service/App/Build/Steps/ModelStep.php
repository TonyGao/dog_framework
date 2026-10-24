<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\EntityPropertyGroup;
use App\Lib\Str;
use App\Service\App\AppService;
use App\Service\App\Build\BuildStepInterface;
use App\Service\Entity\EntityService;
use App\Service\Entity\MigrationService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * 数据建模步骤 / Data model step.
 *
 * 把 BuildPlan 的 entity 节点落地为真实数据模型：生成实体类文件（正确表名）+ 注册
 * Entity/EntityPropertyGroup + 写入字段元数据 + 执行迁移。自包含生成，不修改
 * EntityService 既有行为（其 generateInitEntityFile 的表名/仓储为占位实现）。
 * Materializes an entity node into a real model: generated class file (correct table),
 * Entity/EPG registration, field metadata, and migrations. Self-contained so it does
 * not change EntityService behaviour.
 */
final class ModelStep implements BuildStepInterface
{
    private const NAMESPACE_NAME = 'Generated';
    private const NAMESPACE_FQN = 'App\\Entity\\Generated';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly EntityService $entityService,
        private readonly MigrationService $migrationService,
        private readonly AppService $appService,
        private readonly \App\Service\Organization\Option\OptionSetService $optionSetService,
        #[Autowire('%kernel.project_dir%')] private readonly string $projectDir,
    ) {}

    public function type(): string
    {
        return 'entity';
    }

    public function apply(array $node, array $context, ?callable $progress = null): array
    {
        $className = (string) ($node['key'] ?? '');
        if ($className === '') {
            throw new \InvalidArgumentException('app.build.error.entity_key_required');
        }

        $fqn = self::NAMESPACE_FQN.'\\'.$className;
        $table = 'app_entity_generated_'.Str::tableize($className);

        $repo = $this->em->getRepository(Entity::class);
        $entity = $repo->findOneBy(['className' => $className, 'fqn' => $fqn]);

        $isNew = $entity === null;
        if ($isNew) {
            $entity = new Entity();
            $entity->setClassName($className)
                ->setName($className.'.php')
                ->setToken(Str::generateFieldToken())
                ->setFqn($fqn)
                ->setDataTableName($table)
                ->setDescription((string) ($node['name'] ?? $className))
                ->setCode($className)
                ->setIsCustomized(true);
            // 动态属性（避免 PHP 动态属性弃用）：EPG 父节点 /
            // dynamic property (avoids PHP dynamic-property deprecation): parent EPG node
            $entity->setDynamicProperty('parentAtEPG', $this->ensureNamespaceGroup());

            $dir = $this->projectDir.'/src/Entity/'.self::NAMESPACE_NAME;
            if (!is_dir($dir)) {
                mkdir($dir, 0755, true);
            }
            file_put_contents(
                $dir.'/'.$className.'.php',
                $this->generateFile($fqn, $className, $table, $node['properties'] ?? [])
            );

            $this->em->persist($entity);
            $this->em->flush();
            $this->entityService->convertAndSaveEPG($entity);
        }

        $group = $this->em->getRepository(EntityPropertyGroup::class)->findOneBy([
            'name' => Str::tableize($className).'_base_info',
            'entityToken' => $entity->getToken(),
        ]);

        foreach ($node['properties'] ?? [] as $property) {
            $this->persistProperty($entity, $group, $property, $context['appId'] ?? null);
        }

        $this->em->flush();

        if ($isNew) {
            // 生成并执行迁移 / generate and run migrations
            $this->migrationService->executeMigrationsDiff();
            $this->migrationService->executeMigrationsMigrate();
        }

        $appId = $context['appId'] ?? null;
        if ($appId) {
            $this->appService->attach((string) $appId, 'entity', (string) $entity->getId(), 'main');
        }

        return ['assetType' => 'entity', 'assetId' => (string) $entity->getId()];
    }

    private function ensureNamespaceGroup(): EntityPropertyGroup
    {
        $repo = $this->em->getRepository(EntityPropertyGroup::class);
        $existing = $repo->findOneBy(['name' => self::NAMESPACE_NAME, 'type' => 'namespace']);
        if ($existing !== null) {
            return $existing;
        }

        $group = new EntityPropertyGroup();
        $group->setName(self::NAMESPACE_NAME)->setLabel(self::NAMESPACE_NAME);
        $this->entityService->addFolderByEntity($group, 'namespace');

        return $group;
    }

    private function persistProperty(Entity $entity, ?EntityPropertyGroup $group, array $property, ?string $appId = null): void
    {
        $name = (string) ($property['name'] ?? '');
        if ($name === '') {
            return;
        }

        $repo = $this->em->getRepository(EntityProperty::class);
        if ($repo->findOneBy(['entity' => $entity, 'propertyName' => $name]) !== null) {
            return;
        }

        $type = (string) ($property['type'] ?? 'string');
        $required = (bool) ($property['required'] ?? false);

        $prop = new EntityProperty();
        $prop->setToken(Str::generateFieldToken())
            ->setIsCustomized(true)
            ->setBusinessField(true)
            ->setPropertyName($name)
            ->setComment((string) ($property['label'] ?? $name))
            ->setType($type)
            ->setFieldName(Str::tableize($name))
            ->setNullable(!$required)
            ->setUniqueable((bool) ($property['unique'] ?? false))
            ->setEntity($entity)
            ->setGroup($group);

        $formType = Str::convertFormType($type);
        if ($formType !== null) {
            $prop->setFormType($formType);
        }

        if (\in_array($type, ['string', 'email', 'file', 'select'], true)) {
            $prop->setLength($type === 'select' ? 191 : (int) ($property['length'] ?? 255));
        }
        if ($type === 'decimal') {
            $prop->setDecimalPrecision((int) ($property['precision'] ?? 12));
            $prop->setDecimalScale((int) ($property['scale'] ?? 2));
        }
        if ($type === 'entity' || $type === 'department') {
            $prop->setTargetEntity($this->targetEntity($type, $property));
        }

        $options = [];
        if ($type === 'select') {
            // 优先引用已有选项集；其次由 AI 提供的 optionItems 自动建集；否则回退内联选项。
            // Prefer an existing option set; else auto-create one from optionItems; else inline choices.
            $optionSetCode = (string) ($property['optionSetCode'] ?? '');
            if ('' === $optionSetCode && !empty($property['optionItems']) && \is_array($property['optionItems'])) {
                $code = 'app.'.substr(md5((string) $appId), 0, 8).'.'.Str::tableize($name);
                try {
                    $set = $this->optionSetService->createSet([
                        'code' => $code,
                        'name' => (string) ($property['label'] ?? $name),
                        'namespace' => 'app',
                    ]);
                    $this->optionSetService->saveItems((string) $set->getId(), array_map(static function ($item) {
                        $value = \is_array($item) ? (string) ($item['value'] ?? $item['label'] ?? '') : (string) $item;
                        $label = \is_array($item) ? (string) ($item['label'] ?? $value) : (string) $item;

                        return ['value' => $value, 'label' => $label, 'state' => true];
                    }, array_values($property['optionItems'])));
                    $this->optionSetService->publish((string) $set->getId(), 'build');
                    $optionSetCode = $code;
                } catch (\Throwable) {
                    $optionSetCode = '';
                }
            }
            if ('' !== $optionSetCode) {
                $options['optionSetCode'] = $optionSetCode;
            } elseif (!empty($property['choices']) && \is_array($property['choices'])) {
                $options['choices'] = array_values($property['choices']);
            }
        }
        if ($options !== []) {
            $prop->setFormOptions($options);
        }

        $this->em->persist($prop);
    }

    private function targetEntity(string $type, array $property): string
    {
        if ($type === 'department') {
            return 'App\\Entity\\Organization\\Department';
        }

        return (string) ($property['targetEntity'] ?? '');
    }

    /**
     * 生成实体类文件 / Generate the entity class file.
     */
    private function generateFile(string $fqn, string $className, string $table, array $properties): string
    {
        $namespace = substr($fqn, 0, strrpos($fqn, '\\'));

        $body = '';
        foreach ($properties as $property) {
            $body .= $this->propertyBlock($property);
        }

        $template = <<<'PHP'
<?php

namespace __NAMESPACE__;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 自动生成的业务模型 / Auto-generated business model.
 */
#[ORM\Entity]
#[ORM\Table(name: '__TABLE__')]
#[ORM\HasLifecycleCallbacks]
class __CLASS__
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

__BODY__
    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }
}

PHP;

        return str_replace(
            ['__NAMESPACE__', '__TABLE__', '__CLASS__', '__BODY__'],
            [$namespace, $table, $className, $body],
            $template
        );
    }

    private function propertyBlock(array $property): string
    {
        $name = (string) ($property['name'] ?? '');
        if ($name === '') {
            return '';
        }

        $label = (string) ($property['label'] ?? $name);
        $type = (string) ($property['type'] ?? 'string');
        $studly = str_replace('_', '', ucwords($name, '_'));

        $attr = '';
        $phpType = '?string';
        $default = 'null';
        $returnType = '?string';
        $paramType = '?string';

        switch ($type) {
            case 'text':
                $attr = "#[ORM\\Column(type: 'text', nullable: true)]";
                break;
            case 'integer':
                $phpType = '?int';
                $returnType = '?int';
                $paramType = '?int';
                $attr = "#[ORM\\Column(type: 'integer', nullable: true)]";
                break;
            case 'decimal':
                $precision = (int) ($property['precision'] ?? 12);
                $scale = (int) ($property['scale'] ?? 2);
                $attr = "#[ORM\\Column(type: 'decimal', precision: {$precision}, scale: {$scale}, nullable: true)]";
                break;
            case 'boolean':
                $phpType = 'bool';
                $default = 'false';
                $returnType = 'bool';
                $paramType = 'bool';
                $attr = "#[ORM\\Column(type: 'boolean', options: ['default' => false])]";
                break;
            case 'date':
                $phpType = '?\\DateTimeInterface';
                $returnType = '?\\DateTimeInterface';
                $paramType = '?\\DateTimeInterface';
                $attr = "#[ORM\\Column(type: 'date', nullable: true)]";
                break;
            case 'datetime':
                $phpType = '?\\DateTimeInterface';
                $returnType = '?\\DateTimeInterface';
                $paramType = '?\\DateTimeInterface';
                $attr = "#[ORM\\Column(type: 'datetime', nullable: true)]";
                break;
            case 'entity':
            case 'department':
                $target = $this->targetEntity($type, $property);
                $join = Str::tableize($name).'_id';
                // 单引号 PHP 字符串中仅 \\ 与 \' 是转义，反斜杠无需 addslashes /
                // in single-quoted PHP strings only \\ and \' are escapes, so no addslashes needed
                $attr = "#[ORM\\ManyToOne(targetEntity: '".$target."')]\n    #[ORM\\JoinColumn(name: '{$join}', referencedColumnName: 'id', onDelete: 'SET NULL', nullable: true)]";
                $phpType = '';
                $default = 'null';
                $returnType = '?object';
                $paramType = '';
                break;
            case 'user':
                $phpType = 'array';
                $default = '[]';
                $returnType = 'array';
                $paramType = 'array';
                $attr = "#[ORM\\Column(type: 'json', nullable: true)]";
                break;
            case 'select':
                $attr = "#[ORM\\Column(type: 'string', length: 191, nullable: true)]";
                break;
            case 'email':
            case 'file':
            default:
                $length = (int) ($property['length'] ?? 255);
                $attr = "#[ORM\\Column(type: 'string', length: {$length}, nullable: true)]";
                break;
        }

        $declaration = $phpType === ''
            ? '    private $'.$name.' = null;'
            : '    private '.$phpType.' $'.$name.' = '.$default.';';

        $param = $paramType === '' ? '$'.$name : $paramType.' $'.$name;

        $block = '    /** '.$label." */\n";
        $block .= '    '.$attr."\n";
        $block .= $declaration."\n\n";
        $block .= '    public function get'.$studly.'(): '.$returnType."\n    {\n        return \$this->".$name.";\n    }\n\n";
        $block .= '    public function set'.$studly.'('.$param."): self\n    {\n        \$this->".$name.' = $'.$name.";\n\n        return \$this;\n    }\n\n";

        return $block;
    }
}
