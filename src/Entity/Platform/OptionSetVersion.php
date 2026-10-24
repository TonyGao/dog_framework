<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 选项集发布版本（不可变快照）/ Option set published version (immutable snapshot).
 *
 * 发布后消费方（表单/应用/流程）可锁定版本，历史渲染与回显不受后续维护影响。
 * Published immutable snapshot referenced by pinned consumers so history stays stable.
 */
#[ORM\Table(name: 'platform_option_set_version')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
#[ORM\UniqueConstraint(name: 'uniq_option_set_version', columns: ['set_id', 'version'])]
class OptionSetVersion
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: OptionSet::class)]
    #[ORM\JoinColumn(name: 'set_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
    private ?OptionSet $set = null;

    #[ORM\Column(type: 'integer')]
    private int $version = 1;

    #[ORM\Column(name: 'value_type', length: 20)]
    private string $valueType = 'string';

    #[ORM\Column(name: 'value_config', type: 'json', nullable: true)]
    private ?array $valueConfig = null;

    #[ORM\Column(type: 'boolean', options: ['default' => false])]
    private bool $cascade = false;

    #[ORM\Column(type: 'json')]
    private array $snapshot = [];

    #[ORM\Column(length: 64)]
    private string $checksum = '';

    #[ORM\Column(length: 20, options: ['default' => 'published'])]
    private string $status = 'published';

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $note = null;

    #[ORM\Column(name: 'published_at', type: 'datetime')]
    private \DateTimeInterface $publishedAt;

    #[ORM\Column(name: 'published_by', length: 64, nullable: true)]
    private ?string $publishedBy = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
        $this->publishedAt = new \DateTime('now', new \DateTimeZone('UTC'));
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

    public function getVersion(): int
    {
        return $this->version;
    }

    public function setVersion(int $version): self
    {
        $this->version = $version;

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

    public function isCascade(): bool
    {
        return $this->cascade;
    }

    public function setCascade(bool $cascade): self
    {
        $this->cascade = $cascade;

        return $this;
    }

    public function getSnapshot(): array
    {
        return $this->snapshot;
    }

    public function setSnapshot(array $snapshot): self
    {
        $this->snapshot = $snapshot;

        return $this;
    }

    public function getChecksum(): string
    {
        return $this->checksum;
    }

    public function setChecksum(string $checksum): self
    {
        $this->checksum = $checksum;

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

    public function getNote(): ?string
    {
        return $this->note;
    }

    public function setNote(?string $note): self
    {
        $this->note = $note;

        return $this;
    }

    public function getPublishedAt(): \DateTimeInterface
    {
        return $this->publishedAt;
    }

    public function setPublishedAt(\DateTimeInterface $publishedAt): self
    {
        $this->publishedAt = $publishedAt;

        return $this;
    }

    public function getPublishedBy(): ?string
    {
        return $this->publishedBy;
    }

    public function setPublishedBy(?string $publishedBy): self
    {
        $this->publishedBy = $publishedBy;

        return $this;
    }
}
