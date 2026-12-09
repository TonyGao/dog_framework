<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 选项集目录 / option-set folder.
 *
 * 命名空间下的可嵌套目录，用来组织大量选项集；选项集通过 folder 关联到目录。
 * A nestable folder under a namespace, used to organise large numbers of option sets.
 */
#[ORM\Table(name: 'platform_option_folder')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class OptionFolder
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\Column(length: 32)]
    private string $namespace = 'sys';

    #[ORM\Column(length: 128)]
    private string $name = '';

    #[ORM\ManyToOne(targetEntity: self::class, inversedBy: 'children')]
    #[ORM\JoinColumn(name: 'parent_id', nullable: true, onDelete: 'SET NULL')]
    private ?self $parent = null;

    /** @var Collection<int,OptionFolder> */
    #[ORM\OneToMany(targetEntity: self::class, mappedBy: 'parent')]
    #[ORM\OrderBy(['orderNum' => 'ASC'])]
    private Collection $children;

    /** @var Collection<int,OptionSet> */
    #[ORM\OneToMany(targetEntity: OptionSet::class, mappedBy: 'folder')]
    private Collection $sets;

    public function __construct()
    {
        $this->id = Uuid::v4();
        $this->children = new ArrayCollection();
        $this->sets = new ArrayCollection();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getNamespace(): string
    {
        return $this->namespace;
    }

    public function setNamespace(string $namespace): self
    {
        $this->namespace = $namespace;

        return $this;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): self
    {
        $this->name = $name;

        return $this;
    }

    public function getParent(): ?self
    {
        return $this->parent;
    }

    public function setParent(?self $parent): self
    {
        $this->parent = $parent;

        return $this;
    }

    /** @return Collection<int,OptionFolder> */
    public function getChildren(): Collection
    {
        return $this->children;
    }

    /** @return Collection<int,OptionSet> */
    public function getSets(): Collection
    {
        return $this->sets;
    }
}
