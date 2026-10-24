<?php

namespace App\Controller\Api\Admin\App;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Platform\App;
use App\Entity\Platform\AppMember;
use App\Entity\Platform\View;
use App\Entity\Platform\WorkflowDefinition;
use App\Service\App\AppPermissionService;
use App\Service\App\AppPublishService;
use App\Service\App\AppService;
use App\Service\App\Build\AppBuildOrchestrator;
use App\Service\Workflow\WorkflowEngine;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 应用 API / Application API.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/app')]
class AppApiController extends BaseController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AppPublishService $publishService,
        private readonly AppPermissionService $permissionService,
        private readonly WorkflowEngine $workflowEngine,
    ) {}

    /**
     * 应用列表 / List apps.
     */
    #[Route('/list', name: 'api_app_list', methods: ['GET'])]
    public function list(Request $request, AppService $appService): ApiResponse
    {
        $apps = $appService->list($request->query->get('keyword'));
        $ids = array_map(static fn (App $app) => (string) $app->getId(), $apps);
        $counts = $appService->memberCounts($ids);

        return ApiResponse::success(json_encode(array_map(
            fn (App $app) => $this->serialize($app, $counts[(string) $app->getId()] ?? 0),
            $apps
        )));
    }

    /**
     * 创建应用 / Create an app.
     */
    #[Route('/create', name: 'api_app_create', methods: ['POST'])]
    public function create(Request $request, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->create($request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($this->serialize($app)), 200, 'app.msg.created');
    }

    /**
     * 更新应用 / Update an app.
     */
    #[Route('/{id}/update', name: 'api_app_update', methods: ['POST'])]
    public function update(string $id, Request $request, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->update($id, $request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($this->serialize($app)), 200, 'app.msg.updated');
    }

    /**
     * 归档应用 / Archive an app.
     */
    #[Route('/{id}/archive', name: 'api_app_archive', methods: ['POST'])]
    public function archive(string $id, AppService $appService): ApiResponse
    {
        try {
            $appService->archive($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.msg.archived');
    }

    /**
     * 应用上下文（AI 用）/ App context for AI.
     */
    #[Route('/{id}/context', name: 'api_app_context', methods: ['GET'])]
    public function context(string $id, AppService $appService): ApiResponse
    {
        try {
            $context = $appService->context($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($context));
    }

    /**
     * 生成构建方案（不执行）/ Produce a build plan (no execution).
     */
    #[Route('/{id}/plan', name: 'api_app_plan', methods: ['POST'])]
    public function plan(string $id, Request $request, AppService $appService, AppBuildOrchestrator $orchestrator): ApiResponse
    {
        $message = trim((string) ($request->toArray()['message'] ?? ''));
        if ($message === '') {
            return ApiResponse::error('', 'app.build.error.message_required');
        }

        try {
            $plan = $orchestrator->plan($appService->context($id), $message);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        } catch (\Throwable $e) {
            return ApiResponse::error('', 'app.build.error.plan_failed', $e->getMessage());
        }

        return ApiResponse::success(json_encode($plan));
    }

    /**
     * 执行构建方案 / Execute a build plan.
     */
    #[Route('/{id}/apply', name: 'api_app_apply', methods: ['POST'])]
    public function apply(string $id, Request $request, AppService $appService, AppBuildOrchestrator $orchestrator): ApiResponse
    {
        $plan = $request->toArray()['plan'] ?? null;
        if (!\is_array($plan)) {
            return ApiResponse::error('', 'app.build.error.plan_required');
        }

        try {
            $result = $orchestrator->apply($plan);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        } catch (\Throwable $e) {
            return ApiResponse::error('', 'app.build.error.apply_failed', $e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'app.build.msg.applied');
    }

    #[Route('/{id}/publish', name: 'api_app_publish', methods: ['POST'])]
    public function publish(string $id, AppService $appService): ApiResponse
    {
        try {
            $release = $this->publishService->publish($appService->require($id), $this->currentEmployeeId());
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode(['version' => $release->getVersion()]), 200, 'app.publish.msg.published');
    }

    #[Route('/{id}/releases', name: 'api_app_releases', methods: ['GET'])]
    public function releases(string $id, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->require($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($this->publishService->releases($app)));
    }

    #[Route('/{id}/rollback', name: 'api_app_rollback', methods: ['POST'])]
    public function rollback(string $id, Request $request, AppService $appService): ApiResponse
    {
        try {
            $this->publishService->rollback($appService->require($id), (int) ($request->toArray()['version'] ?? 0));
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.publish.msg.rolledback');
    }

    #[Route('/{id}/members', name: 'api_app_members', methods: ['GET'])]
    public function members(string $id, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->require($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        $members = $this->em->getRepository(AppMember::class)->findBy(['app' => $app]);

        return ApiResponse::success(json_encode(array_map(static fn (AppMember $m) => [
            'id' => (string) $m->getId(),
            'subjectType' => $m->getSubjectType(),
            'subjectId' => $m->getSubjectId(),
            'role' => $m->getRole(),
            'dataScope' => $m->getDataScope(),
        ], $members)));
    }

    #[Route('/{id}/members', name: 'api_app_member_set', methods: ['POST'])]
    public function setMember(string $id, Request $request, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->require($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        $data = $request->toArray();
        $member = new AppMember();
        $member->setApp($app)
            ->setSubjectType((string) ($data['subjectType'] ?? AppMember::SUBJECT_EMPLOYEE))
            ->setSubjectId((string) ($data['subjectId'] ?? ''))
            ->setRole((string) ($data['role'] ?? AppMember::ROLE_VIEWER))
            ->setDataScope(isset($data['dataScope']) ? (string) $data['dataScope'] : AppMember::SCOPE_SELF);
        $this->em->persist($member);
        $this->em->flush();

        return ApiResponse::success(json_encode(['id' => (string) $member->getId()]), 200, 'app.msg.updated');
    }

    #[Route('/members/{memberId}', name: 'api_app_member_delete', methods: ['DELETE'])]
    public function deleteMember(string $memberId): ApiResponse
    {
        $member = $this->em->getRepository(AppMember::class)->find($memberId);
        if ($member !== null) {
            $this->em->remove($member);
            $this->em->flush();
        }

        return ApiResponse::success();
    }

    private function currentEmployeeId(): ?string
    {
        $user = $this->getUser();

        return ($user !== null && method_exists($user, 'getId')) ? (string) $user->getId() : null;
    }

    #[Route('/{id}/restore', name: 'api_app_restore', methods: ['POST'])]
    public function restore(string $id, AppService $appService): ApiResponse
    {
        try {
            $appService->restore($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.msg.restored');
    }

    #[Route('/{id}/copy', name: 'api_app_copy', methods: ['POST'])]
    public function copy(string $id, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->copy($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode(['id' => (string) $app->getId()]), 200, 'app.msg.copied');
    }

    #[Route('/{id}/delete', name: 'api_app_delete', methods: ['POST'])]
    public function deleteApp(string $id, AppService $appService): ApiResponse
    {
        try {
            $appService->deleteApp($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'app.msg.deleted');
    }

    #[Route('/batch-archive', name: 'api_app_batch_archive', methods: ['POST'])]
    public function batchArchive(Request $request, AppService $appService): ApiResponse
    {
        $ids = (array) ($request->toArray()['ids'] ?? []);
        $count = 0;
        foreach ($ids as $id) {
            try {
                $appService->archive((string) $id);
                $count++;
            } catch (\Throwable) {
                // 跳过无效 ID / skip invalid ids
            }
        }

        return ApiResponse::success(json_encode(['archived' => $count]), 200, 'app.msg.archived');
    }

    #[Route('/{id}/create-form', name: 'api_app_create_form', methods: ['POST'])]
    public function createAppForm(string $id, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->require($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        $view = new View();
        $view->setName('app_form_'.substr((string) $app->getId(), 0, 8))
            ->setLabel($app->getName())
            ->setType('view')->setBuiltIn(false)->setCurrentVersion('1_0')
            ->setSectionConfig(['render_mode' => 'page'])
            ->setPath('apps/'.$app->getCode());

        $entityResource = $this->em->getRepository(\App\Entity\Platform\AppResource::class)
            ->findOneBy(['app' => $app, 'assetType' => 'entity']);
        if ($entityResource !== null) {
            $entity = $this->em->getRepository(\App\Entity\Platform\Entity::class)->find($entityResource->getAssetId());
            if ($entity !== null) {
                $view->setFormEntity($entity);
            }
        }

        $this->em->persist($view);
        $this->em->flush();
        $appService->attach($id, 'view', (string) $view->getId(), 'form');

        return ApiResponse::success(json_encode(['viewId' => (string) $view->getId()]), 200, 'app.builder.msg.form_created');
    }

    #[Route('/{id}/create-workflow', name: 'api_app_create_workflow', methods: ['POST'])]
    public function createWorkflow(string $id, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->require($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        $workflow = new WorkflowDefinition();
        $workflow->setName('app_flow_'.substr((string) $app->getId(), 0, 8))->setApp($app)->setVersion(1);
        $this->em->persist($workflow);
        $this->em->flush();

        $this->workflowEngine->saveSpec($workflow, ['nodes' => [
            ['key' => 'start', 'type' => 'start'],
            ['key' => 'approve', 'type' => 'approval', 'name' => '审批人', 'assignee' => ['by' => 'applicant']],
            ['key' => 'end', 'type' => 'end'],
        ]]);

        $formResource = $this->em->getRepository(\App\Entity\Platform\AppResource::class)
            ->findOneBy(['app' => $app, 'assetType' => 'view', 'role' => 'form']);
        if ($formResource !== null) {
            $view = $this->em->getRepository(View::class)->find($formResource->getAssetId());
            if ($view !== null) {
                $workflow->setFormView($view);
                $this->em->persist($workflow);
                $this->em->flush();
            }
        }

        $appService->attach($id, 'workflow', (string) $workflow->getId(), 'flow');

        return ApiResponse::success(json_encode(['workflowId' => (string) $workflow->getId()]), 200, 'app.builder.msg.workflow_created');
    }

    #[Route('/{id}/members/sync', name: 'api_app_members_sync', methods: ['POST'])]
    public function syncMembers(string $id, Request $request, AppService $appService): ApiResponse
    {
        try {
            $app = $appService->require($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        $data = $request->toArray();
        $role = (string) ($data['role'] ?? AppMember::ROLE_VIEWER);
        $allowedTypes = [
            AppMember::SUBJECT_EMPLOYEE,
            AppMember::SUBJECT_DEPARTMENT,
            AppMember::SUBJECT_POSITION,
            AppMember::SUBJECT_ROLE,
            'company',
            'corporation',
        ];

        // 主体：subjects=[{type,id}] 优先；兼容旧的 ids=[employeeId]
        $subjects = [];
        foreach ((array) ($data['subjects'] ?? []) as $subject) {
            $type = (string) ($subject['type'] ?? 'employee');
            $id = (string) ($subject['id'] ?? '');
            if ($id !== '' && \in_array($type, $allowedTypes, true)) {
                $subjects[] = ['type' => $type, 'id' => $id];
            }
        }
        if ($subjects === []) {
            foreach ((array) ($data['ids'] ?? []) as $subjectId) {
                if ((string) $subjectId !== '') {
                    $subjects[] = ['type' => AppMember::SUBJECT_EMPLOYEE, 'id' => (string) $subjectId];
                }
            }
        }

        foreach ($this->em->getRepository(AppMember::class)->findBy(['app' => $app, 'role' => $role]) as $member) {
            $this->em->remove($member);
        }
        $this->em->flush();

        foreach ($subjects as $subject) {
            $member = new AppMember();
            $member->setApp($app)
                ->setSubjectType($subject['type'])
                ->setSubjectId($subject['id'])
                ->setRole($role)
                ->setDataScope(AppMember::SCOPE_SELF);
            $this->em->persist($member);
        }
        $this->em->flush();

        return ApiResponse::success();
    }

    private function serialize(App $app, int $memberCount = 0): array
    {
        return [
            'id' => (string) $app->getId(),
            'code' => $app->getCode(),
            'name' => $app->getName(),
            'icon' => $app->getIcon(),
            'category' => $app->getCategory(),
            'description' => $app->getDescription(),
            'status' => $app->getStatus(),
            'currentRelease' => $app->getCurrentRelease(),
            'memberCount' => $memberCount,
            'updatedAt' => $app->getUpdatedAt()?->format('Y-m-d H:i:s'),
        ];
    }
}
