<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use App\Repository\Platform\AppRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 应用容器 / Application container.
 *
 * 聚合数据模型、表单、列表、页面、流程、工作台、菜单与权限，
 * 是打包、发布、授权、备份的单位。
 * Groups models, forms, lists, pages, workflows, workbenches, menus and
 * permissions into one publishable, permissionable unit.
 */
#[ORM\Table(name: 'platform_app')]
#[ORM\Entity(repositoryClass: AppRepository::class)]
#[ORM\HasLifecycleCallbacks]
class App
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    /** 英文编码（唯一） / Unique machine code, e.g. "expense_claim" */
    #[ORM\Column(length: 64, unique: true)]
    private string $code = '';

    /** 显示名 / Display name, e.g. "费用报销" */
    #[ORM\Column(length: 64)]
    private string $name = '';

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $icon = null;

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $category = null;

    /** 表单简称（移动端入口展示）/ Short name for mobile entry */
    #[ORM\Column(name: 'short_name', length: 64, nullable: true)]
    private ?string $shortName = null;

    /** 表单编号规则 / Auto-numbering rule: {prefix, dateFormat, seqDigits} */
    #[ORM\Column(name: 'number_rule', type: 'json', nullable: true)]
    private ?array $numberRule = null;

    #[ORM\Column(type: 'text', nullable: true)]
    private ?string $description = null;

    /** draft | published | archived */
    #[ORM\Column(length: 20, options: ['default' => 'draft'])]
    private string $status = 'draft';

    /** 当前发布版本号（对应 AppRelease.version） / Current release version number */
    #[ORM\Column(name: 'current_release', type: 'integer', nullable: true)]
    private ?int $currentRelease = null;

    #[ORM\ManyToOne(targetEntity: \App\Entity\Organization\Employee::class)]
    #[ORM\JoinColumn(name: 'owner_employee_id', referencedColumnName: 'id', onDelete: 'SET NULL', nullable: true)]
    private $ownerEmployee = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
    }

    public function setId($id): self
    {
        $this->id = $id;

        return $this;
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

    public function setName(string $name): self
    {
        $this->name = $name;

        return $this;
    }

    public function getIcon(): ?string
    {
        return $this->icon;
    }

    public function setIcon(?string $icon): self
    {
        $this->icon = $icon;

        return $this;
    }

    public function getCategory(): ?string
    {
        return $this->category;
    }

    public function setCategory(?string $category): self
    {
        $this->category = $category;

        return $this;
    }

    public function getShortName(): ?string
    {
        return $this->shortName;
    }

    public function setShortName(?string $shortName): self
    {
        $this->shortName = $shortName;

        return $this;
    }

    public function getNumberRule(): ?array
    {
        return $this->numberRule;
    }

    public function setNumberRule(?array $numberRule): self
    {
        $this->numberRule = $numberRule;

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

    public function getStatus(): string
    {
        return $this->status;
    }

    public function setStatus(string $status): self
    {
        $this->status = $status;

        return $this;
    }

    public function getCurrentRelease(): ?int
    {
        return $this->currentRelease;
    }

    public function setCurrentRelease(?int $currentRelease): self
    {
        $this->currentRelease = $currentRelease;

        return $this;
    }

    public function getOwnerEmployee()
    {
        return $this->ownerEmployee;
    }

    public function setOwnerEmployee($ownerEmployee): self
    {
        $this->ownerEmployee = $ownerEmployee;

        return $this;
    }

    public function __toString(): string
    {
        return $this->name !== '' ? $this->name : $this->code;
    }
}
