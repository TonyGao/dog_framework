<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 集成连接器 / Integration connector.
 *
 * type: http | sql | webhook | wechat
 */
#[ORM\Table(name: 'platform_connector')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class Connector
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\Column(length: 64)]
    private string $name = '';

    #[ORM\Column(length: 20)]
    private string $type = 'http';

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $config = null;

    #[ORM\Column(name: 'secrets_encrypted', type: 'text', nullable: true)]
    private ?string $secretsEncrypted = null;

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

    public function getType(): string
    {
        return $this->type;
    }

    public function setType(string $type): self
    {
        $this->type = $type;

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

    public function getSecretsEncrypted(): ?string
    {
        return $this->secretsEncrypted;
    }

    public function setSecretsEncrypted(?string $secretsEncrypted): self
    {
        $this->secretsEncrypted = $secretsEncrypted;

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
