<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 流程节点 / Workflow node.
 *
 * type: start | approval | condition | cc | parallel | end
 */
#[ORM\Table(name: 'platform_workflow_node')]
#[ORM\Entity]
#[ORM\UniqueConstraint(name: 'workflow_node_unique', columns: ['workflow_id', 'node_key'])]
#[ORM\HasLifecycleCallbacks]
class WorkflowNode
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: WorkflowDefinition::class)]
    #[ORM\JoinColumn(name: 'workflow_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private ?WorkflowDefinition $workflow = null;

    #[ORM\Column(name: 'node_key', length: 64)]
    private string $nodeKey = '';

    #[ORM\Column(length: 20)]
    private string $type = 'approval';

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $name = null;

    /** 处理人规则 / assignee rule */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $assignee = null;

    /**
     * 节点内办理人分支 / in-node assignee routes.
     * [{ key, name, condition, assignee, sign }]
     */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $routes = null;

    /** 无分支命中时的兜底处理人 / fallback assignee when no route matches */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $fallback = null;

    /**
     * 节点出口 / node exits.
     * [{ key, name, condition, target, reject, actions }]（末位可为无条件默认出口）
     */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $exits = null;

    #[ORM\Column(name: 'condition_expr', type: 'text', nullable: true)]
    private ?string $conditionExpr = null;

    /** 字段级权限 / field permissions */
    #[ORM\Column(name: 'field_perm', type: 'json', nullable: true)]
    private ?array $fieldPerm = null;

    #[ORM\Column(name: 'timeout_hours', type: 'integer', nullable: true)]
    private ?int $timeoutHours = null;

    #[ORM\Column(name: 'sort_order', type: 'integer', nullable: true)]
    private ?int $sortOrder = null;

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

    public function getNodeKey(): string
    {
        return $this->nodeKey;
    }

    public function setNodeKey(string $nodeKey): self
    {
        $this->nodeKey = $nodeKey;

        return $this;
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function setType(string $type): self
    {
        $this->type = $type;

        return $this;
    }

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): self
    {
        $this->name = $name;

        return $this;
    }

    public function getAssignee(): ?array
    {
        return $this->assignee;
    }

    public function setAssignee(?array $assignee): self
    {
        $this->assignee = $assignee;

        return $this;
    }

    public function getRoutes(): ?array
    {
        return $this->routes;
    }

    public function setRoutes(?array $routes): self
    {
        $this->routes = $routes;

        return $this;
    }

    public function getFallback(): ?array
    {
        return $this->fallback;
    }

    public function setFallback(?array $fallback): self
    {
        $this->fallback = $fallback;

        return $this;
    }

    public function getExits(): ?array
    {
        return $this->exits;
    }

    public function setExits(?array $exits): self
    {
        $this->exits = $exits;

        return $this;
    }

    public function getConditionExpr(): ?string
    {
        return $this->conditionExpr;
    }

    public function setConditionExpr(?string $conditionExpr): self
    {
        $this->conditionExpr = $conditionExpr;

        return $this;
    }

    public function getFieldPerm(): ?array
    {
        return $this->fieldPerm;
    }

    public function setFieldPerm(?array $fieldPerm): self
    {
        $this->fieldPerm = $fieldPerm;

        return $this;
    }

    public function getTimeoutHours(): ?int
    {
        return $this->timeoutHours;
    }

    public function setTimeoutHours(?int $timeoutHours): self
    {
        $this->timeoutHours = $timeoutHours;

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
}
