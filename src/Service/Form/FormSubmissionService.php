<?php

namespace App\Service\Form;

use App\Entity\Organization\Employee;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\View;
use App\Entity\Platform\WorkflowDefinition;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;

/**
 * 表单提交落库 / persist a submitted form.
 *
 * 仅处理绑定到「生成模型」（App\Entity\Generated\*）的视图；绑定已有实体的视图走各自
 * 专用流程，避免绕过业务逻辑。保存成功后按应用绑定的工作流启动实例。
 * Only views bound to a generated model are persisted here; views bound to a domain
 * entity keep their dedicated flows. Starts the app workflow after a successful save.
 */
final class FormSubmissionService
{
    private const GENERATED_PREFIX = 'App\\Entity\\Generated\\';

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly FormWorkflowLauncher $workflowLauncher,
        private readonly LoggerInterface $logger,
    ) {}

    public function supports(View $view): bool
    {
        $entity = $view->getFormEntity();

        return null !== $entity && str_starts_with((string) $entity->getFqn(), self::GENERATED_PREFIX);
    }

    /**
     * 保存记录并（仅新建时）触发工作流 / persist the record and start the workflow on create only.
     */
    public function persist(View $view, object $data, ?string $startedBy = null, ?string $schemaVersion = null, bool $isNew = true, ?Employee $owner = null): void
    {
        // 记录钉定模型版本（生成的模型带 schema_version 列）/ pin the record's schema version
        if ($isNew && null !== $schemaVersion && method_exists($data, 'setSchemaVersion')) {
            try {
                $data->setSchemaVersion($schemaVersion);
            } catch (\Throwable) {
                // 旧模型没有该 setter / legacy models may not expose it
            }
        }

        // 归属员工/部门：供行级数据范围过滤 / owner columns for row-level scope
        if ($isNew && null !== $owner) {
            try {
                if (method_exists($data, 'setOwnerEmployeeId')) {
                    $data->setOwnerEmployeeId((string) $owner->getId());
                }
                if (method_exists($data, 'setOwnerDepartmentId')) {
                    $data->setOwnerDepartmentId($owner->getDepartment() ? (string) $owner->getDepartment()->getId() : null);
                }
            } catch (\Throwable) {
                // 旧模型没有归属列 / legacy models may lack owner columns
            }
        }

        $this->em->persist($data);
        $this->em->flush();

        if ($isNew) {
            $this->startWorkflow($view, $data, $startedBy);
        }
    }

    private function startWorkflow(View $view, object $data, ?string $startedBy): void
    {
        try {
            $resource = $this->em->getRepository(AppResource::class)->findOneBy([
                'assetType' => AppResource::TYPE_VIEW,
                'assetId' => (string) $view->getId(),
                'role' => AppResource::ROLE_FORM,
            ]);
            if (null === $resource) {
                return;
            }

            $workflow = $this->em->getRepository(WorkflowDefinition::class)
                ->findOneBy(['app' => $resource->getApp()]);
            if (null === $workflow || !$workflow->isEnabled()) {
                return;
            }

            $businessId = method_exists($data, 'getId') ? (string) $data->getId() : null;
            $this->workflowLauncher->start($workflow, $this->payloadOf($data), $businessId, $startedBy);
        } catch (\Throwable $e) {
            // 工作流失败不回滚已保存的记录 / a workflow failure must not roll back the saved record
            $this->logger->error('form workflow start failed', [
                'view' => (string) $view->getId(),
                'error' => $e->getMessage(),
            ]);
        }
    }

    /**
     * 记录字段快照，供流程条件求值 / flat payload for workflow conditions.
     *
     * @return array<string, mixed>
     */
    private function payloadOf(object $data): array
    {
        $meta = $this->em->getClassMetadata(get_class($data));
        $payload = [];
        foreach ($meta->getFieldNames() as $field) {
            $getter = 'get'.str_replace('_', '', ucwords($field, '_'));
            if (!method_exists($data, $getter)) {
                continue;
            }
            try {
                $payload[$field] = $data->{$getter}();
            } catch (\Throwable) {
                continue;
            }
        }

        return $payload;
    }
}
