<?php

namespace App\Controller\Admin\Platform;

use App\Entity\Organization\Employee;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\View;
use App\Service\App\AppPermissionService;
use App\Service\App\RecordScope;
use App\Service\App\RecordScopeResolver;
use App\Service\Form\FormFieldRenderer;
use App\Service\Form\FormLayoutService;
use App\Service\Form\FormSubmissionService;
use App\Service\System\SystemBasicConfigService;
use App\Service\System\SystemFormatService;
use App\Service\Platform\View\ViewPathResolver;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Mapping\ClassMetadata;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * 表单视图页面/片段渲染入口：
 * - GET  /views/{id}            page 形态独立整页
 * - POST /views/{id}            提交表单（绑定生成模型时落库并触发工作流）
 * - GET  /api/views/{id}/form   表单片段（非 Twig 宿主/异步引入）
 */
class ViewPageController extends AbstractController
{
    public function __construct(
        private readonly FormLayoutService $formLayoutService,
        private readonly EntityManagerInterface $em,
        private readonly AppPermissionService $permissionService,
        private readonly RecordScope $recordScope,
        private readonly RecordScopeResolver $scopeResolver,
    ) {}

    #[Route('/api/admin/platform/view/{id}/render-mode', name: 'api_view_render_mode', methods: ['POST'])]
    public function setRenderMode(string $id, Request $request): Response
    {
        $view = $this->em->getRepository(View::class)->find($id);
        if (!$view) {
            return $this->json(['error' => 'msg.view.not_found'], 404);
        }

        $mode = (string) ($request->toArray()['mode'] ?? '');
        if (!in_array($mode, ['page', 'fragment'], true)) {
            return $this->json(['error' => 'msg.view.invalid_render_mode'], 400);
        }

        $sc = $view->getSectionConfig() ?? [];
        $sc['render_mode'] = $mode;
        $view->setSectionConfig($sc);
        $this->em->flush();

        return $this->json(['ok' => true, 'render_mode' => $mode]);
    }

    #[Route('/views/{id}', name: 'platform_view_page', methods: ['GET', 'POST'])]
    public function page(
        string $id,
        Request $request,
        TranslatorInterface $translator,
        FormFieldRenderer $renderer,
        ViewPathResolver $pathResolver,
        FormSubmissionService $submissionService,
    ): Response {
        $view = $this->em->getRepository(View::class)->find($id);
        if (!$view || !$view->getFormEntity()) {
            throw $this->createNotFoundException('视图不存在或未绑定模型');
        }

        $fqn = $view->getFormEntity()->getFqn();
        $recordId = (string) $request->query->get('record', '');
        $isNew = '' === $recordId;

        if ($isNew) {
            $data = class_exists($fqn) ? new $fqn() : (object) [];
        } else {
            $data = class_exists($fqn) ? $this->em->getRepository($fqn)->find($recordId) : null;
            if (null === $data) {
                throw $this->createNotFoundException('记录不存在');
            }
        }

        $user = $this->getUser();
        $employee = $user instanceof Employee ? $user : null;

        // 行级数据范围：编辑/查看他人记录按应用成员范围拦截 / row-level scope
        if (!$isNew) {
            $resolved = $this->scopeResolver->resolve($view, $employee);
            if (!$this->recordScope->allows($data, $resolved)) {
                throw new AccessDeniedHttpException($translator->trans('msg.view.no_permission'));
            }
        }

        $version = $pathResolver->currentVersion($view);
        $sectionConfig = $view->getSectionConfig() ?? [];
        $built = $renderer->build($view, $data, $sectionConfig['theme'] ?? [], $version);

        // 应用成员权限（未挂到应用的设计器视图不受限）/ app membership guard
        $this->guardAppAccess($view, $request->isMethod('POST') ? ($isNew ? 'create' : 'edit') : 'view', $translator);

        $status = 200;
        if ($request->isMethod('POST')) {
            if (!$submissionService->supports($view)) {
                return new Response($translator->trans('msg.view.form_not_generated'), 400);
            }

            $form = $built['form'];
            $form->handleRequest($request);
            if ($form->isSubmitted() && $form->isValid()) {
                $startedBy = $employee ? (string) $employee->getId() : null;
                $submissionService->persist($view, $data, $startedBy, $version, $isNew, $employee);

                return $this->redirectToRoute('platform_view_record', [
                    'id' => $id,
                    'recordId' => (string) $data->getId(),
                    'saved' => 1,
                ]);
            }

            // 校验失败：同页回显错误 / validation failed: re-render with errors
            $status = 422;
        }

        $content = $this->formLayoutService->renderPage($view, $data, [
            'built' => $built,
            'version' => $version,
        ]);

        if (1 === $request->query->getInt('saved')) {
            $content = $this->successBanner($translator->trans('msg.view.record_saved')).$content;
        }

        // 历史记录编辑提示：记录钉定的版本与当前版本不同 / editing an older pinned record
        if (!$isNew && method_exists($data, 'getSchemaVersion')) {
            $recordVersion = (string) $data->getSchemaVersion();
            if ('' !== $recordVersion && $recordVersion !== $version) {
                $content = $this->warningBanner($translator->trans('msg.view.record_version_hint', [
                    '%record%' => $recordVersion,
                    '%current%' => $version,
                ])).$content;
            }
        }

        $response = $this->render('admin/platform/view/view_page.html.twig', [
            'viewName' => $view->getLabel() ?: $view->getName(),
            'content' => $content,
        ]);
        $response->setStatusCode($status);

        return $response;
    }

    #[Route('/views/{id}/records', name: 'platform_view_records', methods: ['GET'])]
    public function records(string $id, Request $request, TranslatorInterface $translator, FormSubmissionService $submissionService, SystemFormatService $formats, SystemBasicConfigService $basicConfig): Response
    {
        [$view, $error] = $this->requireGeneratedView($id, $translator, $submissionService);
        if (null === $view) {
            return $error;
        }
        $this->guardAppAccess($view, 'view', $translator);

        $entity = $view->getFormEntity();
        $fqn = (string) $entity->getFqn();
        $repo = $this->em->getRepository($fqn);
        $meta = $this->em->getClassMetadata($fqn);

        $page = max(1, $request->query->getInt('page', 1));
        $perPage = (int) ($basicConfig->getConfig()['default_page_size'] ?? 20);
        $order = $meta->hasField('createdAt') ? ['createdAt' => 'DESC'] : ['id' => 'DESC'];

        $user = $this->getUser();
        $employee = $user instanceof Employee ? $user : null;
        $resolved = $this->scopeResolver->resolve($view, $employee);
        $criteria = $this->recordScope->criteria($resolved);

        $rows = $repo->findBy($criteria, $order, $perPage, ($page - 1) * $perPage);
        $total = $repo->count($criteria);

        $properties = $this->em->getRepository(\App\Entity\Platform\EntityProperty::class)
            ->findBy(['entity' => $entity, 'businessField' => true], ['orderNum' => 'ASC']);

        $records = [];
        foreach ($rows as $row) {
            $cells = [];
            foreach ($properties as $property) {
                $cells[] = $this->propertyValue($row, (string) $property->getPropertyName(), $translator, $formats, $meta);
            }
            $records[] = ['id' => (string) $row->getId(), 'cells' => $cells];
        }

        return $this->render('admin/platform/view/view_records.html.twig', [
            'viewName' => $view->getLabel() ?: $view->getName(),
            'viewId' => $id,
            'columns' => array_map(static fn ($p) => $p->getComment() ?: $p->getPropertyName(), $properties),
            'records' => $records,
            'total' => $total,
            'page' => $page,
            'perPage' => $perPage,
        ]);
    }

    #[Route('/views/{id}/records/{recordId}', name: 'platform_view_record', methods: ['GET'])]
    public function record(
        string $id,
        string $recordId,
        Request $request,
        TranslatorInterface $translator,
        FormSubmissionService $submissionService,
        \App\Service\Form\RecordSchemaResolver $schemaResolver,
        SystemFormatService $formats,
    ): Response {
        [$view, $error] = $this->requireGeneratedView($id, $translator, $submissionService);
        if (null === $view) {
            return $error;
        }
        $this->guardAppAccess($view, 'view', $translator);

        $entity = $view->getFormEntity();
        $fqn = (string) $entity->getFqn();
        $record = class_exists($fqn) ? $this->em->getRepository($fqn)->find($recordId) : null;
        if (null === $record) {
            throw $this->createNotFoundException('记录不存在');
        }

        $user = $this->getUser();
        $employee = $user instanceof Employee ? $user : null;
        $resolved = $this->scopeResolver->resolve($view, $employee);
        if (!$this->recordScope->allows($record, $resolved)) {
            throw new AccessDeniedHttpException($translator->trans('msg.view.no_permission'));
        }

        $resolved = $schemaResolver->resolve($view, $record);

        $meta = $this->em->getClassMetadata($fqn);
        $fields = [];
        foreach ($resolved['fields'] as $field) {
            $fields[] = [
                'label' => $field['label'],
                'value' => $this->propertyValue($record, $field['name'], $translator, $formats, $meta),
            ];
        }

        return $this->render('admin/platform/view/view_record.html.twig', [
            'viewName' => $view->getLabel() ?: $view->getName(),
            'viewId' => $id,
            'recordId' => $recordId,
            'fields' => $fields,
            'schemaVersion' => $resolved['version'],
            'saved' => 1 === $request->query->getInt('saved'),
        ]);
    }

    /**
     * 仅允许「生成模型」视图（P4）/ only views backed by a generated model.
     *
     * @return array{0: ?View, 1: Response}
     */
    private function requireGeneratedView(string $id, TranslatorInterface $translator, FormSubmissionService $submissionService): array
    {
        $view = $this->em->getRepository(View::class)->find($id);
        if (!$view || !$view->getFormEntity() || !$submissionService->supports($view)) {
            return [null, new Response($translator->trans('msg.view.form_not_generated'), 400)];
        }

        return [$view, new Response()];
    }

    /**
     * 应用成员权限：视图挂在应用上时按 AppMember 判定；独立视图（设计器预览）不受限。
     * App membership guard for views attached to an app; standalone views stay open.
     */
    private function guardAppAccess(View $view, string $action, TranslatorInterface $translator): void
    {
        $resource = $this->em->getRepository(AppResource::class)->findOneBy([
            'assetType' => AppResource::TYPE_VIEW,
            'assetId' => (string) $view->getId(),
        ]);
        if (null === $resource) {
            return;
        }

        $user = $this->getUser();
        $employee = $user instanceof Employee ? $user : null;
        if (!$this->isGranted('ROLE_ADMIN') && !$this->permissionService->can($employee, $resource->getApp(), $action)) {
            throw new AccessDeniedHttpException($translator->trans('msg.view.no_permission'));
        }
    }

    private function propertyValue(object $row, string $name, TranslatorInterface $translator, SystemFormatService $formats, ?ClassMetadata $meta = null): string
    {
        $getter = 'get'.str_replace('_', '', ucwords($name, '_'));
        if (!method_exists($row, $getter)) {
            return '';
        }

        try {
            $value = $row->{$getter}();
        } catch (\Throwable) {
            return '';
        }

        $type = (null !== $meta && $meta->hasField($name)) ? (string) $meta->getTypeOfField($name) : '';

        if ($value instanceof \DateTimeInterface) {
            return match ($type) {
                'date_immutable', 'date' => $formats->formatDate($value),
                'time_immutable', 'time' => $formats->formatTime($value),
                default => $formats->formatDateTime($value),
            };
        }
        if (\is_bool($value)) {
            return $value ? $translator->trans('common.yes') : '';
        }
        if (\is_array($value)) {
            if (isset($value['country']) || isset($value['province']) || isset($value['region'])) {
                return $formats->formatAddress($value);
            }

            return (string) json_encode($value, JSON_UNESCAPED_UNICODE);
        }
        if (\is_string($value) && \in_array($type, ['json', 'json_array'], true)) {
            $decoded = json_decode($value, true);
            if (\is_array($decoded) && (isset($decoded['country']) || isset($decoded['province']) || isset($decoded['region']))) {
                return $formats->formatAddress($decoded);
            }
        }
        if (\in_array($type, ['decimal', 'float'], true) && is_numeric($value)) {
            return $formats->formatNumber($value, 2);
        }

        return (string) ($value ?? '');
    }

    private function successBanner(string $message): string
    {
        return '<div class="ef-callout" style="margin-bottom:16px;padding:10px 14px;border-radius:6px;'
            .'background:#f0f9eb;border:1px solid #c2e7b0;color:#2f7d1f;font-size:13px;">'
            .htmlspecialchars($message, ENT_QUOTES)
            .'</div>';
    }

    private function warningBanner(string $message): string
    {
        return '<div class="ef-callout" style="margin-bottom:16px;padding:10px 14px;border-radius:6px;'
            .'background:#fff7e8;border:1px solid #ffcf8b;color:#7d4e00;font-size:13px;">'
            .htmlspecialchars($message, ENT_QUOTES)
            .'</div>';
    }


    #[Route('/api/views/{id}/form', name: 'api_view_form_fragment', methods: ['GET'])]
    public function formFragment(string $id): Response
    {
        $view = $this->em->getRepository(View::class)->find($id);
        if (!$view || !$view->getFormEntity()) {
            throw $this->createNotFoundException('视图不存在或未绑定模型');
        }

        $fqn = $view->getFormEntity()->getFqn();
        $data = class_exists($fqn) ? new $fqn() : (object) [];

        $html = $this->formLayoutService->renderFragment($view, $data, ['width' => 800]);

        return new Response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    /**
     * 独立整页预览：不加后台布局/宽度限制，裸页面呈现视图设计（脚本、全宽、3D 均可正常）。
     * 适用于任何视图（表单或普通视图）。可刷新、可收藏。
     */
    #[Route('/views/{id}/preview', name: 'platform_view_preview', methods: ['GET'])]
    public function preview(string $id): Response
    {
        $view = $this->em->getRepository(View::class)->find($id);
        if (!$view) {
            throw $this->createNotFoundException('视图不存在');
        }

        $data = (object) [];
        if ($view->getFormEntity()) {
            $fqn = $view->getFormEntity()->getFqn();
            if ($fqn && class_exists($fqn)) {
                $data = new $fqn();
            }
        }

        $content = $this->formLayoutService->renderPage($view, $data);

        // 用基础布局渲染，带上框架的 CSS/JS，保证表单控件（如用户选择器）样式与交互正常 /
        // render through the base layout so framework CSS/JS are included and controls work.
        return $this->render('admin/platform/view/preview.html.twig', [
            'view' => $view,
            'content' => $content,
        ]);
    }
}
