<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 视图字段版本快照 / View field version snapshot.
 *
 * 每个视图版本冻结一份字段全量快照（类型/标签/校验/选项/默认值），
 * 运行期按实例钉住的版本读取，避免新版本编辑污染老版本。
 * One immutable field snapshot per view version so a new version cannot
 * change how older versions render and validate.
 */
#[ORM\Entity]
#[ORM\Table(name: 'platform_view_field_version')]
#[ORM\UniqueConstraint(name: 'uniq_view_field_version', columns: ['view_id', 'version'])]
#[ORM\HasLifecycleCallbacks]
class ViewFieldVersion
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: View::class)]
    #[ORM\JoinColumn(name: 'view_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
    private ?View $view = null;

    /** 版本号，如 1_0 / 1_1 */
    #[ORM\Column(type: 'string', length: 32)]
    private string $version = '';

    /** 字段全量快照 / full field snapshot */
    #[ORM\Column(type: 'json', nullable: true)]
    private $snapshot = [];

    /** 快照校验和（规范化后 sha256）/ checksum of the normalized snapshot */
    #[ORM\Column(type: 'string', length: 64, nullable: true)]
    private ?string $checksum = null;

    /** 是否已冻结（发布/切版后拒绝改写）/ frozen snapshots refuse writes */
    #[ORM\Column(type: 'boolean', options: ['default' => false])]
    private bool $frozen = false;

    /** 是否由迁移/首次访问播种 / seeded from the working set */
    #[ORM\Column(type: 'boolean', options: ['default' => false])]
    private bool $seeded = false;

    #[ORM\Column(name: 'frozen_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $frozenAt = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getView(): ?View
    {
        return $this->view;
    }

    public function setView(?View $view): self
    {
        $this->view = $view;

        return $this;
    }

    public function getVersion(): string
    {
        return $this->version;
    }

    public function setVersion(string $version): self
    {
        $this->version = $version;

        return $this;
    }

    public function getSnapshot(): array
    {
        return \is_array($this->snapshot) ? $this->snapshot : [];
    }

    public function setSnapshot(array $snapshot): self
    {
        $this->snapshot = $snapshot;

        return $this;
    }

    public function getChecksum(): ?string
    {
        return $this->checksum;
    }

    public function setChecksum(?string $checksum): self
    {
        $this->checksum = $checksum;

        return $this;
    }

    public function isFrozen(): bool
    {
        return $this->frozen;
    }

    public function setFrozen(bool $frozen): self
    {
        $this->frozen = $frozen;
        $this->frozenAt = $frozen ? new \DateTime() : null;

        return $this;
    }

    public function isSeeded(): bool
    {
        return $this->seeded;
    }

    public function setSeeded(bool $seeded): self
    {
        $this->seeded = $seeded;

        return $this;
    }

    public function getFrozenAt(): ?\DateTimeInterface
    {
        return $this->frozenAt;
    }
}
