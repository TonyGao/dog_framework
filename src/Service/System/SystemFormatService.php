<?php

namespace App\Service\System;

use Symfony\Contracts\Service\ResetInterface;

/**
 * 系统格式服务：按「系统基础配置」输出日期、时间、数字与地址 / System formats.
 *
 * 日期/时间/数字格式来自系统基础配置；表单控件与生成页面统一走这里，
 * 避免各处硬编码 `Y-m-d H:i`。
 * Date/time/number formats come from the system basic configuration; form
 * controls and generated pages share this service instead of hardcoding formats.
 */
class SystemFormatService implements ResetInterface
{
    /** PHP 日期格式 → moment / ICU 对应关系 / PHP date format to moment & ICU patterns. */
    private const DATE_FORMATS = [
        'Y-m-d' => ['moment' => 'YYYY-MM-DD', 'icu' => 'yyyy-MM-dd'],
        'd/m/Y' => ['moment' => 'DD/MM/YYYY', 'icu' => 'dd/MM/yyyy'],
        'm/d/Y' => ['moment' => 'MM/DD/YYYY', 'icu' => 'MM/dd/yyyy'],
        'd.m.Y' => ['moment' => 'DD.MM.YYYY', 'icu' => 'dd.MM.yyyy'],
        'Y年n月j日' => ['moment' => 'YYYY年M月D日', 'icu' => 'yyyy年M月d日'],
    ];

    /** PHP 时间格式 → moment / ICU 对应关系 / PHP time format to moment & ICU patterns. */
    private const TIME_FORMATS = [
        'H:i' => ['moment' => 'HH:mm', 'icu' => 'HH:mm'],
        'H:i:s' => ['moment' => 'HH:mm:ss', 'icu' => 'HH:mm:ss'],
        'h:i A' => ['moment' => 'hh:mm A', 'icu' => 'hh:mm a'],
    ];

    public function __construct(private readonly SystemBasicConfigService $config)
    {
    }

    /** 请求之间无状态，无需清理 / stateless between requests. */
    public function reset(): void
    {
    }

    /** @return array<string, mixed> */
    private function config(): array
    {
        return $this->config->getConfig();
    }

    public function dateFormat(): string
    {
        $format = (string) ($this->config()['date_format'] ?? 'Y-m-d');

        return isset(self::DATE_FORMATS[$format]) ? $format : 'Y-m-d';
    }

    public function timeFormat(): string
    {
        $format = (string) ($this->config()['time_format'] ?? 'H:i');

        return isset(self::TIME_FORMATS[$format]) ? $format : 'H:i';
    }

    public function dateTimeFormat(): string
    {
        return $this->dateFormat().' '.$this->timeFormat();
    }

    /** daterangepicker 使用的日期格式 / moment-style date pattern for the picker. */
    public function momentDateFormat(): string
    {
        return self::DATE_FORMATS[$this->dateFormat()]['moment'];
    }

    /** daterangepicker 使用的时间格式 / moment-style time pattern for the picker. */
    public function momentTimeFormat(): string
    {
        return self::TIME_FORMATS[$this->timeFormat()]['moment'];
    }

    /** daterangepicker 使用的日期时间格式 / moment-style datetime pattern. */
    public function momentDateTimeFormat(): string
    {
        return $this->momentDateFormat().' '.$this->momentTimeFormat();
    }

    /** Symfony DateType single_text 的 ICU 日期格式 / ICU date pattern. */
    public function icuDateFormat(): string
    {
        return self::DATE_FORMATS[$this->dateFormat()]['icu'];
    }

    /** Symfony TimeType / DateTimeType 的 ICU 时间格式 / ICU time pattern. */
    public function icuTimeFormat(): string
    {
        return self::TIME_FORMATS[$this->timeFormat()]['icu'];
    }

    public function withSeconds(): bool
    {
        return str_contains($this->timeFormat(), 's');
    }

    public function firstDayOfWeek(): int
    {
        $day = (int) ($this->config()['first_day_of_week'] ?? 1);

        return \in_array($day, [0, 1, 6], true) ? $day : 1;
    }

    public function formatDate(\DateTimeInterface|string|null $value): string
    {
        return $this->toDate($value)?->format($this->dateFormat()) ?? '';
    }

    public function formatTime(\DateTimeInterface|string|null $value): string
    {
        return $this->toDate($value)?->format($this->timeFormat()) ?? '';
    }

    public function formatDateTime(\DateTimeInterface|string|null $value): string
    {
        return $this->toDate($value)?->format($this->dateTimeFormat()) ?? '';
    }

    /** 接受 DateTime / 字符串（含 'now'），无法解析时返回 null / parse dates and 'now'. */
    private function toDate(\DateTimeInterface|string|null $value): ?\DateTimeInterface
    {
        if ($value instanceof \DateTimeInterface) {
            return $value;
        }
        if (null === $value || '' === $value) {
            return null;
        }

        try {
            return new \DateTimeImmutable($value);
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * 数字格式化：小数与千分位来自系统配置 / number with configured separators.
     */
    public function formatNumber(int|float|string|null $value, int $decimals = 2, bool $grouping = true): string
    {
        if (null === $value || '' === $value || !is_numeric($value)) {
            return '';
        }

        $config = $this->config();
        $decimal = (string) ($config['number_decimal_separator'] ?? '.');
        $thousands = (string) ($config['number_thousands_separator'] ?? ',');

        return number_format((float) $value, max(0, $decimals), $decimal, $grouping ? $thousands : '');
    }

    /**
     * 按系统地址格式拼接地址 / compose an address with the configured format.
     *
     * 支持数组、JSON 字符串以及纯文本地址；占位符：{country} {region} {city} {district} {detail}。
     * Accepts arrays, JSON strings or plain text; tokens: {country} {region} {city} {district} {detail}.
     *
     * @param array<string, mixed>|string|null $value
     */
    public function formatAddress(array|string|null $value): string
    {
        if (null === $value || '' === $value) {
            return '';
        }

        if (\is_string($value)) {
            $decoded = json_decode($value, true);
            if (!\is_array($decoded)) {
                return $value;
            }
            $value = $decoded;
        }

        $country = (string) ($value['country'] ?? '');
        $region = (string) ($value['region'] ?? $value['province'] ?? '');
        $city = (string) ($value['city'] ?? '');
        $district = (string) ($value['district'] ?? $value['area'] ?? '');
        $detail = (string) ($value['detail'] ?? $value['address'] ?? $value['street'] ?? '');

        if ('' === $detail) {
            $detail = (string) ($value['detailAddress'] ?? '');
        }

        $tokens = [
            '{country}' => $this->countryLabel($country),
            '{region}' => $this->optionLabel($region),
            '{city}' => $this->optionLabel($city),
            '{district}' => $this->optionLabel($district),
            '{detail}' => $detail,
        ];

        $format = (string) ($this->config()['address_format'] ?? '{country} {region} {city} {detail}');
        $text = strtr($format, $tokens);

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }

    /**
     * 紧凑地址（省市区 + 详情），不套用格式 / compact address without the template.
     *
     * @param array<string, mixed> $value
     */
    public function compactAddress(array $value): string
    {
        $parts = [
            (string) ($value['country'] ?? ''),
            (string) ($value['region'] ?? $value['province'] ?? ''),
            (string) ($value['city'] ?? ''),
            (string) ($value['district'] ?? $value['area'] ?? ''),
            (string) ($value['detail'] ?? $value['address'] ?? $value['street'] ?? ''),
        ];

        return implode(' ', array_values(array_filter(array_map('trim', $parts), static fn (string $part): bool => '' !== $part)));
    }

    /** 国家代码转当前语言名称，无法识别时回退原值 / country code to its localized name. */
    private function countryLabel(string $code): string
    {
        if ('' === $code) {
            return '';
        }
        if (2 === \strlen($code) && ctype_alpha($code)) {
            try {
                return (string) \Symfony\Component\Intl\Countries::getName(strtoupper($code), \Locale::getDefault());
            } catch (\Throwable) {
                return $code;
            }
        }

        return $code;
    }

    /**
     * 选项值可能是代码（如省市区编码），显示时优先取标签；无标签时回退代码。
     * Option values may be codes; prefer a label when one can be resolved.
     */
    private function optionLabel(string $value): string
    {
        return $value;
    }

    /** 前端日期控件初始化参数 / bootstrap data for date controls. */
    public function pickerConfig(): array
    {
        return [
            'date' => $this->momentDateFormat(),
            'datetime' => $this->momentDateTimeFormat(),
            'time' => $this->momentTimeFormat(),
            'firstDay' => $this->firstDayOfWeek(),
        ];
    }
}
