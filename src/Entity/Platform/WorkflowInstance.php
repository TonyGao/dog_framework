<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 流程实例 / Workflow instance.
 *
 * status: draft | running | approved | rejected | canceled
 */
#[ORM\Table(name: 'platform_workflow_instance')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class WorkflowInstance
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: WorkflowDefinition::class)]
    #[ORM\JoinColumn(name: 'workflow_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private ?WorkflowDefinition $workflow = null;

    #[ORM\Column(name: 'business_entity', length: 100, nullable: true)]
    private ?string $businessEntity = null;

    #[ORM\Column(name: 'business_id', length: 64, nullable: true)]
    private ?string $businessId = null;

    #[ORM\Column(name: 'current_node_key', length: 64, nullable: true)]
    private ?string $currentNodeKey = null;

    /** 发起时锁定的流程版本 / workflow version pinned at start */
    #[ORM\Column(name: 'workflow_version', type: 'integer', nullable: true)]
    private ?int $workflowVersion = null;

    /** 当前节点命中的内部分支 / matched in-node route key */
    #[ORM\Column(name: 'current_route_key', length: 64, nullable: true)]
    private ?string $currentRouteKey = null;

    /** 活动令牌（并行分支）/ active tokens for parallel branches: [{nodeKey, routeKey, resubmit}] */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $active = null;

    /** 汇聚到达计数 / arrival counts for join nodes: {nodeKey: count} */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $arrivals = null;

    #[ORM\Column(length: 20, options: ['default' => 'draft'])]
    private string $status = 'draft';

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $data = null;

    #[ORM\Column(name: 'started_by', type: 'uuid', nullable: true)]
    private $startedBy = null;

    #[ORM\Column(name: 'started_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $startedAt = null;

    #[ORM\Column(name: 'finished_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $finishedAt = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getWorkflow(): ?WorkflowDefinition
    {
        return $this->workflow;
    }

    public function setWorkflow(?WorkflowDefinition $workflow): self
    {
        $this->workflow = $workflow;

        return $this;
    }

    public function getBusinessEntity(): ?string
    {
        return $this->businessEntity;
    }

    public function setBusinessEntity(?string $businessEntity): self
    {
        $this->businessEntity = $businessEntity;

        return $this;
    }

    public function getBusinessId(): ?string
    {
        return $this->businessId;
    }

    public function setBusinessId(?string $businessId): self
    {
        $this->businessId = $businessId;

        return $this;
    }

    public function getCurrentNodeKey(): ?string
    {
        return $this->currentNodeKey;
    }

    public function setCurrentNodeKey(?string $currentNodeKey): self
    {
        $this->currentNodeKey = $currentNodeKey;

        return $this;
    }

    public function getWorkflowVersion(): ?int
    {
        return $this->workflowVersion;
    }

    public function setWorkflowVersion(?int $workflowVersion): self
    {
        $this->workflowVersion = $workflowVersion;

        return $this;
    }

    public function getCurrentRouteKey(): ?string
    {
        return $this->currentRouteKey;
    }

    public function setCurrentRouteKey(?string $currentRouteKey): self
    {
        $this->currentRouteKey = $currentRouteKey;

        return $this;
    }

    public function getActive(): ?array
    {
        return $this->active;
    }

    public function setActive(?array $active): self
    {
        $this->active = $active;

        return $this;
    }

    public function getArrivals(): ?array
    {
        return $this->arrivals;
    }

    public function setArrivals(?array $arrivals): self
    {
        $this->arrivals = $arrivals;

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

    public function getData(): ?array
    {
        return $this->data;
    }

    public function setData(?array $data): self
    {
        $this->data = $data;

        return $this;
    }

    public function getStartedBy()
    {
        return $this->startedBy;
    }

    public function setStartedBy($startedBy): self
    {
        $this->startedBy = $startedBy;

        return $this;
    }

    public function getStartedAt(): ?\DateTimeInterface
    {
        return $this->startedAt;
    }

    public function setStartedAt(?\DateTimeInterface $startedAt): self
    {
        $this->startedAt = $startedAt;

        return $this;
    }

    public function getFinishedAt(): ?\DateTimeInterface
    {
        return $this->finishedAt;
    }

    public function setFinishedAt(?\DateTimeInterface $finishedAt): self
    {
        $this->finishedAt = $finishedAt;

        return $this;
    }
}
