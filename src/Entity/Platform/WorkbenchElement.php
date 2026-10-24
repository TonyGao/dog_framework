<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 工作台元素 / Workbench element.
 *
 * kind: todo | my_submissions | announcement | shortcut | datagrid | chart | kpi
 */
#[ORM\Table(name: 'platform_workbench_element')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class WorkbenchElement
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: Workbench::class)]
    #[ORM\JoinColumn(name: 'workbench_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private ?Workbench $workbench = null;

    #[ORM\Column(length: 30)]
    private string $kind = 'todo';

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $title = null;

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $config = null;

    #[ORM\Column(name: 'sort_order', type: 'integer', nullable: true)]
    private ?int $sortOrder = null;

    #[ORM\Column(name: 'col_span', type: 'integer', nullable: true)]
    private ?int $colSpan = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getWorkbench(): ?Workbench
    {
        return $this->workbench;
    }

    public function setWorkbench(?Workbench $workbench): self
    {
        $this->workbench = $workbench;

        return $this;
    }

    public function getKind(): string
    {
        return $this->kind;
    }

    public function setKind(string $kind): self
    {
        $this->kind = $kind;

        return $this;
    }

    public function getTitle(): ?string
    {
        return $this->title;
    }

    public function setTitle(?string $title): self
    {
        $this->title = $title;

        return $this;
    }

    public function getConfig(): ?array
    {
        return $this->config;
    }

    public function setConfig(?array $config): self
    {
        $this->config = $config;

        return $this;
    }

    public function getSortOrder(): ?int
    {
        return $this->sortOrder;
    }

    public function setSortOrder(?int $sortOrder): self
    {
        $this->sortOrder = $sortOrder;

        return $this;
    }

    public function getColSpan(): ?int
    {
        return $this->colSpan;
    }

    public function setColSpan(?int $colSpan): self
    {
        $this->colSpan = $colSpan;

        return $this;
    }
}
