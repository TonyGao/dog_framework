<?php

namespace App\Entity\System;

use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 系统基础配置 / System basic configuration.
 *
 * 单行 JSON 存储，便于分区分项扩展；后续如需要多租户覆盖，可增加 scope/owner 字段。
 * A single JSON row keeps the shape extensible; tenant overrides can add scope/owner later.
 */
#[ORM\Entity]
#[ORM\Table(name: 'sys_basic_config')]
class SystemBasicConfig
{
    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    /** @var array<string, mixed> */
    #[ORM\Column(type: 'json')]
    private array $config = [];

    #[ORM\Column(name: 'updated_at', type: 'datetime_immutable')]
    private \DateTimeImmutable $updatedAt;

    #[ORM\Column(name: 'updated_by', type: 'string', length: 255, nullable: true)]
    private ?string $updatedBy = null;

    public function __construct()
    {
        $this->id = Uuid::v4();
        $this->updatedAt = new \DateTimeImmutable();
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    /** @return array<string, mixed> */
    public function getConfig(): array
    {
        return $this->config;
    }

    /** @param array<string, mixed> $config */
    public function setConfig(array $config): self
    {
        $this->config = $config;

        return $this;
    }

    public function getUpdatedAt(): \DateTimeImmutable
    {
        return $this->updatedAt;
    }

    public function setUpdatedAt(\DateTimeImmutable $updatedAt): self
    {
        $this->updatedAt = $updatedAt;

        return $this;
    }

    public function getUpdatedBy(): ?string
    {
        return $this->updatedBy;
    }

    public function setUpdatedBy(?string $updatedBy): self
    {
        $this->updatedBy = $updatedBy;

        return $this;
    }
}
