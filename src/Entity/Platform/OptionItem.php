<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 选项项 / 字典项 / Option item.
 *
 * 草稿工作区；value 为规范化后的规范值，业务数据存储该值。
 * Draft workspace; `value` is the canonical string stored by business data.
 */
#[ORM\Table(name: 'platform_option_item')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
#[ORM\UniqueConstraint(name: 'uniq_option_item_value', columns: ['set_id', 'value'])]
class OptionItem
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: OptionSet::class, inversedBy: 'items')]
    #[ORM\JoinColumn(name: 'set_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
    private ?OptionSet $set = null;

    #[ORM\ManyToOne(targetEntity: OptionItem::class)]
    #[ORM\JoinColumn(name: 'parent_id', referencedColumnName: 'id', nullable: true, onDelete: 'CASCADE')]
    private ?OptionItem $parent = null;

    #[ORM\Column(length: 255)]
    private string $value = '';

    #[ORM\Column(name: 'value_type', length: 20)]
    private string $valueType = 'string';

    #[ORM\Column(name: 'typed_value', type: 'json', nullable: true)]
    private ?array $typedValue = null;

    #[ORM\Column(length: 128)]
    private string $label = '';

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $labels = null;

    #[ORM\Column(type: 'integer', options: ['default' => 0])]
    private int $level = 0;

    #[ORM\Column(length: 512, nullable: true)]
    private ?string $path = null;

    #[ORM\Column(length: 20, nullable: true)]
    private ?string $color = null;

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $icon = null;

    #[ORM\Column(name: 'sort_order', type: 'integer', options: ['default' => 0])]
    private int $sortOrder = 0;

    #[ORM\Column(type: 'boolean', options: ['default' => true])]
    private bool $state = true;

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $extra = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getSet(): ?OptionSet
    {
        return $this->set;
    }

    public function setSet(?OptionSet $set): self
    {
        $this->set = $set;

        return $this;
    }

    public function getParent(): ?OptionItem
    {
        return $this->parent;
    }

    public function setParent(?OptionItem $parent): self
    {
        $this->parent = $parent;

        return $this;
    }

    public function getValue(): string
    {
        return $this->value;
    }

    public function setValue(string $value): self
    {
        $this->value = $value;

        return $this;
    }

    public function getValueType(): string
    {
        return $this->valueType;
    }

    public function setValueType(string $valueType): self
    {
        $this->valueType = $valueType;

        return $this;
    }

    public function getTypedValue(): ?array
    {
        return $this->typedValue;
    }

    public function setTypedValue(?array $typedValue): self
    {
        $this->typedValue = $typedValue;

        return $this;
    }

    public function getLabel(): string
    {
        return $this->label;
    }

    public function setLabel(string $label): self
    {
        $this->label = $label;

        return $this;
    }

    public function getLabels(): ?array
    {
        return $this->labels;
    }

    public function setLabels(?array $labels): self
    {
        $this->labels = $labels;

        return $this;
    }

    public function getLevel(): int
    {
        return $this->level;
    }

    public function setLevel(int $level): self
    {
        $this->level = $level;

        return $this;
    }

    public function getPath(): ?string
    {
        return $this->path;
    }

    public function setPath(?string $path): self
    {
        $this->path = $path;

        return $this;
    }

    public function getColor(): ?string
    {
        return $this->color;
    }

    public function setColor(?string $color): self
    {
        $this->color = $color;

        return $this;
    }

    public function getIcon(): ?string
    {
        return $this->icon;
    }

    public function setIcon(?string $icon): self
    {
        $this->icon = $icon;

        return $this;
    }

    public function getSortOrder(): int
    {
        return $this->sortOrder;
    }

    public function setSortOrder(int $sortOrder): self
    {
        $this->sortOrder = $sortOrder;

        return $this;
    }

    public function isState(): bool
    {
        return $this->state;
    }

    public function setState(bool $state): self
    {
        $this->state = $state;

        return $this;
    }

    public function getExtra(): ?array
    {
        return $this->extra;
    }

    public function setExtra(?array $extra): self
    {
        $this->extra = $extra;

        return $this;
    }
}
