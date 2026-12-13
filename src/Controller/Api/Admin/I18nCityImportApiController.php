<?php

namespace App\Controller\Api\Admin;

use App\Controller\Api\ApiResponse;
use App\Service\Form\CityDataImporter;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 按国家导入城市数据（管理员一键导入）/ Import city data for a country (admin).
 */
#[IsGranted('ROLE_ADMIN')]
class I18nCityImportApiController
{
    #[Route('/api/admin/i18n/cities/import', name: 'api_admin_i18n_cities_import', methods: ['POST'])]
    public function import(Request $request, CityDataImporter $importer): ApiResponse
    {
        $payload = $request->toArray();
        try {
            $result = $importer->import((string) ($payload['country'] ?? ''));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        } catch (\RuntimeException $e) {
            return ApiResponse::fail($e->getMessage());
        } catch (\Throwable $e) {
            return ApiResponse::fail('i18n.err.city_import_failed');
        }

        return ApiResponse::success(json_encode($result), 200, 'i18n.msg.cities_imported');
    }
}
