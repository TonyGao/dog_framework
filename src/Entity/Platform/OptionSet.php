<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 选项集 / 字典类型 / Option set (data dictionary).
 *
 * 一组同类选项，用 code 稳定引用；本表的 items 为草稿工作区，发布快照见 OptionSetVersion。
 * A group of options referenced by a stable code; items are the draft workspace,
 * published snapshots live in OptionSetVersion.
 */
#[ORM\Table(name: 'platform_option_set')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
#[ORM\UniqueConstraint(name: 'uniq_option_set_code', columns: ['code'])]
class OptionSet
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\Column(length: 128)]
    private string $code = '';

    #[ORM\Column(length: 128)]
    private string $name = '';

    #[ORM\Column(length: 32)]
    private string $namespace = 'sys';

    #[ORM\Column(length: 20)]
    private string $scope = 'system';

    #[ORM\Column(type: 'boolean', options: ['default' => false])]
    private bool $isSystem = false;

    #[ORM\Column(type: 'boolean', options: ['default' => false])]
    private bool $cascade = false;

    #[ORM\Column(name: 'value_type', length: 20)]
    private string $valueType = 'string';

    #[ORM\Column(name: 'value_config', type: 'json', nullable: true)]
    private ?array $valueConfig = null;

    #[ORM\Column(type: 'text', nullable: true)]
    private ?string $description = null;

    #[ORM\Column(type: 'boolean', options: ['default' => true])]
    private bool $state = true;

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $extra = null;

    #[ORM\Column(name: 'current_version', type: 'integer', nullable: true)]
    private ?int $currentVersion = null;

    #[ORM\Column(name: 'draft_rev', type: 'integer', options: ['default' => 0])]
    private int $draftRev = 0;

    #[ORM\Column(name: 'published_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $publishedAt = null;

    #[ORM\Column(length: 20, options: ['default' => 'draft'])]
    private string $status = 'draft';

    #[ORM\ManyToOne(targetEntity: OptionFolder::class, inversedBy: 'sets')]
    #[ORM\JoinColumn(name: 'folder_id', nullable: true, onDelete: 'SET NULL')]
    private ?OptionFolder $folder = null;

    /** @var Collection<int,OptionItem> */
    #[ORM\OneToMany(targetEntity: OptionItem::class, mappedBy: 'set', cascade: ['persist', 'remove'], orphanRemoval: true)]
    #[ORM\OrderBy(['sortOrder' => 'ASC'])]
    private Collection $items;

    public function __construct()
    {
        $this->id = Uuid::v4();
        $this->items = new ArrayCollection();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getCode(): string
    {
        return $this->code;
    }

    public function setCode(string $code): self
    {
        $this->code = $code;

        return $this;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getFolder(): ?OptionFolder
    {
        return $this->folder;
    }

    public function setFolder(?OptionFolder $folder): self
    {
        $this->folder = $folder;

        return $this;
    }

    public function setName(string $name): self
    {
        $this->name = $name;

        return $this;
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

    public function getScope(): string
    {
        return $this->scope;
    }

    public function setScope(string $scope): self
    {
        $this->scope = $scope;

        return $this;
    }

    public function isSystem(): bool
    {
        return $this->isSystem;
    }

    public function setIsSystem(bool $isSystem): self
    {
        $this->isSystem = $isSystem;

        return $this;
    }

    public function isCascade(): bool
    {
        return $this->cascade;
    }

    public function setCascade(bool $cascade): self
    {
        $this->cascade = $cascade;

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

    public function getValueConfig(): ?array
    {
        return $this->valueConfig;
    }

    public function setValueConfig(?array $valueConfig): self
    {
        $this->valueConfig = $valueConfig;

        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): self
    {
        $this->description = $description;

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

    public function getCurrentVersion(): ?int
    {
        return $this->currentVersion;
    }

    public function setCurrentVersion(?int $currentVersion): self
    {
        $this->currentVersion = $currentVersion;

        return $this;
    }

    public function getDraftRev(): int
    {
        return $this->draftRev;
    }

    public function setDraftRev(int $draftRev): self
    {
        $this->draftRev = $draftRev;

        return $this;
    }

    public function getPublishedAt(): ?\DateTimeInterface
    {
        return $this->publishedAt;
    }

    public function setPublishedAt(?\DateTimeInterface $publishedAt): self
    {
        $this->publishedAt = $publishedAt;

        return $this;
    }

    public function getStatus(): string
    {
        return $this->status;
    }

    public function setStatus(string $status): self
    {
        $this->status = $status;

        return $this;
    }

    /** @return Collection<int,OptionItem> */
    public function getItems(): Collection
    {
        return $this->items;
    }

    public function addItem(OptionItem $item): self
    {
        if (!$this->items->contains($item)) {
            $this->items->add($item);
            $item->setSet($this);
        }

        return $this;
    }
}
