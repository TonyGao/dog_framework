<?php

namespace App\Tests\App\Form;

use App\Service\Form\CountryRegionOptions;
use PHPUnit\Framework\TestCase;

/**
 * 国家 → 地区/州省数据 / country → region dataset.
 */
class CountryRegionOptionsTest extends TestCase
{
    public function testCountriesAreLocalizedIsoCodes(): void
    {
        $countries = CountryRegionOptions::countries('zh_CN');
        $map = [];
        foreach ($countries as $item) {
            $map[$item['value']] = $item['label'];
        }
        self::assertArrayHasKey('CN', $map);
        self::assertArrayHasKey('US', $map);
    }

    public function testChinaRegionsUseChineseLabels(): void
    {
        $regions = CountryRegionOptions::regions('CN', 'zh_CN');
        $map = [];
        foreach ($regions as $item) {
            $map[$item['value']] = $item['label'];
        }
        self::assertSame('浙江省', $map['CN-ZJ']);
        self::assertSame('北京市', $map['CN-BJ']);
        self::assertSame('内蒙古自治区', $map['CN-NM']);
    }

    public function testChinaCitiesAreAvailable(): void
    {
        $cities = CountryRegionOptions::cities('CN', 'CN-ZJ');
        $map = [];
        foreach ($cities as $item) {
            $map[$item['value']] = $item['label'];
        }
        self::assertSame('杭州市', $map['3301']);
        $us = CountryRegionOptions::cities('US', 'US-CA', 'en');
        $usMap = [];
        foreach ($us as $item) {
            $usMap[$item['value']] = $item['label'];
        }
        self::assertSame('Los Angeles', $usMap['Los Angeles']);
        self::assertSame([], CountryRegionOptions::cities('US', 'US-ZZ'));
    }

    public function testUsRegionsUseEnglishLabels(): void
    {
        $regions = CountryRegionOptions::regions('US', 'en');
        $map = [];
        foreach ($regions as $item) {
            $map[$item['value']] = $item['label'];
        }
        self::assertSame('California', $map['US-CA']);
    }

    public function testForeignRegionsUseAiTranslatedPacks(): void
    {
        $map = static function (array $regions): array {
            $out = [];
            foreach ($regions as $item) {
                $out[substr($item['value'], 3)] = $item['label'];
            }
            return $out;
        };

        self::assertSame('Baviera', $map(CountryRegionOptions::regions('DE', 'pt_BR'))['BY']);
        self::assertSame('Berlim', $map(CountryRegionOptions::regions('DE', 'pt_BR'))['BE']);
        self::assertSame('巴伐利亚', $map(CountryRegionOptions::regions('DE', 'zh_CN'))['BY']);
        self::assertSame('Bavaria', $map(CountryRegionOptions::regions('DE', 'en'))['BY']);
    }

    public function testHongKongAndMacauRegionsAreAvailable(): void
    {
        $map = static function (array $regions): array {
            $out = [];
            foreach ($regions as $item) {
                $out[$item['value']] = $item['label'];
            }
            return $out;
        };

        $hk = $map(CountryRegionOptions::regions('HK', 'zh_CN'));
        self::assertCount(18, $hk);
        self::assertSame('中西区', $hk['HK-CW']);
        self::assertSame('离岛区', $hk['HK-IS']);

        $hkEn = $map(CountryRegionOptions::regions('HK', 'en'));
        self::assertSame('Central and Western', $hkEn['HK-CW']);

        $hkPt = $map(CountryRegionOptions::regions('HK', 'pt_BR'));
        self::assertSame('Central e Ocidental', $hkPt['HK-CW']);

        $mo = $map(CountryRegionOptions::regions('MO', 'zh_CN'));
        self::assertCount(7, $mo);
        self::assertSame('花地玛堂区', $mo['MO-FT']);
    }

    public function testSouthKoreaHasCompleteDistrictAndCityLists(): void
    {
        $seoul = CountryRegionOptions::cities('KR', 'KR-11', 'en');
        self::assertGreaterThanOrEqual(25, count($seoul));
        $labels = array_column($seoul, 'label');
        self::assertContains('Seoul', $labels);
        self::assertContains('Gangnam-gu', $labels);
        self::assertContains('Yongsan-gu', $labels);

        $busan = array_column(CountryRegionOptions::cities('KR', 'KR-26', 'en'), 'label');
        self::assertContains('Busanjin-gu', $busan);
        self::assertContains('Haeundae-gu', $busan);

        self::assertGreaterThanOrEqual(30, count(CountryRegionOptions::cities('KR', 'KR-41', 'en')));
        self::assertNotEmpty(CountryRegionOptions::cities('KR', 'KR-29', 'en'));
        self::assertNotEmpty(CountryRegionOptions::cities('KR', 'KR-46', 'en'));
    }

    public function testNorwayUsesCurrentCounties(): void
    {
        $map = [];
        foreach (CountryRegionOptions::regions('NO', 'en') as $item) {
            $map[$item['value']] = $item['label'];
        }
        self::assertCount(15, $map);
        self::assertSame('Østfold', $map['NO-31']);
        self::assertSame('Trøndelag', $map['NO-50']);

        $zh = [];
        foreach (CountryRegionOptions::regions('NO', 'zh_CN') as $item) {
            $zh[$item['value']] = $item['label'];
        }
        self::assertSame('东福尔郡', $zh['NO-31']);

        self::assertContains('Fredrikstad', array_column(CountryRegionOptions::cities('NO', 'NO-31', 'en'), 'label'));
    }

    public function testChineseLabelsForHongKongMacaoTaiwan(): void
    {
        $map = static function (array $items): array {
            $out = [];
            foreach ($items as $item) {
                $out[$item['value']] = $item['label'];
            }
            return $out;
        };

        $zh = $map(CountryRegionOptions::countries('zh_CN'));
        self::assertSame('中国香港特别行政区', $zh['HK']);
        self::assertSame('中国澳门特别行政区', $zh['MO']);
        self::assertSame('中国台湾地区', $zh['TW']);

        $en = $map(CountryRegionOptions::countries('en'));
        self::assertSame('Hong Kong SAR China', $en['HK']);
        self::assertSame('Taiwan', $en['TW']);

        $pt = $map(CountryRegionOptions::countries('pt_BR'));
        self::assertSame('Hong Kong, RAE da China', $pt['HK']);
    }

    public function testCountriesCanBeFiltered(): void
    {
        $items = CountryRegionOptions::countries('en', ['CN', 'US']);
        $codes = array_column($items, 'value');
        sort($codes);
        self::assertSame(['CN', 'US'], $codes);
        self::assertTrue(CountryRegionOptions::hasCityData('CN'));
        self::assertTrue(CountryRegionOptions::hasCityData('US'));
        self::assertFalse(CountryRegionOptions::hasCityData('TH'));
    }

    public function testInvalidCountryReturnsEmpty(): void
    {
        self::assertSame([], CountryRegionOptions::regions('', 'zh_CN'));
        self::assertSame([], CountryRegionOptions::regions('X1', 'zh_CN'));
    }
}
