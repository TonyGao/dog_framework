<?php

namespace App\Controller\Api\Admin;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use Symfony\Component\HttpFoundation\Request;
use App\Service\System\CountryNameOverrides;
use App\Service\System\LanguageNames;
use Symfony\Component\Intl\Countries;
use Symfony\Component\Intl\Currencies;
use Symfony\Component\Intl\Locales;
use Symfony\Component\Intl\Timezones;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 国际化取值清单 / I18n value candidates.
 *
 * 供「显示条件」等场景的取值下拉使用（国家/语言/地区/时区/货币），取自 symfony/intl。
 * Value lists for condition value pickers, backed by symfony/intl.
 *
 * GET /api/admin/i18n/options?type=country|language|locale|timezone|currency&locale=zh_CN
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/i18n')]
class I18nOptionsApiController extends BaseController
{
    #[Route('/options', name: 'api_i18n_options', methods: ['GET'])]
    public function options(Request $request): ApiResponse
    {
        $type = (string) $request->query->get('type', 'country');
        $locale = (string) $request->query->get('locale', $request->getLocale());
        $locale = $locale !== '' ? str_replace('-', '_', $locale) : 'zh_CN';

        $names = $this->names($type, $locale);
        if ($names === []) {
            // 不支持的 locale 回退默认 / fall back when the locale is unsupported
            $names = $this->names($type, null);
        }

        $items = [];
        foreach ($names as $code => $label) {
            $items[] = ['value' => (string) $code, 'label' => (string) $label];
        }
        usort($items, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        return ApiResponse::success(json_encode($items));
    }

    /** @return array<string, string> */
    private function names(string $type, ?string $locale): array
    {
        try {
            switch ($type) {
                case 'language':
                    return LanguageNames::names($locale);
                case 'locale':
                    return Locales::getNames($locale);
                case 'timezone':
                    return Timezones::getNames($locale);
                case 'currency':
                    return Currencies::getNames($locale);
                case 'country':
                default:
                    return CountryNameOverrides::names($locale);
            }
        } catch (\Throwable $e) {
            return [];
        }
    }
}
