<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 应用分类 / Application category.
 *
 * 供应用中心分组与「分类维护」使用。
 * Used for grouping in the app center and category maintenance.
 */
#[ORM\Table(name: 'platform_app_category')]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class AppCategory
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\Column(length: 64, unique: true)]
    private string $name = '';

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
}
