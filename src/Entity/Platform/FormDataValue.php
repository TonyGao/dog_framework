<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 独立控件表单值 / Standalone form field value.
 *
 * 存储「表单控件调色板」创建、未绑定实体属性的控件的提交值，
 * 以 (视图 + 归属对象类名 + 归属对象 ID + 字段名) 为键。
 * Stores values of standalone controls (created from the form-control palette,
 * not bound to an entity property), keyed by view + owner class + owner id + field name.
 */
#[ORM\Table(name: 'platform_form_data')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
#[ORM\UniqueConstraint(name: 'uniq_form_data_key', columns: ['view_id', 'owner_class', 'owner_id', 'field_name'])]
class FormDataValue
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: View::class)]
    #[ORM\JoinColumn(name: 'view_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
    private ?View $view = null;

    /** 归属对象类名 / owner class name */
    #[ORM\Column(name: 'owner_class', length: 191)]
    private string $ownerClass = '';

    /** 归属对象 ID / owner id */
    #[ORM\Column(name: 'owner_id', length: 64)]
    private string $ownerId = '';

    /** 字段名（画布 data-field-name）/ field name */
    #[ORM\Column(name: 'field_name', length: 191)]
    private string $fieldName = '';

    #[ORM\Column(type: 'json', nullable: true)]
    private $value = null;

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

    public function getOwnerClass(): string
    {
        return $this->ownerClass;
    }

    public function setOwnerClass(string $ownerClass): self
    {
        $this->ownerClass = $ownerClass;

        return $this;
    }

    public function getOwnerId(): string
    {
        return $this->ownerId;
    }

    public function setOwnerId(string $ownerId): self
    {
        $this->ownerId = $ownerId;

        return $this;
    }

    public function getFieldName(): string
    {
        return $this->fieldName;
    }

    public function setFieldName(string $fieldName): self
    {
        $this->fieldName = $fieldName;

        return $this;
    }

    public function getValue()
    {
        return $this->value;
    }

    public function setValue($value): self
    {
        $this->value = $value;

        return $this;
    }
}
