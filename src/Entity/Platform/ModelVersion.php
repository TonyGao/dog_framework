<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 模型版本 / Model version.
 *
 * 每张表单发布模型时记录一份 schema 快照（列、索引、标签、来源视图版本），
 * 用于发布审计、历史回显与回滚；模型类文件另存于 src/ModelHistory。
 * One schema snapshot per published form model version for audit, history and rollback.
 */
#[ORM\Entity]
#[ORM\Table(name: 'platform_model_version')]
#[ORM\UniqueConstraint(name: 'uniq_model_version', columns: ['entity_id', 'version'])]
#[ORM\HasLifecycleCallbacks]
class ModelVersion
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: Entity::class)]
    #[ORM\JoinColumn(name: 'entity_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
    private ?Entity $entity = null;

    /** 模型类名 / model class name */
    #[ORM\Column(name: 'model_key', type: 'string', length: 191)]
    private string $modelKey = '';

    /** 视图版本号 / source view version */
    #[ORM\Column(type: 'string', length: 32)]
    private string $version = '';

    /** schema 快照 / schema snapshot */
    #[ORM\Column(type: 'json', nullable: true)]
    private $schema = [];

    #[ORM\Column(type: 'string', length: 64, nullable: true)]
    private ?string $checksum = null;

    #[ORM\Column(name: 'class_path', type: 'string', length: 255, nullable: true)]
    private ?string $classPath = null;

    #[ORM\Column(name: 'table_name', type: 'string', length: 80)]
    private string $tableName = '';

    #[ORM\Column(name: 'release_id', type: 'string', length: 64, nullable: true)]
    private ?string $releaseId = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
    }

    public function getId(): ?Uuid
    {
        return $this->id;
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

    public function getModelKey(): string
    {
        return $this->modelKey;
    }

    public function setModelKey(string $modelKey): self
    {
        $this->modelKey = $modelKey;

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

    public function getSchema(): array
    {
        return \is_array($this->schema) ? $this->schema : [];
    }

    public function setSchema(array $schema): self
    {
        $this->schema = $schema;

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

    public function getClassPath(): ?string
    {
        return $this->classPath;
    }

    public function setClassPath(?string $classPath): self
    {
        $this->classPath = $classPath;

        return $this;
    }

    public function getTableName(): string
    {
        return $this->tableName;
    }

    public function setTableName(string $tableName): self
    {
        $this->tableName = $tableName;

        return $this;
    }

    public function getReleaseId(): ?string
    {
        return $this->releaseId;
    }

    public function setReleaseId(?string $releaseId): self
    {
        $this->releaseId = $releaseId;

        return $this;
    }
}
