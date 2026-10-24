<?php

namespace App\Entity\Platform;

use App\Entity\Traits\CommonTrait;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

/**
 * 应用成员 / Application member.
 *
 * 应用级授权：主体（员工/部门/岗位/角色）+ 角色（owner/editor/viewer）+ 数据范围。
 * App-level authorization: subject (employee/department/position/role) with a
 * role (owner/editor/viewer) and a data scope.
 */
#[ORM\Table(name: 'platform_app_member')]
#[ORM\Entity]
#[ORM\Index(name: 'app_member_subject_idx', columns: ['subject_type', 'subject_id'])]
#[ORM\HasLifecycleCallbacks]
class AppMember
{
    use CommonTrait;

    public const SUBJECT_EMPLOYEE = 'employee';
    public const SUBJECT_DEPARTMENT = 'department';
    public const SUBJECT_POSITION = 'position';
    public const SUBJECT_ROLE = 'role';

    public const ROLE_OWNER = 'owner';
    public const ROLE_EDITOR = 'editor';
    public const ROLE_VIEWER = 'viewer';

    public const SCOPE_SELF = 'self';
    public const SCOPE_DEPARTMENT = 'department';
    public const SCOPE_DEPARTMENT_AND_BELOW = 'department_and_below';
    public const SCOPE_ALL = 'all';

    #[ORM\Id]
    #[ORM\Column(type: 'uuid', unique: true)]
    private $id;

    #[ORM\ManyToOne(targetEntity: App::class)]
    #[ORM\JoinColumn(name: 'app_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]
    private $app;

    /** employee | department | position | role */
    #[ORM\Column(name: 'subject_type', length: 20)]
    private string $subjectType = 'employee';

    /** 主体 id 或 code / Subject id or code */
    #[ORM\Column(name: 'subject_id', length: 64)]
    private string $subjectId = '';

    /** owner | editor | viewer */
    #[ORM\Column(length: 20)]
    private string $role = self::ROLE_VIEWER;

    /** self | department | department_and_below | all */
    #[ORM\Column(name: 'data_scope', length: 24, nullable: true)]
    private ?string $dataScope = self::SCOPE_SELF;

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

    public function getSubjectType(): string
    {
        return $this->subjectType;
    }

    public function setSubjectType(string $subjectType): self
    {
        $this->subjectType = $subjectType;

        return $this;
    }

    public function getSubjectId(): string
    {
        return $this->subjectId;
    }

    public function setSubjectId(string $subjectId): self
    {
        $this->subjectId = $subjectId;

        return $this;
    }

    public function getRole(): string
    {
        return $this->role;
    }

    public function setRole(string $role): self
    {
        $this->role = $role;

        return $this;
    }

    public function getDataScope(): ?string
    {
        return $this->dataScope;
    }

    public function setDataScope(?string $dataScope): self
    {
        $this->dataScope = $dataScope;

        return $this;
    }
}
