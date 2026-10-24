<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 应用发布快照 / Application release snapshot.
 *
 * 记录某一版本发布时的资源清单、菜单与权限矩阵，用于发布与一键回退。
 * Records the resource manifest, menus and permission matrix of a published
 * version, enabling publish and one-click rollback.
 */
#[ORM\Table(name: 'platform_app_release')]
#[ORM\Entity]
#[ORM\UniqueConstraint(name: 'app_release_unique', columns: ['app_id', 'version'])]
#[ORM\HasLifecycleCallbacks]
class AppRelease
{
    use CommonTrait;

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: App::class)]
    #[ORM\JoinColumn(name: 'app_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private $app;

    #[ORM\Column(type: 'integer')]
    private int $version = 1;

    /** @var array<int, array{asset_type: string, asset_id: string, role: ?string}> */
    #[ORM\Column(type: 'json')]
    private array $resources = [];

    /** 菜单挂载快照 / Menu mount snapshot */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $menus = null;

    /** 权限矩阵快照 / Permission matrix snapshot */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $permissions = null;

    /** 字典绑定快照 [{code, version}] / Dictionary binding snapshot */
    #[ORM\Column(type: 'json', nullable: true)]
    private ?array $dictionaries = null;

    #[ORM\Column(name: 'released_at', type: 'datetime', nullable: true)]
    private ?\DateTimeInterface $releasedAt = null;

    #[ORM\Column(name: 'released_by', type: 'uuid', nullable: true)]
    private $releasedBy = null;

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

    public function getVersion(): int
    {
        return $this->version;
    }

    public function setVersion(int $version): self
    {
        $this->version = $version;

        return $this;
    }

    public function getResources(): array
    {
        return $this->resources;
    }

    public function setResources(array $resources): self
    {
        $this->resources = $resources;

        return $this;
    }

    public function getMenus(): ?array
    {
        return $this->menus;
    }

    public function setMenus(?array $menus): self
    {
        $this->menus = $menus;

        return $this;
    }

    public function getPermissions(): ?array
    {
        return $this->permissions;
    }

    public function setPermissions(?array $permissions): self
    {
        $this->permissions = $permissions;

        return $this;
    }

    public function getDictionaries(): ?array
    {
        return $this->dictionaries;
    }

    public function setDictionaries(?array $dictionaries): self
    {
        $this->dictionaries = $dictionaries;

        return $this;
    }

    public function getReleasedAt(): ?\DateTimeInterface
    {
        return $this->releasedAt;
    }

    public function setReleasedAt(?\DateTimeInterface $releasedAt): self
    {
        $this->releasedAt = $releasedAt;

        return $this;
    }

    public function getReleasedBy()
    {
        return $this->releasedBy;
    }

    public function setReleasedBy($releasedBy): self
    {
        $this->releasedBy = $releasedBy;

        return $this;
    }
}
