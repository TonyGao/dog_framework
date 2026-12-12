<?php

namespace App\Controller\Api\Admin\Option;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Service\Organization\Option\OptionConfig;
use App\Service\Organization\Option\ViewOptionBindingService;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 表单字段与选项集绑定 API / Form-field option binding API.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/option')]
class OptionBindingApiController extends BaseController
{
    #[Route('/config', name: 'api_option_config', methods: ['GET'])]
    public function config(OptionConfig $config): ApiResponse
    {
        return ApiResponse::success(json_encode(['multiTenantIsolation' => $config->isMultiTenant()]));
    }

    #[Route('/config', name: 'api_option_config_save', methods: ['POST'])]
    public function saveConfig(Request $request, OptionConfig $config): ApiResponse
    {
        $config->setMultiTenant((bool) ($request->toArray()['multiTenantIsolation'] ?? false));

        return ApiResponse::success(json_encode(['multiTenantIsolation' => $config->isMultiTenant()]), 200, 'option.msg.config_saved');
    }

    #[Route('/views', name: 'api_option_views', methods: ['GET'])]
    public function views(ViewOptionBindingService $service): ApiResponse
    {
        return ApiResponse::success(json_encode($service->listViews()));
    }

    #[Route('/views/{id}/fields', name: 'api_option_view_fields', methods: ['GET'])]
    public function fields(string $id, ViewOptionBindingService $service): ApiResponse
    {
        try {
            return ApiResponse::success(json_encode($service->listFields($id)));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }
    }

    /**
     * 解析表单字段可选值（工作流/AI 取值）/ Resolve a field's options for workflow/AI.
     */
    #[Route('/field-options', name: 'api_option_field_options', methods: ['GET'])]
    public function fieldOptions(Request $request, ViewOptionBindingService $service): ApiResponse
    {
        $viewId = (string) $request->query->get('viewId', '');
        $fieldName = (string) $request->query->get('fieldName', '');

        return ApiResponse::success(json_encode($service->resolveFieldOptions($viewId, $fieldName)));
    }

    /** 视图编辑器：读取字段绑定 / Editor: read a field's binding. */
    #[Route('/views/{id}/field-binding', name: 'api_option_field_binding', methods: ['GET'])]
    public function fieldBinding(string $id, Request $request, ViewOptionBindingService $service): ApiResponse
    {
        return ApiResponse::success(json_encode($service->getFieldBinding($id, (string) $request->query->get('fieldName', ''))));
    }

    /** 视图编辑器：按字段名绑定 / Editor: bind by field name. */
    #[Route('/views/{id}/field-binding', name: 'api_option_field_binding_save', methods: ['POST'])]
    public function fieldBindingSave(string $id, Request $request, ViewOptionBindingService $service): ApiResponse
    {
        $payload = $request->toArray();
        try {
            $result = $service->bindByFieldName($id, (string) ($payload['fieldName'] ?? ''), $payload);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'option.msg.bound');
    }

    /** 视图编辑器：按字段名提升为选项集 / Editor: promote by field name. */
    #[Route('/views/{id}/field-promote', name: 'api_option_field_promote_name', methods: ['POST'])]
    public function fieldPromote(string $id, Request $request, ViewOptionBindingService $service): ApiResponse
    {
        $payload = $request->toArray();
        try {
            $result = $service->promoteByFieldName(
                $id,
                (string) ($payload['fieldName'] ?? ''),
                isset($payload['name']) ? (string) $payload['name'] : null,
                $payload
            );
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'option.msg.promoted');
    }

    /**
     * 视图编辑器：直接编辑引用选项集的选项（保存并发布新版本）。
     * Editor: edit the referenced set's items and publish a new version.
     */
    #[Route('/views/{id}/field-options', name: 'api_option_field_options_save', methods: ['POST'])]
    public function saveFieldOptions(string $id, Request $request, ViewOptionBindingService $service): ApiResponse
    {
        $payload = $request->toArray();
        try {
            $result = $service->saveFieldOptions(
                $id,
                (string) ($payload['fieldName'] ?? ''),
                (array) ($payload['choices'] ?? []),
                isset($payload['note']) ? (string) $payload['note'] : null
            );
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'option.msg.updated');
    }

    #[Route('/fields/{fieldId}/bind', name: 'api_option_field_bind', methods: ['POST'])]
    public function bind(string $fieldId, Request $request, ViewOptionBindingService $service): ApiResponse
    {
        try {
            $field = $service->bind($fieldId, $request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }

        return ApiResponse::success(json_encode(['id' => (string) $field->getId()]), 200, 'option.msg.bound');
    }

    #[Route('/fields/{fieldId}/promote', name: 'api_option_field_promote', methods: ['POST'])]
    public function promote(string $fieldId, ViewOptionBindingService $service): ApiResponse
    {
        try {
            $result = $service->promote($fieldId);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'option.msg.promoted');
    }

    #[Route('/views/{id}/upgrade', name: 'api_option_view_upgrade', methods: ['POST'])]
    public function upgrade(string $id, ViewOptionBindingService $service): ApiResponse
    {
        try {
            $result = $service->upgrade($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::fail($e->getMessage());
        }

        return ApiResponse::success(json_encode($result), 200, 'option.msg.upgraded');
    }
}
