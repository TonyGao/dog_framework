<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\Workbench;
use App\Entity\Platform\WorkbenchElement;
use App\Service\App\AppService;
use App\Service\App\Build\BuildStepInterface;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 工作台步骤 / Workbench step.
 *
 * 把 BuildPlan 的 workbench 节点落地为工作台与元素（待办/列表卡/统计卡等）。
 * Materializes a workbench and its elements.
 */
final class WorkbenchStep implements BuildStepInterface
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AppService $appService,
    ) {}

    public function type(): string
    {
        return 'workbench';
    }

    public function apply(array $node, array $context, ?callable $progress = null): array
    {
        $name = (string) ($node['key'] ?? '') !== '' ? (string) $node['key'] : 'workbench';

        $workbench = $this->em->getRepository(Workbench::class)->findOneBy(['name' => $name, 'scopeType' => 'global']);
        if ($workbench === null) {
            $workbench = new Workbench();
            $workbench->setName($name)->setScopeType('global');
            $this->em->persist($workbench);
            $this->em->flush();
        }

        foreach ($this->em->getRepository(WorkbenchElement::class)->findBy(['workbench' => $workbench]) as $element) {
            $this->em->remove($element);
        }
        $this->em->flush();

        $sort = 0;
        foreach ($node['elements'] ?? [] as $spec) {
            $config = $spec['config'] ?? [];
            if (!empty($spec['ref'])) {
                $ref = (string) $spec['ref'];
                $config['gridId'] = $context['assets']['datagrid'][$ref] ?? $ref;
            }

            $element = new WorkbenchElement();
            $element->setWorkbench($workbench)
                ->setKind((string) ($spec['kind'] ?? 'todo'))
                ->setTitle(isset($spec['title']) ? (string) $spec['title'] : null)
                ->setConfig($config ?: null)
                ->setSortOrder($sort++)
                ->setColSpan(isset($spec['colSpan']) ? (int) $spec['colSpan'] : null);
            $this->em->persist($element);
        }
        $this->em->flush();

        $appId = $context['appId'] ?? null;
        if ($appId) {
            $this->appService->attach((string) $appId, 'workbench', (string) $workbench->getId());
        }

        return ['assetType' => 'workbench', 'assetId' => (string) $workbench->getId()];
    }
}
