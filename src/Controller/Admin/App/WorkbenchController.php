<?php

namespace App\Controller\Admin\App;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Organization\Employee;
use App\Service\App\Workbench\WorkbenchService;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 工作台页面与数据 / Workbench page and data.
 */
#[IsGranted('ROLE_ADMIN')]
class WorkbenchController extends BaseController
{
    #[Route('/admin/workbench', name: 'admin_workbench')]
    public function page(): Response
    {
        return $this->render('admin/app/workbench.html.twig');
    }

    #[Route('/api/admin/workbench', name: 'api_workbench', methods: ['GET'])]
    public function data(WorkbenchService $workbenchService): ApiResponse
    {
        $user = $this->getUser();
        $result = $workbenchService->resolveForCurrentUser($user instanceof Employee ? $user : null);

        return ApiResponse::success(json_encode($result ?? ['elements' => []]));
    }
}
