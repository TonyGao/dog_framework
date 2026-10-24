<?php

namespace App\Controller\Admin\Workflow;

use App\Controller\BaseController;
use App\Entity\Platform\WorkflowDefinition;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 工作流页面 / Workflow pages.
 */
#[IsGranted('ROLE_ADMIN')]
class WorkflowController extends BaseController
{
    /**
     * 我的待办 / My todo center.
     */
    #[Route('/admin/workflow/todo', name: 'admin_workflow_todo')]
    public function todo(): Response
    {
        return $this->render('admin/workflow/todo.html.twig');
    }

    /**
     * 流程设计器 / Workflow designer.
     */
    #[Route('/admin/workflow/designer/{id}', name: 'admin_workflow_designer')]
    public function designer(string $id, EntityManagerInterface $em): Response
    {
        $workflow = $em->getRepository(WorkflowDefinition::class)->find($id);
        if ($workflow === null) {
            throw $this->createNotFoundException('Workflow not found');
        }

        return $this->render('admin/workflow/designer.html.twig', [
            'workflow' => $workflow,
            'specJson' => json_encode(
                $workflow->getSpec() ?: ['nodes' => []],
                JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
            ),
        ]);
    }
}
