<?php

namespace App\Security\Voter;

use App\Entity\Platform\OptionSet;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;
use Symfony\Component\Security\Core\Role\RoleHierarchyInterface;

/**
 * 选项集权限 / Option set authorization.
 *
 * 系统内置选项仅超级管理员可维护；其它选项管理员可维护。
 * Built-in (system) option sets require ROLE_SYS_ADMIN; others require ROLE_ADMIN.
 */
class OptionSetVoter extends Voter
{
    public const MANAGE = 'OPTION_MANAGE';

    public function __construct(private readonly RoleHierarchyInterface $roleHierarchy)
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return self::MANAGE === $attribute && $subject instanceof OptionSet;
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        /** @var OptionSet $subject */
        $roles = $this->roleHierarchy->getReachableRoleNames($token->getRoleNames());

        if (in_array('ROLE_SYS_ADMIN', $roles, true)) {
            return true;
        }
        if ($subject->isSystem()) {
            return false;
        }

        return in_array('ROLE_ADMIN', $roles, true);
    }
}
