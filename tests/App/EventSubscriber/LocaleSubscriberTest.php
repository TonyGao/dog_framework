<?php

namespace App\Tests\App\EventSubscriber;

use App\EventSubscriber\LocaleSubscriber;
use App\Service\System\LocaleCatalog;
use App\Service\System\SystemBasicConfigService;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;

/**
 * 语言解析顺序：查询参数 → 会话 → 系统默认语言 / locale resolution order.
 */
class LocaleSubscriberTest extends TestCase
{
    private function subscriber(?string $defaultLocale): LocaleSubscriber
    {
        $config = $this->createMock(SystemBasicConfigService::class);
        $config->method('getConfig')->willReturn(['default_locale' => $defaultLocale]);

        return new LocaleSubscriber(new LocaleCatalog(dirname(__DIR__, 3), ['zh_CN', 'en']), 'UTC', $config);
    }

    private function event(Request $request): RequestEvent
    {
        return new RequestEvent($this->createMock(HttpKernelInterface::class), $request, HttpKernelInterface::MAIN_REQUEST);
    }

    public function testQueryParameterWins(): void
    {
        $request = Request::create('/?_locale=zh_CN');
        $this->subscriber('en')->onKernelRequest($this->event($request));

        self::assertSame('zh_CN', $request->getLocale());
    }

    public function testSystemDefaultLocaleAppliesWithoutPreference(): void
    {
        $request = Request::create('/');
        $this->subscriber('en')->onKernelRequest($this->event($request));

        self::assertSame('en', $request->getLocale());
    }

    public function testPortugueseAndRegionalLocalesNormalizeToSupportedLocale(): void
    {
        $request = Request::create('/');
        $this->subscriber('pt_BR')->onKernelRequest($this->event($request));
        self::assertSame('pt_BR', $request->getLocale());

        $request = Request::create('/');
        $this->subscriber('en_US')->onKernelRequest($this->event($request));
        self::assertSame('en', $request->getLocale());
    }

    public function testUnsupportedDefaultLocaleIsIgnored(): void
    {
        $request = Request::create('/');
        $request->setLocale('zh_CN');
        $this->subscriber('fr_FR')->onKernelRequest($this->event($request));

        self::assertSame('zh_CN', $request->getLocale());
    }
}
