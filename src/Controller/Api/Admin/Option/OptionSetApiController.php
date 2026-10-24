<?php

namespace App\Controller\Api\Admin\Option;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Platform\OptionSet;
use App\Security\Voter\OptionSetVoter;
use App\Service\Organization\Option\OptionSetService;
use App\Service\Organization\Option\OptionValueConverter;
use App\Service\Organization\Option\OptionValueType;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 选项集管理 API / Option set admin API.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/option/sets')]
class OptionSetApiController extends BaseController
{
    /**
     * 载入并鉴权选项集 / Load and authorize the option set.
     */
    private function guard(OptionSetService $service, string $id): ?OptionSet
    {
        $set = $service->getSet($id);
        if (null === $set) {
            return null;
        }
        $this->denyAccessUnlessGranted(OptionSetVoter::MANAGE, $set);

        return $set;
    }
    #[Route('', name: 'api_option_sets', methods: ['GET'])]
    public function list(Request $request, OptionSetService $service): ApiResponse
    {
        return ApiResponse::success(json_encode($service->listSets(
            $request->query->get('namespace'),
            $request->query->get('q')
        )));
    }

    #[Route('', name: 'api_option_set_create', methods: ['POST'])]
    public function create(Request $request, OptionSetService $service): ApiResponse
    {
        $data = $request->toArray();
        if (!empty($data['isSystem']) && !$this->isGranted('ROLE_SYS_ADMIN')) {
            return ApiResponse::error('', 'option.err.system_locked');
        }
        try {
            $set = $service->createSet($data);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($service->setToArray($set)), 200, 'option.msg.created');
    }

    #[Route('/{id}', name: 'api_option_set_update', methods: ['PUT'])]
    public function update(string $id, Request $request, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        try {
            $set = $service->updateSet($id, $request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($service->setToArray($set)), 200, 'option.msg.updated');
    }

    #[Route('/{id}', name: 'api_option_set_delete', methods: ['DELETE'])]
    public function delete(string $id, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        try {
            $service->deleteSet($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'option.msg.deleted');
    }

    #[Route('/{id}/items', name: 'api_option_set_items', methods: ['GET'])]
    public function items(string $id, OptionSetService $service): ApiResponse
    {
        $set = $service->getSet($id);
        if (!$set) {
            return ApiResponse::error('', 'option.err.not_found');
        }

        return ApiResponse::success(json_encode([
            'set' => $service->setToArray($set, true),
            'items' => $service->getItemsTree($set),
        ]));
    }

    #[Route('/{id}/items/save', name: 'api_option_set_items_save', methods: ['POST'])]
    public function saveItems(string $id, Request $request, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        try {
            $service->saveItems($id, (array) ($request->toArray()['items'] ?? []));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'option.msg.items_saved');
    }

    #[Route('/{id}/publish', name: 'api_option_set_publish', methods: ['POST'])]
    public function publish(string $id, Request $request, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        $payload = $request->toArray();
        $by = $this->getUser()?->getUserIdentifier();
        try {
            $version = $service->publish($id, $payload['note'] ?? null, is_string($by) ? $by : null);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode(['version' => $version->getVersion()]), 200, 'option.msg.published');
    }

    #[Route('/{id}/versions', name: 'api_option_set_versions', methods: ['GET'])]
    public function versions(string $id, OptionSetService $service): ApiResponse
    {
        try {
            return ApiResponse::success(json_encode($service->versions($id)));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }
    }

    #[Route('/{id}/versions/{version}/archive', name: 'api_option_set_version_archive', methods: ['POST'])]
    public function archiveVersion(string $id, int $version, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        try {
            $service->archiveVersion($id, $version);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'option.msg.version_archived');
    }

    #[Route('/{id}/diff', name: 'api_option_set_diff', methods: ['GET'])]
    public function diff(string $id, OptionSetService $service): ApiResponse
    {
        try {
            return ApiResponse::success(json_encode($service->diff($id)));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }
    }

    #[Route('/{code}/export', name: 'api_option_set_export', methods: ['GET'])]
    public function export(string $code, OptionSetService $service): ApiResponse
    {
        try {
            return ApiResponse::success(json_encode($service->export($code)));
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }
    }

    #[Route('/import', name: 'api_option_set_import', methods: ['POST'])]
    public function import(Request $request, OptionSetService $service): ApiResponse
    {
        try {
            $service->import($request->toArray());
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success('', 200, 'option.msg.imported');
    }

    #[Route('/value-types', name: 'api_option_value_types', methods: ['GET'])]
    public function valueTypes(): ApiResponse
    {
        return ApiResponse::success(json_encode(OptionValueType::all()));
    }

    #[Route('/{id}/type/check', name: 'api_option_set_type_check', methods: ['POST'])]
    public function typeCheck(string $id, Request $request, OptionSetService $service, OptionValueConverter $converter): ApiResponse
    {
        $set = $service->getSet($id);
        if (!$set) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        $target = (string) ($request->toArray()['valueType'] ?? $set->getValueType());
        $from = $set->getValueType();
        $report = ['convertible' => 0, 'normalized' => 0, 'lossy' => 0, 'failed' => [], 'compatibility' => $converter->compatibility($from, $target)];
        foreach ($set->getItems() as $item) {
            $result = $converter->convert($item->getValue(), $from, $target, $set->getValueConfig() ?? []);
            if (!$result['ok']) {
                $report['failed'][] = $item->getValue();
            } elseif ($result['lossy']) {
                ++$report['lossy'];
            } elseif ($result['value'] !== $item->getValue()) {
                ++$report['normalized'];
            } else {
                ++$report['convertible'];
            }
        }

        return ApiResponse::success(json_encode($report));
    }

    #[Route('/{id}/type/apply', name: 'api_option_set_type_apply', methods: ['POST'])]
    public function typeApply(string $id, Request $request, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        $payload = $request->toArray();
        try {
            $report = $service->applyType(
                $id,
                (string) ($payload['valueType'] ?? 'string'),
                (array) ($payload['valueConfig'] ?? []),
                (bool) ($payload['allowLossy'] ?? false)
            );
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($report), 200, 'option.msg.type_applied');
    }

    #[Route('/{id}/type/rollback', name: 'api_option_set_type_rollback', methods: ['POST'])]
    public function typeRollback(string $id, OptionSetService $service): ApiResponse
    {
        if (null === $this->guard($service, $id)) {
            return ApiResponse::error('', 'option.err.not_found');
        }
        try {
            $report = $service->rollbackType($id);
        } catch (\InvalidArgumentException $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($report), 200, 'option.msg.type_rolled_back');
    }
}
