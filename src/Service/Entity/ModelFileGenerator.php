<?php

namespace App\Service\Entity;

use App\Lib\Str;

/**
 * 生成模型类文件 / generated model class file.
 *
 * 纯字符串生成器，供 AI 构建与表单模型发布共用；支持标量/JSON 列以及
 * 一对多 / 多对一关系（明细子表）。不依赖 Doctrine，便于单测。
 * Pure string generator shared by the AI build and the form model publisher.
 * Supports scalar/JSON columns plus one-to-many / many-to-one relations.
 */
final class ModelFileGenerator
{
    /**
     * 生成实体类源码 / generate the entity class source.
     *
     * @param array<int, array<string, mixed>> $properties
     */
    public function generate(string $fqn, string $className, string $table, array $properties): string
    {
        $namespace = substr($fqn, 0, (int) strrpos($fqn, '\\'));

        $body = '';
        $uses = '';
        $init = '';
        foreach ($properties as $property) {
            $body .= $this->propertyBlock($property);

            if ('oneToMany' === ($property['kind'] ?? '')) {
                $uses = "use Doctrine\\Common\\Collections\\ArrayCollection;\nuse Doctrine\\Common\\Collections\\Collection;\n";
                $init .= '        $this->'.$property['name']." = new ArrayCollection();\n";
            }
        }

        $template = <<<'PHP'
<?php

namespace __NAMESPACE__;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;
__USES__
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
__INIT__    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }
}

PHP;

        return str_replace(
            ['__NAMESPACE__', '__TABLE__', '__CLASS__', '__BODY__', '__USES__', '__INIT__'],
            [$namespace, $table, $className, $body, $uses, $init],
            $template
        );
    }

    /**
     * 单个属性/关系声明 / one property or relation block.
     *
     * @param array<string, mixed> $property
     */
    public function propertyBlock(array $property): string
    {
        $name = (string) ($property['name'] ?? '');
        if ('' === $name) {
            return '';
        }

        $kind = (string) ($property['kind'] ?? '');
        if ('manyToOne' === $kind) {
            return $this->manyToOneBlock($name, $property);
        }
        if ('oneToMany' === $kind) {
            return $this->oneToManyBlock($name, $property);
        }

        return $this->scalarBlock($name, $property);
    }

    /**
     * @param array<string, mixed> $property
     */
    private function scalarBlock(string $name, array $property): string
    {
        $label = (string) ($property['label'] ?? $name);
        $type = (string) ($property['type'] ?? 'string');
        $studly = $this->studly($name);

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
            case 'time':
            case 'datetime':
                $phpType = '?\\DateTimeInterface';
                $returnType = '?\\DateTimeInterface';
                $paramType = '?\\DateTimeInterface';
                $attr = "#[ORM\\Column(type: '".$type."', nullable: true)]";
                break;
            case 'json':
                $phpType = 'array';
                $default = '[]';
                $returnType = 'array';
                $paramType = 'array';
                $attr = "#[ORM\\Column(type: 'json', nullable: true)]";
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

        $declaration = '' === $phpType
            ? '    private $'.$name.' = null;'
            : '    private '.$phpType.' $'.$name.' = '.$default.';';

        $param = '' === $paramType ? '$'.$name : $paramType.' $'.$name;

        $block = '    /** '.$label." */\n";
        $block .= '    '.$attr."\n";
        $block .= $declaration."\n\n";
        $block .= '    public function get'.$studly.'(): '.$returnType."\n    {\n        return \$this->".$name.";\n    }\n\n";
        $block .= '    public function set'.$studly.'('.$param."): self\n    {\n        \$this->".$name.' = $'.$name.";\n\n        return \$this;\n    }\n\n";

        return $block;
    }

    /**
     * @param array<string, mixed> $property
     */
    private function manyToOneBlock(string $name, array $property): string
    {
        $label = (string) ($property['label'] ?? $name);
        $target = (string) ($property['targetEntity'] ?? '');
        $inversedBy = (string) ($property['inversedBy'] ?? '');
        $join = Str::tableize($name).'_id';
        $studly = $this->studly($name);

        $attr = "#[ORM\\ManyToOne(targetEntity: '".$target."'"
            .('' !== $inversedBy ? ", inversedBy: '".$inversedBy."'" : '')
            .")]\n    #[ORM\\JoinColumn(name: '{$join}', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: true)]";

        $block = '    /** '.$label." */\n";
        $block .= '    '.$attr."\n";
        $block .= '    private $'.$name.' = null;'."\n\n";
        $block .= '    public function get'.$studly.'(): ?object'."\n    {\n        return \$this->".$name.";\n    }\n\n";
        $block .= '    public function set'.$studly.'(?object $'.$name."): self\n    {\n        \$this->".$name.' = $'.$name.";\n\n        return \$this;\n    }\n\n";

        return $block;
    }

    /**
     * @param array<string, mixed> $property
     */
    private function oneToManyBlock(string $name, array $property): string
    {
        $label = (string) ($property['label'] ?? $name);
        $target = (string) ($property['targetEntity'] ?? '');
        $mappedBy = (string) ($property['mappedBy'] ?? 'parent');
        $studly = $this->studly($name);
        $targetStudly = $this->studly($mappedBy);

        $block = '    /** '.$label." */\n";
        $block .= "    #[ORM\\OneToMany(targetEntity: '".$target."', mappedBy: '".$mappedBy."', cascade: ['persist', 'remove'], orphanRemoval: true)]\n";
        $block .= '    private Collection $'.$name.';'."\n\n";
        $block .= '    /** @return Collection<int, '.$target.'> */'."\n";
        $block .= '    public function get'.$studly.'(): Collection'."\n    {\n        return \$this->".$name.";\n    }\n\n";
        $block .= '    public function add'.$studly.'(\\'.$target.' $item): self'."\n    {\n";
        $block .= '        if (!$this->'.$name.'->contains($item)) {'."\n";
        $block .= '            $this->'.$name.'->add($item);'."\n";
        $block .= '            $item->set'.$targetStudly.'($this);'."\n";
        $block .= "        }\n\n        return \$this;\n    }\n\n";
        $block .= '    public function remove'.$studly.'(\\'.$target.' $item): self'."\n    {\n";
        $block .= '        if ($this->'.$name.'->removeElement($item) && $item->get'.$targetStudly.'() === $this) {'."\n";
        $block .= '            $item->set'.$targetStudly.'(null);'."\n";
        $block .= "        }\n\n        return \$this;\n    }\n\n";

        return $block;
    }

    /**
     * 关联目标类 / association target class.
     *
     * @param array<string, mixed> $property
     */
    public function targetEntity(string $type, array $property): string
    {
        if ('department' === $type) {
            return 'App\\Entity\\Organization\\Department';
        }

        return (string) ($property['targetEntity'] ?? '');
    }

    private function studly(string $name): string
    {
        return str_replace('_', '', ucwords($name, '_'));
    }
}
