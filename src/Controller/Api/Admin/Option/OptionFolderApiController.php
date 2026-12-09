<?php

namespace App\Controller\Api\Admin\Option;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Service\Organization\Option\OptionSetService;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 选项集目录 API / Option-set folder API.
 *
 * 目录属于命名空间，可多级嵌套；选项集通过 folderId 挂到目录下。
 * Folders belong to a namespace and can nest; option sets attach via folderId.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/option/folders')]
class OptionFolderApiController extends BaseController
{
    #[Route('', name: 'api_option_folders', methods: ['GET'])]
    public function list(Request $request, OptionSetService $service): ApiResponse
    {
        return ApiResponse::success(json_encode($service->listFolders($request->query->get('namespace'))));
    }

    #[Route('', name: 'api_option_folder_create', methods: ['POST'])]
    public function create(Request $request, OptionSetService $service): ApiResponse
    {
        try {
            $folder = $service->createFolder($request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($service->folderToArray($folder)), 200, 'option.msg.folder_created');
    }

    #[Route('/{id}', name: 'api_option_folder_update', methods: ['PUT'])]
    public function update(string $id, Request $request, OptionSetService $service): ApiResponse
    {
        try {
            $folder = $service->updateFolder($id, $request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($service->folderToArray($folder)), 200, 'option.msg.folder_updated');
    }

    #[Route('/{id}', name: 'api_option_folder_delete', methods: ['DELETE'])]
    public function delete(string $id, OptionSetService $service): ApiResponse
    {
        try {
            $service->deleteFolder($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'option.msg.folder_deleted');
    }
}
