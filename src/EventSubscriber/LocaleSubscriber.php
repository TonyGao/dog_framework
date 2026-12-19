<?php

namespace App\EventSubscriber;

use App\Service\System\LocaleCatalog;
use App\Service\System\SystemBasicConfigService;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;

/**
 * 国际化/本地化请求监听器。
 *
 * Internationalization/Locale request listener.
 *
 * 职责 / Responsibilities:
 * - 依据 ?_locale= 查询参数或 session 设置当前请求语言
 *   Set the request locale from the ?_locale= query parameter or session.
 * - 白名单校验，防止注入任意 locale（多语言安全边界）
 *   Validate against a whitelist to prevent arbitrary locale injection.
 * - 依据应用时区初始化 PHP 日期时区（多时区支持的基础）
 *   Initialize PHP date timezone from the app timezone (multi-timezone foundation).
 */
class LocaleSubscriber implements EventSubscriberInterface
{
    public function __construct(
        private readonly LocaleCatalog $locales,
        #[Autowire('%env(APP_TIMEZONE)%')]
        private readonly string $timezone,
        private readonly SystemBasicConfigService $basicConfig,
    ) {
    }

    public function onKernelRequest(RequestEvent $event): void
    {
        $request = $event->getRequest();
        if (!$event->isMainRequest()) {
            return;
        }

        // 时区：以应用配置为准 / Timezone from app config
        if ($this->timezone) {
            date_default_timezone_set($this->timezone);
        }

        // 1. 查询参数优先 / Priority to query parameter
        if ($locale = $request->query->get('_locale')) {
            $locale = $this->locales->normalizeLocale($locale);
            if ($locale) {
                $request->setLocale($locale);
                try {
                    $request->getSession()->set('_locale', $locale);
                } catch (\Exception) {
                    // Session might not be enabled or started
                }
                return;
            }
        }

        // 2. 会话保存的语言 / Locale persisted in session
        try {
            if ($request->hasPreviousSession()) {
                $locale = $this->locales->normalizeLocale((string) $request->getSession()->get('_locale', ''));
                if ($locale) {
                    $request->setLocale($locale);
                    return;
                }
            }
        } catch (\Exception) {
            // Session issue
        }

        // 3. 系统默认语言（系统基础配置）/ system default locale from the basic configuration
        try {
            $defaultLocale = $this->locales->normalizeLocale((string) ($this->basicConfig->getConfig()['default_locale'] ?? ''));
            if ($defaultLocale) {
                $request->setLocale($defaultLocale);
            }
        } catch (\Throwable) {
            // 数据库未就绪时保持框架默认 / keep the framework default when the config is unavailable
        }
    }

    public static function getSubscribedEvents(): array
    {
        return [
            // must be registered before (i.e. with a higher priority than) the default Locale listener
            KernelEvents::REQUEST => [['onKernelRequest', 20]],
        ];
    }
}
