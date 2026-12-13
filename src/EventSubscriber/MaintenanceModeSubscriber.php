<?php

namespace App\EventSubscriber;

use App\Service\System\SystemBasicConfigService;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Twig\Environment;

/**
 * 维护模式 / maintenance mode.
 *
 * 系统基础配置开启维护模式后，除登录页与系统管理员以外的请求返回 503 维护页。
 * When maintenance mode is on, requests other than login and system administrators
 * receive a 503 maintenance page.
 */
class MaintenanceModeSubscriber implements EventSubscriberInterface
{
    /** 维护期间仍可访问的路径前缀 / paths still reachable during maintenance. */
    private const ALLOWED_PREFIXES = [
        '/login',
        '/logout',
        '/reset-password',
        '/_profiler',
        '/_wdt',
    ];

    public function __construct(
        private readonly SystemBasicConfigService $config,
        private readonly Security $security,
        private readonly Environment $twig,
    ) {
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $request = $event->getRequest();

        try {
            $config = $this->config->getConfig();
        } catch (\Throwable) {
            // 配置不可用时不影响请求 / never block requests when the config is unavailable
            return;
        }

        if (empty($config['maintenance_mode'])) {
            return;
        }

        $path = $request->getPathInfo();
        foreach (self::ALLOWED_PREFIXES as $prefix) {
            if (str_starts_with($path, $prefix)) {
                return;
            }
        }

        try {
            if ($this->security->isGranted('ROLE_SYS_ADMIN')) {
                return;
            }
        } catch (\Throwable) {
            // 未登录时继续返回维护页 / anonymous requests fall through to the page
        }

        try {
            $html = $this->twig->render('maintenance.html.twig', [
                'systemName' => (string) ($config['system_name'] ?? ''),
                'supportEmail' => (string) ($config['support_email'] ?? ''),
                'supportPhone' => (string) ($config['support_phone'] ?? ''),
            ]);
        } catch (\Throwable) {
            $html = '<!doctype html><meta charset="utf-8"><title>Maintenance</title><p>System maintenance in progress.</p>';
        }

        $response = new Response($html, Response::HTTP_SERVICE_UNAVAILABLE, [
            'Retry-After' => '3600',
            'Cache-Control' => 'no-store',
        ]);
        $event->setResponse($response);
    }

    public static function getSubscribedEvents(): array
    {
        return [
            // 在 firewall 之后执行，才能判断当前用户 / run after the firewall to know the user
            KernelEvents::REQUEST => [['onKernelRequest', 5]],
        ];
    }
}
