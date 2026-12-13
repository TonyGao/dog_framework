<?php

namespace App\Tests\App\System;

use App\Service\System\SystemBasicConfigService;
use App\Service\System\SystemFormatService;
use PHPUnit\Framework\TestCase;

/**
 * 系统格式服务 / system format service (dates, times, numbers, addresses).
 */
class SystemFormatServiceTest extends TestCase
{
    /** @param array<string, mixed> $config */
    private function service(array $config = []): SystemFormatService
    {
        $basic = $this->createMock(SystemBasicConfigService::class);
        $basic->method('getConfig')->willReturn(array_merge([
            'date_format' => 'Y-m-d',
            'time_format' => 'H:i',
            'number_decimal_separator' => '.',
            'number_thousands_separator' => ',',
            'first_day_of_week' => 1,
            'address_format' => '{country} {region} {city} {detail}',
        ], $config));

        return new SystemFormatService($basic);
    }

    public function testDateAndTimeUseConfiguredPatterns(): void
    {
        $service = $this->service(['date_format' => 'd/m/Y', 'time_format' => 'H:i:s']);
        $value = new \DateTimeImmutable('2026-12-13 14:30:45');

        self::assertSame('13/12/2026', $service->formatDate($value));
        self::assertSame('14:30:45', $service->formatTime($value));
        self::assertSame('13/12/2026 14:30:45', $service->formatDateTime($value));
        self::assertSame('DD/MM/YYYY', $service->momentDateFormat());
        self::assertSame('HH:mm:ss', $service->momentTimeFormat());
        self::assertSame('dd/MM/yyyy', $service->icuDateFormat());
        self::assertTrue($service->withSeconds());
    }

    public function testInvalidStoredPatternsFallBack(): void
    {
        $service = $this->service(['date_format' => 'mystery', 'time_format' => 'nope', 'first_day_of_week' => 4]);

        self::assertSame('Y-m-d', $service->dateFormat());
        self::assertSame('H:i', $service->timeFormat());
        self::assertSame(1, $service->firstDayOfWeek());
    }

    public function testNumberUsesConfiguredSeparators(): void
    {
        $service = $this->service([
            'number_decimal_separator' => ',',
            'number_thousands_separator' => '.',
        ]);

        self::assertSame('1.234,50', $service->formatNumber(1234.5, 2));
        self::assertSame('1234,50', $service->formatNumber(1234.5, 2, false));
        self::assertSame('', $service->formatNumber(null));
        self::assertSame('', $service->formatNumber('abc'));
    }

    public function testAddressUsesConfiguredTemplate(): void
    {
        $previous = \Locale::getDefault();
        \Locale::setDefault('zh_CN');
        try {
            $this->assertAddressTemplate();
        } finally {
            \Locale::setDefault($previous);
        }
    }

    private function assertAddressTemplate(): void
    {
        $service = $this->service(['address_format' => '{city} {district} {detail}（{country}）']);

        $text = $service->formatAddress([
            'country' => 'CN',
            'region' => '北京',
            'city' => '北京市',
            'district' => '东城区',
            'detail' => '长安街 1 号',
        ]);

        self::assertSame('北京市 东城区 长安街 1 号（中国）', $text);
        self::assertSame('plain address', $service->formatAddress('plain address'));
    }

    public function testAddressAcceptsJson(): void
    {
        $previous = \Locale::getDefault();
        \Locale::setDefault('zh_CN');
        try {
            $service = $this->service();

            self::assertSame(
                '中国 北京 北京市 长安街',
                $service->formatAddress('{"country":"CN","region":"北京","city":"北京市","detail":"长安街"}')
            );
        } finally {
            \Locale::setDefault($previous);
        }
    }

    public function testPickerConfigExposesPatternsAndWeekStart(): void
    {
        $service = $this->service(['date_format' => 'Y年n月j日', 'time_format' => 'H:i', 'first_day_of_week' => 0]);
        $config = $service->pickerConfig();

        self::assertSame('YYYY年M月D日', $config['date']);
        self::assertSame('YYYY年M月D日 HH:mm', $config['datetime']);
        self::assertSame('HH:mm', $config['time']);
        self::assertSame(0, $config['firstDay']);
    }
}
