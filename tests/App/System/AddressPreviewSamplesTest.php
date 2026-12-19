<?php

namespace App\Tests\App\System;

use App\Service\System\AddressPreviewSamples;
use PHPUnit\Framework\TestCase;

/**
 * 地址格式预览示例 / address format preview samples.
 */
class AddressPreviewSamplesTest extends TestCase
{
    public function testKnownCountrySamplesFollowLanguage(): void
    {
        $zh = AddressPreviewSamples::sample('CN', 'zh_CN');
        self::assertSame('浙江省', $zh['region']);

        $us = AddressPreviewSamples::sample('US', 'en_US');
        self::assertSame('California', $us['region']);
        self::assertSame('123 Main Street', $us['detail']);

        $usZh = AddressPreviewSamples::sample('US', 'zh_CN');
        self::assertSame('加利福尼亚州', $usZh['region']);

        $brPt = AddressPreviewSamples::sample('BR', 'pt_BR');
        self::assertSame('Avenida Paulista, 1000', $brPt['detail']);
        self::assertSame('Brasil São Paulo Avenida Paulista, 1000', AddressPreviewSamples::render('{country} {city} {detail}', 'BR', 'pt_BR'));
    }

    public function testUnknownCountryUsesGenericSample(): void
    {
        $en = AddressPreviewSamples::sample('TH', 'en');
        self::assertSame('Example State', $en['region']);

        $zh = AddressPreviewSamples::sample('TH', 'zh_CN');
        self::assertSame('示例省', $zh['region']);
    }

    public function testBrazilSampleIsAvailable(): void
    {
        $en = AddressPreviewSamples::sample('BR', 'en');
        self::assertSame('São Paulo', $en['city']);
        self::assertSame('1000 Avenida Paulista', $en['detail']);
    }

    public function testRenderReplacesTokensAndCollapsesSpaces(): void
    {
        $en = AddressPreviewSamples::render('{city}, {region} {detail} - {country}', 'US', 'en');
        self::assertSame('San Francisco, California 123 Main Street - United States', $en);

        $zh = AddressPreviewSamples::render('{country} {region} {city} {district} {detail}', 'CN', 'zh_CN');
        self::assertSame('中国 浙江省 杭州市 西湖区 文三路 100 号', $zh);
    }
}
