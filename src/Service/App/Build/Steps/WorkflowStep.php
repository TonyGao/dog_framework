<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\App;
use App\Entity\Platform\View;
use App\Entity\Platform\WorkflowDefinition;
use App\Service\App\AppService;
use App\Service\App\Build\BuildStepInterface;
use App\Service\Workflow\WorkflowEngine;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 流程步骤 / Workflow step.
 *
 * 把 BuildPlan 的 workflow 节点落地为流程定义（绑定表单视图 + 实体 + 节点）。
 * Materializes a workflow definition bound to a form view and entity.
 */
final class WorkflowStep implements BuildStepInterface
{
    use ResolvesEntity;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly WorkflowEngine $engine,
        private readonly AppService $appService,
    ) {}

    public function type(): string
    {
        return 'workflow';
    }

    public function apply(array $node, array $context, ?callable $progress = null): array
    {
        $name = (string) ($node['key'] ?? '') !== '' ? (string) $node['key'] : 'workflow';

        $workflow = $this->em->getRepository(WorkflowDefinition::class)->findOneBy(['name' => $name]);
        if ($workflow === null) {
            $workflow = new WorkflowDefinition();
            $workflow->setName($name);
            $this->em->persist($workflow);
        }

        // 绑定表单视图 / bind the form view
        $formRef = (string) ($node['form'] ?? '');
        $view = null;
        $viewId = $context['assets']['view'][$formRef] ?? null;
        if ($viewId) {
            $view = $this->em->getRepository(View::class)->find($viewId);
        }
        if ($view === null && $formRef !== '') {
            $view = $this->em->getRepository(View::class)->findOneBy(['name' => $formRef]);
        }
        if ($view !== null) {
            $workflow->setFormView($view);
        }

        $entity = $this->resolveEntity((string) ($node['entity'] ?? ''), $context);
        if ($entity !== null) {
            $workflow->setEntity($entity);
        }

        $this->engine->saveSpec($workflow, ['nodes' => $node['nodes'] ?? []]);

        $appId = $context['appId'] ?? null;
        if ($appId) {
            $workflow->setApp($this->em->getRepository(App::class)->find($appId));
            $this->em->persist($workflow);
            $this->em->flush();
            $this->appService->attach((string) $appId, 'workflow', (string) $workflow->getId(), 'flow');
        }

        return ['assetType' => 'workflow', 'assetId' => (string) $workflow->getId()];
    }
}
