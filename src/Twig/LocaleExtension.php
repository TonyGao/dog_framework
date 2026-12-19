<?php

namespace App\Twig;

use App\Service\System\LocaleCatalog;
use Twig\Extension\AbstractExtension;
use Twig\TwigFunction;

/**
 * 语言切换器 Twig 扩展 / locale switcher Twig extension.
 */
class LocaleExtension extends AbstractExtension
{
    public function __construct(private readonly LocaleCatalog $catalog)
    {
    }

    public function getFunctions(): array
    {
        return [
            new TwigFunction('ef_supported_locales', [$this, 'supportedLocales']),
        ];
    }

    /** @return array<int, array{value: string, label: string}> */
    public function supportedLocales(): array
    {
        return $this->catalog->getLocaleOptions();
    }
}
