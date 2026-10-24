<?php

namespace App\Security\Voter;

use App\Entity\Organization\Employee;
use App\Entity\Platform\App;
use App\Service\App\AppPermissionService;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * 应用资源权限投票器 / App resource voter.
 *
 * 用法：$this->denyAccessUnlessGranted('APP_EDIT', $app)
 * Usage: $this->denyAccessUnlessGranted('APP_EDIT', $app)
 *
 * @extends Voter<string, App>
 */
final class AppResourceVoter extends Voter
{
    public function __construct(
        private readonly AppPermissionService $permission,
    ) {}

    protected function supports(string $attribute, mixed $subject): bool
    {
        return $subject instanceof App && str_starts_with($attribute, 'APP_');
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token): bool
    {
        \assert($subject instanceof App);
        $user = $token->getUser();

        return $this->permission->can(
            $user instanceof Employee ? $user : null,
            $subject,
            strtolower(substr($attribute, 4))
        );
    }
}
