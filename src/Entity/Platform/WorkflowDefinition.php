<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 流程定义 / Workflow definition.
 *
 * spec 为流程 DSL（节点/条件/处理人），绑定一个表单视图。
 * The workflow DSL (nodes/conditions/assignees) bound to a form view.
 */
#[ORM\Table(name: 'platform_workflow')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class WorkflowDefinition
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\Column(length: 64)]
    private string $name = '';

    /** 流程 DSL / Workflow DSL */
    #[ORM\Column(type: 'json')]
    private array $spec = [];

    #[ORM\ManyToOne(targetEntity: View::class)]
    #[ORM\JoinColumn(name: 'form_view_id', referencedColumnName: 'id', onDelete: 'SET NULL', nullable: true)]
    private ?View $formView = null;

    #[ORM\ManyToOne(targetEntity: Entity::class)]
    #[ORM\JoinColumn(name: 'entity_id', referencedColumnName: 'id', onDelete: 'SET NULL', nullable: true)]
    private ?Entity $entity = null;

    #[ORM\ManyToOne(targetEntity: App::class)]
    #[ORM\JoinColumn(name: 'app_id', referencedColumnName: 'id', onDelete: 'SET NULL', nullable: true)]
    private ?App $app = null;

    #[ORM\Column(type: 'integer', options: ['default' => 1])]
    private int $version = 1;

    #[ORM\Column(type: 'boolean', options: ['default' => true])]
    private bool $enabled = true;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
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

    public function getSpec(): array
    {
        return $this->spec;
    }

    public function setSpec(array $spec): self
    {
        $this->spec = $spec;

        return $this;
    }

    public function getFormView(): ?View
    {
        return $this->formView;
    }

    public function setFormView(?View $formView): self
    {
        $this->formView = $formView;

        return $this;
    }

    public function getEntity(): ?Entity
    {
        return $this->entity;
    }

    public function setEntity(?Entity $entity): self
    {
        $this->entity = $entity;

        return $this;
    }

    public function getApp(): ?App
    {
        return $this->app;
    }

    public function setApp(?App $app): self
    {
        $this->app = $app;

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

    public function isEnabled(): bool
    {
        return $this->enabled;
    }

    public function setEnabled(bool $enabled): self
    {
        $this->enabled = $enabled;

        return $this;
    }
}
