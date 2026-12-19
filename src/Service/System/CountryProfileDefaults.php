<?php

namespace App\Service\System;

use Symfony\Component\Intl\Currencies;
use Symfony\Component\Intl\Timezones;

/**
 * 国家档案默认值 / Default country profile values.
 *
 * 主要国家给出语言、货币、时区、电话区号与地址必填规则；其它国家优先从
 * symfony/intl 推导货币/时区，推导不到的再回退到系统默认值。
 * Major countries provide locale, currency, time zone, phone code and address requirements;
 * other countries derive currency/time zone from symfony/intl before falling back to system defaults.
 */
final class CountryProfileDefaults
{
    /** @var array<string, array<string, mixed>> */
    private const PROFILES = [
        'CN' => ['locale' => 'zh_CN', 'currency' => 'CNY', 'timezone' => 'Asia/Shanghai', 'phone_code' => '+86', 'postal_pattern' => '^\\d{6}$'],
        'US' => ['locale' => 'en_US', 'currency' => 'USD', 'timezone' => 'America/New_York', 'phone_code' => '+1', 'postal_pattern' => '^\\d{5}(-\\d{4})?$'],
        'CA' => ['locale' => 'en_CA', 'currency' => 'CAD', 'timezone' => 'America/Toronto', 'phone_code' => '+1', 'postal_pattern' => '^[A-Za-z]\\d[A-Za-z][ -]?\\d[A-Za-z]\\d$'],
        'GB' => ['locale' => 'en_GB', 'currency' => 'GBP', 'timezone' => 'Europe/London', 'phone_code' => '+44', 'state_required' => false, 'postal_pattern' => '^[A-Za-z]{1,2}\\d[A-Za-z\\d]?\\s?\\d[A-Za-z]{2}$'],
        'DE' => ['locale' => 'de_DE', 'currency' => 'EUR', 'timezone' => 'Europe/Berlin', 'phone_code' => '+49', 'postal_pattern' => '^\\d{5}$'],
        'FR' => ['locale' => 'fr_FR', 'currency' => 'EUR', 'timezone' => 'Europe/Paris', 'phone_code' => '+33', 'state_required' => false, 'postal_pattern' => '^\\d{5}$'],
        'IT' => ['locale' => 'it_IT', 'currency' => 'EUR', 'timezone' => 'Europe/Rome', 'phone_code' => '+39', 'postal_pattern' => '^\\d{5}$'],
        'ES' => ['locale' => 'es_ES', 'currency' => 'EUR', 'timezone' => 'Europe/Madrid', 'phone_code' => '+34', 'postal_pattern' => '^\\d{5}$'],
        'NL' => ['locale' => 'nl_NL', 'currency' => 'EUR', 'timezone' => 'Europe/Amsterdam', 'phone_code' => '+31', 'state_required' => false, 'postal_pattern' => '^\\d{4}\\s?[A-Za-z]{2}$'],
        'BE' => ['locale' => 'fr_BE', 'currency' => 'EUR', 'timezone' => 'Europe/Brussels', 'phone_code' => '+32', 'postal_pattern' => '^\\d{4}$'],
        'AT' => ['locale' => 'de_AT', 'currency' => 'EUR', 'timezone' => 'Europe/Vienna', 'phone_code' => '+43', 'postal_pattern' => '^\\d{4}$'],
        'CH' => ['locale' => 'de_CH', 'currency' => 'CHF', 'timezone' => 'Europe/Zurich', 'phone_code' => '+41', 'postal_pattern' => '^\\d{4}$'],
        'SE' => ['locale' => 'sv_SE', 'currency' => 'SEK', 'timezone' => 'Europe/Stockholm', 'phone_code' => '+46', 'state_required' => false, 'postal_pattern' => '^\\d{3}\\s?\\d{2}$'],
        'NO' => ['locale' => 'nb_NO', 'currency' => 'NOK', 'timezone' => 'Europe/Oslo', 'phone_code' => '+47', 'state_required' => false, 'postal_pattern' => '^\\d{4}$'],
        'DK' => ['locale' => 'da_DK', 'currency' => 'DKK', 'timezone' => 'Europe/Copenhagen', 'phone_code' => '+45', 'state_required' => false, 'postal_pattern' => '^\\d{4}$'],
        'FI' => ['locale' => 'fi_FI', 'currency' => 'EUR', 'timezone' => 'Europe/Helsinki', 'phone_code' => '+358', 'state_required' => false, 'postal_pattern' => '^\\d{5}$'],
        'IE' => ['locale' => 'en_IE', 'currency' => 'EUR', 'timezone' => 'Europe/Dublin', 'phone_code' => '+353', 'postal_pattern' => ''],
        'PT' => ['locale' => 'pt_PT', 'currency' => 'EUR', 'timezone' => 'Europe/Lisbon', 'phone_code' => '+351', 'state_required' => false, 'postal_pattern' => '^\\d{4}-\\d{3}$'],
        'PL' => ['locale' => 'pl_PL', 'currency' => 'PLN', 'timezone' => 'Europe/Warsaw', 'phone_code' => '+48', 'postal_pattern' => '^\\d{2}-\\d{3}$'],
        'CZ' => ['locale' => 'cs_CZ', 'currency' => 'CZK', 'timezone' => 'Europe/Prague', 'phone_code' => '+420', 'postal_pattern' => '^\\d{3}\\s?\\d{2}$'],
        'AU' => ['locale' => 'en_AU', 'currency' => 'AUD', 'timezone' => 'Australia/Sydney', 'phone_code' => '+61', 'postal_pattern' => '^\\d{4}$'],
        'NZ' => ['locale' => 'en_NZ', 'currency' => 'NZD', 'timezone' => 'Pacific/Auckland', 'phone_code' => '+64', 'postal_pattern' => '^\\d{4}$'],
        'JP' => ['locale' => 'ja_JP', 'currency' => 'JPY', 'timezone' => 'Asia/Tokyo', 'phone_code' => '+81', 'postal_pattern' => '^\\d{3}-\\d{4}$'],
        'KR' => ['locale' => 'ko_KR', 'currency' => 'KRW', 'timezone' => 'Asia/Seoul', 'phone_code' => '+82', 'postal_pattern' => '^\\d{5}$'],
        'SG' => ['locale' => 'en_SG', 'currency' => 'SGD', 'timezone' => 'Asia/Singapore', 'phone_code' => '+65', 'state_required' => false, 'postal_pattern' => '^\\d{6}$'],
        'BR' => ['locale' => 'pt_BR', 'currency' => 'BRL', 'timezone' => 'America/Sao_Paulo', 'phone_code' => '+55', 'postal_pattern' => '^\\d{5}-?\\d{3}$'],
    ];

    /** @var array<string, string> 多时区国家的常用主时区 / primary timezone for multi-zone countries */
    private const PRIMARY_TIMEZONES = [
        'BR' => 'America/Sao_Paulo',
        'US' => 'America/New_York',
        'CA' => 'America/Toronto',
        'AU' => 'Australia/Sydney',
        'NZ' => 'Pacific/Auckland',
        'RU' => 'Europe/Moscow',
        'MX' => 'America/Mexico_City',
        'ID' => 'Asia/Jakarta',
        'AR' => 'America/Argentina/Buenos_Aires',
        'CL' => 'America/Santiago',
    ];

    /**
     * @param array<string, mixed> $fallback system configuration
     *
     * @return array<string, mixed>
     */
    public static function for(string $country, array $fallback = []): array
    {
        $country = strtoupper($country);
        $base = [
            'locale' => (string) ($fallback['default_locale'] ?? 'zh_CN'),
            'currency' => (string) ($fallback['default_currency'] ?? 'CNY'),
            'timezone' => (string) ($fallback['default_timezone'] ?? 'Asia/Shanghai'),
            'phone_code' => '',
            'state_required' => true,
            'city_required' => true,
            'postal_required' => (bool) ($fallback['default_postal_required'] ?? true),
            'postal_pattern' => '',
        ];

        self::applyIntlDefaults($country, $base);

        return array_merge($base, self::PROFILES[$country] ?? []);
    }

    /**
     * 从 symfony/intl 推导货币与主时区 / derive currency and primary timezone from symfony/intl.
     *
     * @param array<string, mixed> $base
     */
    private static function applyIntlDefaults(string $country, array &$base): void
    {
        try {
            $currencies = Currencies::forCountry($country);
            if ($currencies !== [] && Currencies::exists($currencies[0])) {
                $base['currency'] = $currencies[0];
            }
        } catch (\Throwable) {
            // 无 Intl 数据时保留回退值 / keep fallback when Intl has no data
        }

        try {
            $zones = Timezones::forCountryCode($country);
            if (isset(self::PRIMARY_TIMEZONES[$country])) {
                $base['timezone'] = self::PRIMARY_TIMEZONES[$country];
            } elseif ($zones !== [] && Timezones::exists($zones[0])) {
                $base['timezone'] = $zones[0];
            }
        } catch (\Throwable) {
            // 无 Intl 数据时保留回退值 / keep fallback when Intl has no data
        }
    }

    /** @return string[] */
    public static function countries(): array
    {
        return array_keys(self::PROFILES);
    }
}
