<?php

namespace App\Controller\Api\Admin\App;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Platform\AppCategory;
use App\Service\App\AppCategoryService;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 应用分类 API / Application category API.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/app/categories')]
class AppCategoryApiController extends BaseController
{
    #[Route('', name: 'api_app_categories', methods: ['GET'])]
    public function list(AppCategoryService $service): ApiResponse
    {
        return ApiResponse::success(json_encode(array_map(static fn (AppCategory $c) => [
            'id' => (string) $c->getId(),
            'name' => $c->getName(),
        ], $service->list())));
    }

    #[Route('', name: 'api_app_category_create', methods: ['POST'])]
    public function create(Request $request, AppCategoryService $service): ApiResponse
    {
        try {
            $category = $service->create((string) ($request->toArray()['name'] ?? ''));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode(['id' => (string) $category->getId()]), 200, 'app.category.msg.created');
    }

    #[Route('/reorder', name: 'api_app_category_reorder', methods: ['POST'])]
    public function reorder(Request $request, AppCategoryService $service): ApiResponse
    {
        $service->reorder((array) ($request->toArray()['ids'] ?? []));

        return ApiResponse::success('', 200, 'app.category.msg.reordered');
    }

    #[Route('/{id}/rename', name: 'api_app_category_rename', methods: ['POST'])]
    public function rename(string $id, Request $request, AppCategoryService $service): ApiResponse
    {
        try {
            $service->rename($id, (string) ($request->toArray()['name'] ?? ''));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.category.msg.renamed');
    }

    #[Route('/{id}', name: 'api_app_category_delete', methods: ['DELETE'])]
    public function delete(string $id, AppCategoryService $service): ApiResponse
    {
        try {
            $service->delete($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.category.msg.deleted');
    }
}
