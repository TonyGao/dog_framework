<?php

namespace App\Tests\App\EventSubscriber;

use App\EventSubscriber\MaintenanceModeSubscriber;
use App\Service\System\SystemBasicConfigService;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;
use Twig\Environment;

/**
 * 维护模式拦截 / maintenance mode interception.
 */
class MaintenanceModeSubscriberTest extends TestCase
{
    private function subscriber(bool $enabled, bool $isSysAdmin = false): MaintenanceModeSubscriber
    {
        $config = $this->createMock(SystemBasicConfigService::class);
        $config->method('getConfig')->willReturn([
            'maintenance_mode' => $enabled,
            'system_name' => 'Acme',
            'support_email' => 'support@example.com',
            'support_phone' => '123',
        ]);

        $security = $this->createMock(Security::class);
        $security->method('isGranted')->willReturnCallback(
            static fn (string $role): bool => 'ROLE_SYS_ADMIN' === $role && $isSysAdmin
        );

        $twig = $this->createMock(Environment::class);
        $twig->method('render')->willReturn('<html>maintenance</html>');

        return new MaintenanceModeSubscriber($config, $security, $twig);
    }

    private function event(string $path = '/admin/app'): RequestEvent
    {
        return new RequestEvent(
            $this->createMock(HttpKernelInterface::class),
            Request::create($path),
            HttpKernelInterface::MAIN_REQUEST
        );
    }

    public function testDisabledDoesNothing(): void
    {
        $event = $this->event();
        $this->subscriber(false)->onKernelRequest($event);

        self::assertNull($event->getResponse());
    }

    public function testEnabledBlocksAnonymousRequests(): void
    {
        $event = $this->event();
        $this->subscriber(true)->onKernelRequest($event);

        self::assertInstanceOf(Response::class, $event->getResponse());
        self::assertSame(Response::HTTP_SERVICE_UNAVAILABLE, $event->getResponse()->getStatusCode());
        self::assertStringContainsString('maintenance', (string) $event->getResponse()->getContent());
    }

    public function testSystemAdminBypasses(): void
    {
        $event = $this->event();
        $this->subscriber(true, true)->onKernelRequest($event);

        self::assertNull($event->getResponse());
    }

    public function testLoginStaysReachable(): void
    {
        $event = $this->event('/login');
        $this->subscriber(true)->onKernelRequest($event);

        self::assertNull($event->getResponse());
    }
}
