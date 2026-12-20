<?php

namespace App\Service\Form;

use Symfony\Component\Intl\Countries;

/**
 * 国家 → 地区/州省 选项 / Country → region (ISO 3166-2) options.
 *
 * 国家名称来自 symfony/intl；一级行政区名称来自 CLDR subdivisions 数据。
 * Country names come from symfony/intl; subdivisions come from the bundled CLDR data.
 */
final class CountryRegionOptions
{
    private const DATA_FILE = __DIR__ . '/Data/country_regions.json';
    private const CITIES_FILE = __DIR__ . '/Data/cn_cities.json';
    private const BUNDLED_CITIES_DIR = __DIR__ . '/Data/cities';
    private const IMPORTED_CITIES_DIR = __DIR__ . '/../../../var/i18n/cities';

    /** 中国省级名称（CLDR 只有英文，这里补中文）/ Chinese names for China's province-level divisions. */
    private const CN_LABELS = [
        '71' => '台湾省',
        '91' => '香港特别行政区',
        '92' => '澳门特别行政区',
        'AH' => '安徽省',
        'BJ' => '北京市',
        'CQ' => '重庆市',
        'FJ' => '福建省',
        'GD' => '广东省',
        'GS' => '甘肃省',
        'GX' => '广西壮族自治区',
        'GZ' => '贵州省',
        'HA' => '河南省',
        'HB' => '湖北省',
        'HE' => '河北省',
        'HI' => '海南省',
        'HL' => '黑龙江省',
        'HN' => '湖南省',
        'JL' => '吉林省',
        'JS' => '江苏省',
        'NM' => '内蒙古自治区',
        'JX' => '江西省',
        'LN' => '辽宁省',
        'NX' => '宁夏回族自治区',
        'QH' => '青海省',
        'SC' => '四川省',
        'SD' => '山东省',
        'SH' => '上海市',
        'SN' => '陕西省',
        'SX' => '山西省',
        'TJ' => '天津市',
        'XJ' => '新疆维吾尔自治区',
        'XZ' => '西藏自治区',
        'YN' => '云南省',
        'ZJ' => '浙江省',
    ];

    /** @var array<string, array<string, string>>|null */
    private static ?array $data = null;

    /** @var array<string, array<string, string>> 按语言加载的一级行政区翻译 / region translations by locale */
    private static array $regionTranslations = [];

    /** @var array<string, array<int, array{value:string,label:string}>>|null */
    private static ?array $cities = null;

    /** @var array<string, array<string, array<int, array{value:string,label:string,zh?:string}>>> */
    private static array $cityFiles = [];

    /** @return array<int, array{value:string,label:string}> */
    public static function countries(?string $locale = null, ?array $onlyCodes = null): array
    {
        try {
            $names = Countries::getNames($locale);
        } catch (\Throwable $e) {
            $names = Countries::getNames('en');
        }

        $only = [];
        if ($onlyCodes !== null && $onlyCodes !== []) {
            foreach ($onlyCodes as $code) {
                $only[strtoupper((string) $code)] = true;
            }
        }

        $out = [];
        foreach ($names as $code => $label) {
            $code = strtoupper((string) $code);
            if ($only !== [] && !isset($only[$code])) {
                continue;
            }
            $out[] = ['value' => $code, 'label' => (string) $label];
        }
        usort($out, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        return $out;
    }

    /** 是否已有城市数据 / whether city data is available. */
    public static function hasCityData(string $country): bool
    {
        $country = strtoupper($country);
        if ('CN' === $country) {
            return true;
        }

        return is_file(self::BUNDLED_CITIES_DIR . '/' . $country . '.json')
            || is_file(self::IMPORTED_CITIES_DIR . '/' . $country . '.json');
    }

    /** 城市数据来源 / city data source. */
    public static function citySource(string $country): ?string
    {
        $country = strtoupper($country);
        if ('CN' === $country) {
            return 'china';
        }
        if (is_file(self::BUNDLED_CITIES_DIR . '/' . $country . '.json')) {
            return 'bundled';
        }
        if (is_file(self::IMPORTED_CITIES_DIR . '/' . $country . '.json')) {
            return 'imported';
        }

        return null;
    }

    /** @return array<int, array{value:string,label:string}> */
    public static function regions(string $country, ?string $locale = null): array
    {
        $country = strtoupper($country);
        if (!preg_match('/^[A-Z]{2}$/', $country)) {
            return [];
        }

        $data = self::data();
        $regions = $data[$country] ?? [];
        if ($regions === []) {
            return [];
        }

        $isZh = $locale !== null && str_starts_with(str_replace('-', '_', strtolower($locale)), 'zh');
        $translations = self::regionTranslations($locale);
        $out = [];
        foreach ($regions as $code => $label) {
            $key = $country . '-' . strtoupper((string) $code);
            if ('CN' === $country && $isZh && isset(self::CN_LABELS[$code])) {
                $label = self::CN_LABELS[$code];
            } elseif (isset($translations[$key]) && '' !== $translations[$key]) {
                $label = $translations[$key];
            }
            $out[] = ['value' => $country . '-' . $code, 'label' => (string) $label];
        }
        usort($out, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        return $out;
    }

    /**
     * 中国城市/区县 / Chinese city (or district for municipalities).
     *
     * @return array<int, array{value:string,label:string}>
     */
    public static function cities(string $country, string $region, ?string $locale = null): array
    {
        $country = strtoupper($country);
        if ('CN' === $country) {
            $suffix = strtoupper((string) preg_replace('/^CN-/', '', strtoupper($region)));
            if (!preg_match('/^[A-Z0-9]{2}$/', $suffix)) {
                return [];
            }

            return self::cityData()[$suffix] ?? [];
        }

        $suffix = strtoupper((string) preg_replace('/^' . preg_quote($country, '/') . '-/', '', strtoupper($region)));
        if (!preg_match('/^[A-Z0-9]{2,3}$/', $suffix)) {
            return [];
        }

        $list = self::cityFile($country)[$suffix] ?? [];
        $isZh = $locale !== null && str_starts_with(str_replace('-', '_', strtolower($locale)), 'zh');
        return array_map(static function (array $item) use ($isZh): array {
            $label = $isZh && !empty($item['zh']) ? (string) $item['zh'] : (string) $item['label'];
            if ($label === '' && !empty($item['zh'])) {
                $label = (string) $item['zh'];
            }

            return ['value' => (string) $item['value'], 'label' => $label];
        }, $list);
    }

    /** Imported cities directory (also used by the admin importer). */
    public static function importedCitiesDir(): string
    {
        return self::IMPORTED_CITIES_DIR;
    }

    /**
     * 已具备城市数据的国家概览 / Overview of countries that already have city data.
     *
     * @return array<int, array{code:string,label:string,source:string,cities:int}>
     */
    public static function cityDataSummary(?string $locale = null): array
    {
        $out = [];
        $add = static function (string $code, string $source, int $cities) use (&$out, $locale): void {
            $code = strtoupper($code);
            if (!preg_match('/^[A-Z]{2}$/', $code) || isset($out[$code])) {
                return;
            }
            try {
                $label = (string) Countries::getName($code, $locale);
            } catch (\Throwable $e) {
                $label = $code;
            }
            $out[$code] = ['code' => $code, 'label' => $label, 'source' => $source, 'cities' => $cities];
        };

        $countCities = static function (string $file): int {
            $raw = @file_get_contents($file);
            $data = $raw !== false ? json_decode($raw, true) : null;
            if (!\is_array($data)) {
                return 0;
            }
            $count = 0;
            foreach ($data as $items) {
                if (\is_array($items)) {
                    $count += \count($items);
                }
            }

            return $count;
        };

        foreach (glob(self::BUNDLED_CITIES_DIR . '/*.json') ?: [] as $file) {
            $code = strtoupper(pathinfo($file, PATHINFO_FILENAME));
            $add($code, 'bundled', $countCities($file));
        }
        foreach (glob(self::IMPORTED_CITIES_DIR . '/*.json') ?: [] as $file) {
            $code = strtoupper(pathinfo($file, PATHINFO_FILENAME));
            $add($code, 'imported', $countCities($file));
        }

        // 中国使用独立的省/市数据 / China uses the pca dataset
        if (!isset($out['CN'])) {
            $count = 0;
            foreach (self::cityData() as $items) {
                $count += \count($items);
            }
            $add('CN', 'china', $count);
        }

        $items = array_values($out);
        usort($items, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        return $items;
    }

    /** @return array<string, array<int, array{value:string,label:string,zh?:string}>> */
    private static function cityFile(string $country): array
    {
        if (isset(self::$cityFiles[$country])) {
            return self::$cityFiles[$country];
        }

        $candidates = [
            self::BUNDLED_CITIES_DIR . '/' . $country . '.json',
            self::IMPORTED_CITIES_DIR . '/' . $country . '.json',
        ];
        foreach ($candidates as $file) {
            if (!is_file($file)) {
                continue;
            }
            $raw = @file_get_contents($file);
            $decoded = $raw !== false ? json_decode($raw, true) : null;
            if (\is_array($decoded)) {
                return self::$cityFiles[$country] = $decoded;
            }
        }

        return self::$cityFiles[$country] = [];
    }

    /**
     * 加载当前语言的一级行政区翻译（translations/geo/regions.<locale>.json）
     * Load translated first-level region names for the locale (with base-language fallback).
     *
     * @return array<string, string>
     */
    private static function regionTranslations(?string $locale): array
    {
        $locale = str_replace('-', '_', trim((string) $locale));
        if ('' === $locale) {
            return [];
        }
        if (isset(self::$regionTranslations[$locale])) {
            return self::$regionTranslations[$locale];
        }

        $dir = dirname(__DIR__, 3) . '/translations/geo';
        $file = $dir . '/regions.' . $locale . '.json';
        if (!is_file($file)) {
            $file = null;
            $base = strtolower(explode('_', $locale)[0]);
            foreach (glob($dir . '/regions.*.json') ?: [] as $candidate) {
                if (preg_match('/^regions\.([A-Za-z]{2,3}(?:_[A-Za-z0-9]+)?)\.json$/', basename($candidate), $matches)
                    && strtolower(explode('_', $matches[1])[0]) === $base) {
                    $file = $candidate;
                    break;
                }
            }
        }

        $data = [];
        if (null !== $file && is_file($file)) {
            $raw = @file_get_contents($file);
            $decoded = $raw !== false ? json_decode($raw, true) : null;
            if (\is_array($decoded)) {
                foreach ($decoded as $key => $value) {
                    if (\is_string($value) && '' !== $value) {
                        $data[(string) $key] = $value;
                    }
                }
            }
        }

        return self::$regionTranslations[$locale] = $data;
    }

    /** @return array<string, array<int, array{value:string,label:string}>> */
    private static function cityData(): array
    {
        if (self::$cities !== null) {
            return self::$cities;
        }

        $raw = @file_get_contents(self::CITIES_FILE);
        $decoded = $raw !== false ? json_decode($raw, true) : null;
        self::$cities = \is_array($decoded) ? $decoded : [];

        return self::$cities;
    }

    /** @return array<string, array<string, string>> */
    private static function data(): array
    {
        if (self::$data !== null) {
            return self::$data;
        }

        $raw = @file_get_contents(self::DATA_FILE);
        $decoded = $raw !== false ? json_decode($raw, true) : null;
        self::$data = \is_array($decoded) ? $decoded : [];

        return self::$data;
    }
}
