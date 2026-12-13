<?php

namespace App\Controller\Api;

use App\Service\Form\CountryRegionOptions;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 国家 → 地区/州省：按国家读取一级行政区 / ISO 3166-2 subdivisions for one country.
 *
 * 运行期表单的普通用户也要能加载，因此放在 /api/i18n 而不是 /api/admin。
 * Regular form users must be able to load it at runtime, so it lives under /api/i18n.
 */
#[IsGranted('ROLE_USER')]
class I18nRegionsApiController
{
    #[Route('/api/i18n/regions', name: 'api_i18n_regions', methods: ['GET'])]
    public function regions(Request $request): ApiResponse
    {
        $country = strtoupper((string) $request->query->get('country', ''));
        if (!preg_match('/^[A-Z]{2}$/', $country)) {
            return ApiResponse::success('[]');
        }

        return ApiResponse::success(json_encode(CountryRegionOptions::regions($country, $request->getLocale())));
    }

    /** 中国城市/区县 / Chinese cities for one province. */
    #[Route('/api/i18n/cities', name: 'api_i18n_cities', methods: ['GET'])]
    public function cities(Request $request): ApiResponse
    {
        $country = strtoupper((string) $request->query->get('country', ''));
        $region = strtoupper((string) $request->query->get('region', ''));
        if (!preg_match('/^[A-Z]{2}$/', $country) || !preg_match('/^[A-Z]{2}-[A-Z0-9]{1,3}$/', $region)) {
            return ApiResponse::success('[]');
        }

        return ApiResponse::success(json_encode(CountryRegionOptions::cities($country, $region, $request->getLocale())));
    }
}
