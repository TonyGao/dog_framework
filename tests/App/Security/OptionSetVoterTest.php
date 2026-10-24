<?php

namespace App\Tests\App\Security;

use App\Entity\Platform\OptionSet;
use App\Security\Voter\OptionSetVoter;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authentication\Token\UsernamePasswordToken;
use Symfony\Component\Security\Core\Role\RoleHierarchy;
use Symfony\Component\Security\Core\User\InMemoryUser;

class OptionSetVoterTest extends TestCase
{
    private function voter(): OptionSetVoter
    {
        return new OptionSetVoter(new RoleHierarchy([
            'ROLE_SYS_ADMIN' => ['ROLE_ADMIN'],
            'ROLE_ADMIN' => ['ROLE_USER'],
        ]));
    }

    private function token(array $roles): UsernamePasswordToken
    {
        return new UsernamePasswordToken(new InMemoryUser('u', 'p', $roles), 'main', $roles);
    }

    private function set(bool $system): OptionSet
    {
        $set = new OptionSet();
        $set->setCode('sys.test')->setName('Test')->setIsSystem($system);

        return $set;
    }

    /** 归一化 vote() 结果（Symfony 7 可能返回 Vote 枚举）/ normalize vote() result. */
    private function granted(TokenInterface $token, OptionSet $set): bool
    {
        $result = $this->voter()->vote($token, $set, [OptionSetVoter::MANAGE]);
        if (is_object($result) && property_exists($result, 'value')) {
            return 1 === $result->value;
        }

        return 1 === $result;
    }

    public function testSysAdminCanManageEverything(): void
    {
        $this->assertTrue($this->granted($this->token(['ROLE_SYS_ADMIN']), $this->set(true)));
        $this->assertTrue($this->granted($this->token(['ROLE_SYS_ADMIN']), $this->set(false)));
    }

    public function testAdminCannotManageSystemSet(): void
    {
        $this->assertFalse($this->granted($this->token(['ROLE_ADMIN']), $this->set(true)));
        $this->assertTrue($this->granted($this->token(['ROLE_ADMIN']), $this->set(false)));
    }
}
