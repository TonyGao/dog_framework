<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 应用资源关联 / Application resource link.
 *
 * 把某个资产（数据模型/表单/页面/列表/流程/工作台/菜单/任务）挂到应用上。
 * Links an asset (entity/view/datagrid/workflow/workbench/menu/task) to an app.
 */
#[ORM\Table(name: 'platform_app_resource')]
#[ORM\Entity]
#[ORM\UniqueConstraint(name: 'app_resource_unique', columns: ['app_id', 'asset_type', 'asset_id'])]
#[ORM\HasLifecycleCallbacks]
class AppResource
{
    use CommonTrait;

    /** 资产类型常量 / Asset type constants */
    public const TYPE_ENTITY = 'entity';
    public const TYPE_VIEW = 'view';
    public const TYPE_DATAGRID = 'datagrid';
    public const TYPE_WORKFLOW = 'workflow';
    public const TYPE_WORKBENCH = 'workbench';
    public const TYPE_MENU = 'menu';
    public const TYPE_TASK = 'task';

    /** 资源角色常量 / Resource role constants */
    public const ROLE_MAIN = 'main';
    public const ROLE_FORM = 'form';
    public const ROLE_LIST = 'list';
    public const ROLE_DETAIL = 'detail';
    public const ROLE_FLOW = 'flow';

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: App::class)]
    #[ORM\JoinColumn(name: 'app_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private $app;

    /** entity | view | datagrid | workflow | workbench | menu | task */
    #[ORM\Column(name: 'asset_type', length: 20)]
    private string $assetType = '';

    #[ORM\Column(name: 'asset_id', length: 64)]
    private string $assetId = '';

    /** main | form | list | detail | flow | null */
    #[ORM\Column(length: 20, nullable: true)]
    private ?string $role = null;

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

    public function getApp(): ?App
    {
        return $this->app;
    }

    public function setApp(?App $app): self
    {
        $this->app = $app;

        return $this;
    }

    public function getAssetType(): string
    {
        return $this->assetType;
    }

    public function setAssetType(string $assetType): self
    {
        $this->assetType = $assetType;

        return $this;
    }

    public function getAssetId(): string
    {
        return $this->assetId;
    }

    public function setAssetId(string $assetId): self
    {
        $this->assetId = $assetId;

        return $this;
    }

    public function getRole(): ?string
    {
        return $this->role;
    }

    public function setRole(?string $role): self
    {
        $this->role = $role;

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
