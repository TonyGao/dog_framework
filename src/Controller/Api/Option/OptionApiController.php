<?php

namespace App\Controller\Api\Option;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Service\Organization\Option\OptionResolver;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 选项运行时 API / Runtime option API.
 *
 * 供前端与其它模块按 code 获取选项（支持版本、语言、级联）。
 * Serves options by code for the frontend and other modules (version/locale/cascade aware).
 */
#[IsGranted('IS_AUTHENTICATED_FULLY')]
#[Route('/api/option')]
class OptionApiController extends BaseController
{
    #[Route('/{code}', name: 'api_option_resolve', methods: ['GET'])]
    public function resolve(string $code, Request $request, OptionResolver $resolver): ApiResponse
    {
        $opts = [
            'version' => $request->query->get('version', 'latest'),
            'locale' => $request->query->get('locale'),
            'parentValue' => $request->query->get('parent'),
            'flatten' => $request->query->getBoolean('flatten'),
        ];

        return ApiResponse::success(json_encode($resolver->resolve($code, $opts)));
    }

    #[Route('/{code}/label', name: 'api_option_label', methods: ['GET'])]
    public function label(string $code, Request $request, OptionResolver $resolver): ApiResponse
    {
        $values = array_filter(array_map('trim', explode(',', (string) $request->query->get('values', ''))));
        $locale = $request->query->get('locale');
        $version = $request->query->get('version', 'latest');
        $out = [];
        foreach ($values as $value) {
            $out[$value] = $resolver->label($code, $value, $locale, $version);
        }

        return ApiResponse::success(json_encode($out));
    }
}
