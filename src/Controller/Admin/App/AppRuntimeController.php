<?php

namespace App\Controller\Admin\App;

use App\Entity\Organization\Employee;
use App\Entity\Platform\App;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\View;
use App\Service\App\AppPermissionService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * 应用运行时入口 / application runtime entry.
 *
 * 应用中心点「使用」进入：校验应用成员权限后，跳到表单记录列表（无模型则跳到填写页）。
 * Entered from the App Center: checks membership, then opens the record list (or the
 * form when the model is not published yet).
 */
class AppRuntimeController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AppPermissionService $permissionService,
    ) {}

    #[Route('/app/{id}', name: 'app_runtime', methods: ['GET'])]
    public function index(string $id, TranslatorInterface $translator): Response
    {
        $app = $this->em->getRepository(App::class)->find($id);
        if (!$app) {
            throw $this->createNotFoundException('app not found');
        }

        $user = $this->getUser();
        $employee = $user instanceof Employee ? $user : null;
        if (!$this->isGranted('ROLE_ADMIN') && !$this->permissionService->can($employee, $app, 'view')) {
            throw new AccessDeniedHttpException($translator->trans('msg.view.no_permission'));
        }

        $formView = null;
        $listView = null;
        foreach ($this->em->getRepository(AppResource::class)->findBy(['app' => $app]) as $resource) {
            if (AppResource::TYPE_VIEW !== $resource->getAssetType()) {
                continue;
            }
            if (AppResource::ROLE_FORM === $resource->getRole()) {
                $formView = $this->em->getRepository(View::class)->find($resource->getAssetId());
            } elseif (AppResource::ROLE_LIST === $resource->getRole()) {
                $listView = $this->em->getRepository(View::class)->find($resource->getAssetId());
            }
        }

        // 已发布模型：直接进入记录列表；未发布模型：提示尚未就绪
        // Published model opens the record list; otherwise show a "not ready" page.
        if ($formView !== null && $formView->getFormEntity() !== null) {
            return $this->redirectToRoute('platform_view_records', ['id' => (string) $formView->getId()]);
        }

        if ($listView !== null && $listView->getFormEntity() !== null) {
            return $this->redirectToRoute('platform_view_records', ['id' => (string) $listView->getId()]);
        }

        return $this->render('admin/app/runtime.html.twig', [
            'application' => $app,
            'notPublished' => null !== $formView || null !== $listView,
        ]);
    }
}
