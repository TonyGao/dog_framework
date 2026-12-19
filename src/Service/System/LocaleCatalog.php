<?php

namespace App\Service\System;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Intl\Locales;

/**
 * 可用语言目录：配置的基础语言 + translations/messages.<locale>.yaml 自动发现的语言包
 * Supported locale catalog: configured locales plus language packs discovered under translations/.
 */
class LocaleCatalog
{
    /** @param string[] $configuredLocales */
    public function __construct(
        #[Autowire('%kernel.project_dir%')]
        private readonly string $projectDir,
        #[Autowire('%app.supported_locales%')]
        private readonly array $configuredLocales,
    ) {
    }

    /**
     * @return string[]
     */
    public function getSupportedLocales(): array
    {
        $locales = array_values(array_unique(array_map('strval', $this->configuredLocales)));

        foreach (glob($this->projectDir.'/translations/messages.*.yaml') ?: [] as $file) {
            if (preg_match('/^messages\.([A-Za-z]{2,3}(?:_[A-Za-z0-9]+)?)\.yaml$/', basename($file), $matches)) {
                $locale = $matches[1];
                if (\strlen($locale) <= 20 && !\in_array($locale, $locales, true)) {
                    $locales[] = $locale;
                }
            }
        }

        return $locales;
    }

    /**
     * 归一化并校验 locale；非法值返回 null / normalize and validate a locale.
     */
    public function normalizeLocale(string $locale): ?string
    {
        $locale = trim($locale);
        if ('' === $locale) {
            return null;
        }

        $supported = $this->getSupportedLocales();
        $candidates = [$locale, str_replace('-', '_', $locale)];
        foreach ($candidates as $candidate) {
            if (\in_array($candidate, $supported, true)) {
                return $candidate;
            }
        }

        // 前缀匹配（pt_PT → pt_BR、en_US → en）/ prefix match fallback
        $prefix = strtolower(explode('_', str_replace('-', '_', $locale))[0]);
        foreach ($supported as $item) {
            if (strtolower(explode('_', $item)[0]) === $prefix) {
                return $item;
            }
        }

        return null;
    }

    /**
     * 语言切换器选项，标签使用该语言自身的名称 / locale switcher options using native names.
     *
     * @return array<int, array{value: string, label: string}>
     */
    public function getLocaleOptions(?string $displayLocale = null): array
    {
        $options = [];
        foreach ($this->getSupportedLocales() as $code) {
            $label = $code;
            try {
                $label = (string) Locales::getName($code, $code);
            } catch (\Throwable) {
                // 回退到显示语言名称 / fall back below
            }
            if ('' === $label || $label === $code) {
                try {
                    $label = (string) Locales::getName($code, $displayLocale ?: 'en');
                } catch (\Throwable) {
                    $label = $code;
                }
            }
            $options[] = ['value' => $code, 'label' => $label];
        }

        return $options;
    }
}
