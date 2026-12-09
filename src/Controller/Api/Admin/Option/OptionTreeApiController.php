<?php

namespace App\Controller\Api\Admin\Option;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Service\Organization\Option\OptionSetService;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 选项树移动 API / Option tree move API.
 *
 * 拖动目录或选项集时统一走这里，服务端负责校验命名空间、循环并重排 orderNum。
 * Drag-and-drop of folders/option sets goes through here; the service validates
 * namespace/cycles and re-numbers orderNum.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/option/tree')]
class OptionTreeApiController extends BaseController
{
    #[Route('/move', name: 'api_option_tree_move', methods: ['POST'])]
    public function move(Request $request, OptionSetService $service): ApiResponse
    {
        try {
            $result = $service->moveNode($request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'option.msg.tree_moved');
    }
}
