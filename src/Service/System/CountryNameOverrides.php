<?php

namespace App\Service\System;

use Symfony\Component\Intl\Countries;

/**
 * 国家/地区名称统一输出 / Unified country/region display names.
 *
 * 中文界面下按国内展示习惯覆盖港澳台名称，其余沿用 symfony/intl(CLDR)。
 * In Chinese locales override Hong Kong/Macao/Taiwan labels; other names come from symfony/intl.
 */
final class CountryNameOverrides
{
    /** @var array<string, string> */
    private const ZH_OVERRIDES = [
        'HK' => '中国香港特别行政区',
        'MO' => '中国澳门特别行政区',
        'TW' => '中国台湾地区',
    ];

    public static function isChinese(?string $locale): bool
    {
        $locale = strtolower(str_replace('-', '_', trim((string) $locale)));

        return str_starts_with($locale, 'zh');
    }

    public static function name(string $code, ?string $locale = null): string
    {
        $code = strtoupper(trim($code));
        if (self::isChinese($locale) && isset(self::ZH_OVERRIDES[$code])) {
            return self::ZH_OVERRIDES[$code];
        }
        try {
            return (string) Countries::getName($code, $locale);
        } catch (\Throwable) {
            return $code;
        }
    }

    /**
     * @return array<string, string>
     */
    public static function names(?string $locale = null): array
    {
        try {
            $names = Countries::getNames($locale);
        } catch (\Throwable) {
            $names = Countries::getNames('en');
        }
        if (self::isChinese($locale)) {
            foreach (self::ZH_OVERRIDES as $code => $label) {
                if (isset($names[$code])) {
                    $names[$code] = $label;
                }
            }
        }

        return $names;
    }
}
