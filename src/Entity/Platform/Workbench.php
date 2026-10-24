<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 工作台 / Workbench.
 *
 * scopeType: global | role | department | employee
 */
#[ORM\Table(name: 'platform_workbench')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class Workbench
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\Column(length: 64)]
    private string $name = '';

    #[ORM\Column(name: 'scope_type', length: 20, options: ['default' => 'global'])]
    private string $scopeType = 'global';

    #[ORM\Column(name: 'scope_value', length: 64, nullable: true)]
    private ?string $scopeValue = null;

    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $layout = null;

    #[ORM\Column(name: 'is_default', type: 'boolean', options: ['default' => false])]
    private bool $isDefault = false;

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

    public function getScopeType(): string
    {
        return $this->scopeType;
    }

    public function setScopeType(string $scopeType): self
    {
        $this->scopeType = $scopeType;

        return $this;
    }

    public function getScopeValue(): ?string
    {
        return $this->scopeValue;
    }

    public function setScopeValue(?string $scopeValue): self
    {
        $this->scopeValue = $scopeValue;

        return $this;
    }

    public function getLayout(): ?array
    {
        return $this->layout;
    }

    public function setLayout(?array $layout): self
    {
        $this->layout = $layout;

        return $this;
    }

    public function isDefault(): bool
    {
        return $this->isDefault;
    }

    public function setIsDefault(bool $isDefault): self
    {
        $this->isDefault = $isDefault;

        return $this;
    }
}
