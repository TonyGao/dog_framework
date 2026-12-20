<?php

namespace App\Twig;

use App\Service\System\SystemFormatService;
use Twig\Extension\AbstractExtension;
use Twig\TwigFilter;
use Twig\TwigFunction;

/**
 * 系统格式 Twig 扩展 / System format Twig extension.
 *
 * 模板中按系统基础配置输出日期、时间、数字和地址：
 * ef_date、ef_time、ef_datetime、ef_number、ef_address。
 * Render dates, times, numbers and addresses honoring the system configuration.
 */
class SystemFormatExtension extends AbstractExtension
{
    public function __construct(private readonly SystemFormatService $format)
    {
    }

    public function getFilters(): array
    {
        return [
            new TwigFilter('ef_date', [$this->format, 'formatDate']),
            new TwigFilter('ef_time', [$this->format, 'formatTime']),
            new TwigFilter('ef_datetime', [$this->format, 'formatDateTime']),
            new TwigFilter('ef_number', [$this->format, 'formatNumber']),
            new TwigFilter('ef_address', [$this->format, 'formatAddress']),
        ];
    }

    public function getFunctions(): array
    {
        return [
            new TwigFunction('ef_date', [$this->format, 'formatDate']),
            new TwigFunction('ef_time', [$this->format, 'formatTime']),
            new TwigFunction('ef_datetime', [$this->format, 'formatDateTime']),
            new TwigFunction('ef_number', [$this->format, 'formatNumber']),
            new TwigFunction('ef_address', [$this->format, 'formatAddress']),
            new TwigFunction('ef_picker_config', [$this->format, 'pickerConfig']),
            new TwigFunction('ef_country_name', [$this, 'countryName']),
        ];
    }

    /** 国家代码转当前语言名称 / localized country name for a code. */
    public function countryName(?string $code, ?string $locale = null): string
    {
        $code = strtoupper(trim((string) $code));
        if (2 !== \strlen($code) || !ctype_alpha($code)) {
            return '';
        }
        try {
            return (string) \Symfony\Component\Intl\Countries::getName($code, $locale ?: \Locale::getDefault());
        } catch (\Throwable) {
            return $code;
        }
    }
}
