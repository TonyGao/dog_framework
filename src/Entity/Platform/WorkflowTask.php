<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 流程待办 / Workflow task.
 *
 * status: pending | done | canceled
 */
#[ORM\Table(name: 'platform_workflow_task')]
#[ORM\Entity]
#[ORM\Index(name: 'workflow_task_assignee_idx', columns: ['assignee_id', 'status'])]
#[ORM\HasLifecycleCallbacks]
class WorkflowTask
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: WorkflowInstance::class)]
    #[ORM\JoinColumn(name: 'instance_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private ?WorkflowInstance $instance = null;

    #[ORM\Column(name: 'node_key', length: 64)]
    private string $nodeKey = '';

    /** 命中的节点内分支 / matched in-node route key */
    #[ORM\Column(name: 'route_key', length: 64, nullable: true)]
    private ?string $routeKey = null;

    #[ORM\Column(name: 'assignee_type', length: 20, nullable: true)]
    private ?string $assigneeType = null;

    #[ORM\Column(name: 'assignee_id', length: 64, nullable: true)]
    private ?string $assigneeId = null;

    #[ORM\Column(length: 20, options: ['default' => 'pending'])]
    private string $action = 'pending';

    #[ORM\Column(type: 'text', nullable: true)]
    private ?string $comment = null;

    #[ORM\Column(name: 'acted_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $actedAt = null;

    #[ORM\Column(length: 20, options: ['default' => 'pending'])]
    private string $status = 'pending';

    /** 最近催办时间 / last reminder time */
    #[ORM\Column(name: 'reminded_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $remindedAt = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function getInstance(): ?WorkflowInstance
    {
        return $this->instance;
    }

    public function setInstance(?WorkflowInstance $instance): self
    {
        $this->instance = $instance;

        return $this;
    }

    public function getNodeKey(): string
    {
        return $this->nodeKey;
    }

    public function setNodeKey(string $nodeKey): self
    {
        $this->nodeKey = $nodeKey;

        return $this;
    }

    public function getRouteKey(): ?string
    {
        return $this->routeKey;
    }

    public function setRouteKey(?string $routeKey): self
    {
        $this->routeKey = $routeKey;

        return $this;
    }

    public function getAssigneeType(): ?string
    {
        return $this->assigneeType;
    }

    public function setAssigneeType(?string $assigneeType): self
    {
        $this->assigneeType = $assigneeType;

        return $this;
    }

    public function getAssigneeId(): ?string
    {
        return $this->assigneeId;
    }

    public function setAssigneeId(?string $assigneeId): self
    {
        $this->assigneeId = $assigneeId;

        return $this;
    }

    public function getAction(): string
    {
        return $this->action;
    }

    public function setAction(string $action): self
    {
        $this->action = $action;

        return $this;
    }

    public function getComment(): ?string
    {
        return $this->comment;
    }

    public function setComment(?string $comment): self
    {
        $this->comment = $comment;

        return $this;
    }

    public function getActedAt(): ?\DateTimeInterface
    {
        return $this->actedAt;
    }

    public function setActedAt(?\DateTimeInterface $actedAt): self
    {
        $this->actedAt = $actedAt;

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

    public function getRemindedAt(): ?\DateTimeInterface
    {
        return $this->remindedAt;
    }

    public function setRemindedAt(?\DateTimeInterface $remindedAt): self
    {
        $this->remindedAt = $remindedAt;

        return $this;
    }
}
