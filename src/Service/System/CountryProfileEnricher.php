<?php

namespace App\Service\System;

use App\Service\Platform\Llm\LlmRouter;
use Psr\Log\LoggerInterface;
use Symfony\Component\Intl\Countries;
use Symfony\Component\Intl\Currencies;
use Symfony\Component\Intl\Locales;
use Symfony\Component\Intl\Timezones;

/**
 * 新国家档案自动补全 / Auto-fill profile metadata for a newly added country.
 *
 * 先用内置规则与 symfony/intl 推导确定值，再调用已配置的 LLM 补充语言、电话区号、
 * 邮编规则与地址必填信息；AI 不可用时保留内置推导结果，不阻塞国家添加。
 * Starts from built-in rules + symfony/intl, then asks the configured LLM for locale,
 * dialing code, postal pattern and required flags. Falls back to built-ins when AI fails.
 */
final class CountryProfileEnricher
{
    public function __construct(
        private readonly LlmRouter $router,
        private readonly LoggerInterface $logger,
        private readonly ?LanguagePackTranslator $languagePacks = null,
        private readonly ?GeoNameTranslator $geoTranslator = null,
    ) {
    }

    /**
     * @param array<string, mixed> $fallbackConfig
     *
     * @return array{profile: array<string, mixed>, source: string, language_pack: array{locale: string, status: string, keys: int, error: ?string}, region_pack: array{locale: string, status: string, keys: int, error: ?string}}
     */
    public function enrich(string $country, array $fallbackConfig = []): array
    {
        $code = strtoupper(trim($country));
        $base = CountryProfileDefaults::for($code, $fallbackConfig);
        $suggestion = $this->suggestFromAi($code);

        $profile = $suggestion === null ? $base : array_merge($base, $suggestion);
        $source = $suggestion === null ? 'builtin' : 'ai';

        // 新国家的语言如果还没有语言包，调用 AI 翻译补齐（失败不阻塞国家添加）
        // Ensure a message pack exists for the profile language; never block adding a country on failure.
        $languagePack = ['locale' => '', 'status' => 'skipped', 'keys' => 0, 'error' => null];
        $locale = (string) ($profile['locale'] ?? '');
        if (null !== $this->languagePacks && '' !== $locale) {
            try {
                $languagePack = $this->languagePacks->ensurePack($locale);
            } catch (\Throwable $e) {
                $this->logger->warning('Language pack enrichment failed', [
                    'country' => $code,
                    'locale' => $locale,
                    'error' => $e->getMessage(),
                ]);
                $languagePack = ['locale' => $locale, 'status' => 'failed', 'keys' => 0, 'error' => $e->getMessage()];
            }
        }

        // 新语言的一级行政区名称（省/州）也由 AI 翻译并提供缓存文件
        // Translate first-level region names for the same locale as well.
        $regionPack = ['locale' => '', 'status' => 'skipped', 'keys' => 0, 'error' => null];
        if (null !== $this->geoTranslator && '' !== $locale) {
            try {
                $regionPack = $this->geoTranslator->ensureRegionPack($locale);
            } catch (\Throwable $e) {
                $this->logger->warning('Region pack enrichment failed', [
                    'country' => $code,
                    'locale' => $locale,
                    'error' => $e->getMessage(),
                ]);
                $regionPack = ['locale' => $locale, 'status' => 'failed', 'keys' => 0, 'error' => $e->getMessage()];
            }
        }

        return [
            'profile' => $profile,
            'source' => $source,
            'language_pack' => $languagePack,
            'region_pack' => $regionPack,
        ];
    }

    /**
     * @return array<string, mixed>|null validated fields, null when AI unavailable or invalid
     */
    private function suggestFromAi(string $country): ?array
    {
        $system = '你是国家/地区基础档案助手。根据 ISO 3166-1 alpha-2 国家代码，返回该国家最常用的基础档案。'
            .'只返回一个 JSON 对象，不要 markdown 或解释文字。字段要求：'
            .'locale 为 BCP 47 语言环境但使用下划线格式（如 pt_BR、en_US、zh_CN）；'
            .'currency 为 ISO 4217 三位货币代码（如 BRL）；'
            .'timezone 为该国家主要城市使用的 IANA 时区（如 America/Sao_Paulo）；'
            .'phone_code 为国际电话区号（以 + 开头，如 +55）；'
            .'postal_pattern 为邮编校验正则（PHP PCRE 主体，包含 ^ 与 $，不含分隔符；没有邮编则空字符串）；'
            .'state_required、city_required、postal_required 为布尔值，表示地址中省/州、城市、邮编是否必填。'
            .'示例：{"locale":"pt_BR","currency":"BRL","timezone":"America/Sao_Paulo","phone_code":"+55","postal_pattern":"^\\d{5}-?\\d{3}$","state_required":true,"city_required":true,"postal_required":true}';

        $countryName = '';
        try {
            $countryName = Countries::getName($country, 'en');
        } catch (\Throwable) {
            $countryName = '';
        }
        $user = json_encode([
            'country_code' => $country,
            'country_name' => $countryName,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $content = null;
        $lastError = null;
        foreach (['lightweight', 'general'] as $roleCode) {
            try {
                $response = $this->router->chatByRole($roleCode, [
                    ['role' => 'system', 'content' => $system],
                    ['role' => 'user', 'content' => (string) $user],
                ], ['temperature' => 0.1, 'maxTokens' => 500, 'timeout' => 15, 'retry' => 1]);
                $content = $response->content;
                break;
            } catch (\Throwable $e) {
                $lastError = $e;
            }
        }

        if (null === $content) {
            $this->logger->warning('Country profile AI enrichment failed', [
                'country' => $country,
                'error' => $lastError?->getMessage(),
            ]);

            return null;
        }

        $decoded = $this->extractJson($content);
        if (null === $decoded) {
            $this->logger->warning('Country profile AI response is not valid JSON', [
                'country' => $country,
            ]);

            return null;
        }

        $result = [];

        $locale = $this->normalizeLocale($decoded['locale'] ?? null);
        if ('' !== $locale) {
            $result['locale'] = $locale;
        }

        $currency = strtoupper(trim((string) ($decoded['currency'] ?? '')));
        if ('' !== $currency && Currencies::exists($currency)) {
            $allowed = [];
            try {
                $allowed = Currencies::forCountry($country);
            } catch (\Throwable) {
                $allowed = [];
            }
            if ($allowed === [] || \in_array($currency, $allowed, true)) {
                $result['currency'] = $currency;
            }
        }

        $timezone = trim((string) ($decoded['timezone'] ?? ''));
        if ('' !== $timezone && Timezones::exists($timezone)) {
            $zones = [];
            try {
                $zones = Timezones::forCountryCode($country);
            } catch (\Throwable) {
                $zones = [];
            }
            if ($zones === [] || \in_array($timezone, $zones, true)) {
                $result['timezone'] = $timezone;
            }
        }

        $phone = trim((string) ($decoded['phone_code'] ?? ''));
        $phone = (string) preg_replace('/[\s()-]+/', '', $phone);
        if (preg_match('/^\+?[0-9]{1,15}$/', $phone)) {
            $result['phone_code'] = str_starts_with($phone, '+') ? $phone : '+'.$phone;
        }

        $postalPattern = trim((string) ($decoded['postal_pattern'] ?? ''));
        if ('' !== $postalPattern) {
            if (
                \strlen($postalPattern) <= 120
                && !str_contains($postalPattern, '#')
                && !str_contains($postalPattern, "\n")
                && false !== @preg_match('#'.$postalPattern.'#u', '')
            ) {
                $result['postal_pattern'] = $postalPattern;
            }
        }

        foreach (['state_required', 'city_required', 'postal_required'] as $flag) {
            if (!\array_key_exists($flag, $decoded)) {
                continue;
            }
            $value = $decoded[$flag];
            if (\is_bool($value)) {
                $result[$flag] = $value;
            } else {
                $bool = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if (null !== $bool) {
                    $result[$flag] = $bool;
                }
            }
        }

        return $result === [] ? null : $result;
    }

    private function normalizeLocale(mixed $value): string
    {
        if (!\is_string($value)) {
            return '';
        }
        $raw = trim(str_replace('-', '_', $value));
        if ('' === $raw || \strlen($raw) > 24) {
            return '';
        }
        $parts = explode('_', $raw);
        if ('' === $parts[0] || !preg_match('/^[A-Za-z]{2,3}$/', $parts[0])) {
            return '';
        }
        $parts[0] = strtolower($parts[0]);
        for ($i = 1, $count = \count($parts); $i < $count; ++$i) {
            $part = $parts[$i];
            if (preg_match('/^[A-Za-z]{2}$/', $part)) {
                $parts[$i] = strtoupper($part);
            } elseif (preg_match('/^[A-Za-z]{4}$/', $part)) {
                $parts[$i] = ucfirst(strtolower($part));
            } else {
                $parts[$i] = strtoupper($part);
            }
        }
        $candidate = implode('_', $parts);
        $names = Locales::getNames('en');
        if (isset($names[$candidate])) {
            return $candidate;
        }
        if (isset($names[$parts[0]])) {
            return $parts[0];
        }

        return '';
    }

    /**
     * @return array<string, mixed>|null
     */
    private function extractJson(string $text): ?array
    {
        $text = trim($text);
        $text = (string) preg_replace('/^```(?:json)?\s*/i', '', $text);
        $text = (string) preg_replace('/\s*```$/', '', $text);
        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if (false === $start || false === $end || $end <= $start) {
            return null;
        }
        $decoded = json_decode(substr($text, $start, $end - $start + 1), true);

        return \is_array($decoded) ? $decoded : null;
    }
}
