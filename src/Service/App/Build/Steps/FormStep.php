<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Lib\Str;
use App\Service\App\AppService;
use App\Service\App\Build\BuildStepInterface;
use App\Service\Form\FormLayoutService;
use App\Service\Platform\View\ViewPathResolver;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 表单步骤 / Form step.
 *
 * 把 BuildPlan 的 form 节点落地为一个表单视图：按实体字段创建 ViewField，
 * 再用 FormLayoutService::applyLayout 写分组/主题并渲染控件（字段保真由渲染器保证）。
 * Materializes a form view: creates ViewField rows from the entity fields and applies
 * the layout through FormLayoutService so controls are always re-rendered by the system.
 */
final class FormStep implements BuildStepInterface
{
    use ResolvesEntity;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly FormLayoutService $formLayoutService,
        private readonly ViewPathResolver $pathResolver,
        private readonly AppService $appService,
        private readonly \App\Service\Organization\Option\OptionSetService $optionSetService,
    ) {}

    public function type(): string
    {
        return 'form';
    }

    public function apply(array $node, array $context, ?callable $progress = null): array
    {
        $entityRef = (string) ($node['entity'] ?? '');
        $entity = $this->resolveEntity($entityRef, $context);
        if ($entity === null) {
            throw new \InvalidArgumentException('app.build.error.form_entity_unknown:'.$entityRef);
        }

        $name = (string) ($node['key'] ?? '') !== ''
            ? (string) $node['key']
            : 'form_'.Str::tableize($entity->getClassName());

        $repo = $this->em->getRepository(View::class);
        $view = $repo->findOneBy(['name' => $name]);
        if ($view === null) {
            $view = new View();
            $view->setName($name)
                ->setLabel((string) ($node['name'] ?? $name))
                ->setType('view')
                ->setBuiltIn(false)
                ->setCurrentVersion('1_0')
                ->setFormEntity($entity)
                ->setPath('apps/'.Str::tableize($entity->getClassName()));
            $this->em->persist($view);
            $this->em->flush();
            $this->syncFields($view, $entity);
        }

        $layout = $this->normalizeLayout($view, $node['layout'] ?? []);
        if (!empty($layout['groups'])) {
            $this->formLayoutService->applyLayout($view, $this->pathResolver->currentVersion($view), $layout);
        }

        $appId = $context['appId'] ?? null;
        if ($appId) {
            $this->appService->attach((string) $appId, 'view', (string) $view->getId(), 'form');
        }

        return ['assetType' => 'view', 'assetId' => (string) $view->getId()];
    }

    /**
     * 按实体字段创建 ViewField（fieldType 即 EntityProperty.type，控件由渲染器映射）。
     */
    private function syncFields(View $view, Entity $entity): void
    {
        $properties = $this->em->getRepository(EntityProperty::class)
            ->findBy(['entity' => $entity], ['orderNum' => 'ASC']);

        $sort = 0;
        foreach ($properties as $property) {
            $type = $property->getType();
            $config = [];
            if (!$property->getNullable()) {
                $config['required'] = true;
            }
            if ($type === 'select') {
                $formOptions = $property->getFormOptions() ?? [];
                if (!empty($formOptions['optionSetCode'])) {
                    // 引用选项集并锁定当前版本 / bind to the option set, pinned to its current version
                    $set = $this->optionSetService->getSetByCode((string) $formOptions['optionSetCode']);
                    $config['optionMode'] = 'ref';
                    $config['optionSetCode'] = (string) $formOptions['optionSetCode'];
                    $config['optionBinding'] = [
                        'mode' => 'pinned',
                        'version' => $set?->getCurrentVersion(),
                    ];
                } elseif (!empty($formOptions['choices'])) {
                    $config['choices'] = $formOptions['choices'];
                }
            }
            if ($type === 'entity' || $type === 'department') {
                $config['class'] = $property->getTargetEntity() ?: 'App\\Entity\\Organization\\Department';
            }

            $field = new ViewField();
            $field->setView($view)
                ->setEntity($entity)
                ->setFieldName($property->getPropertyName())
                ->setFieldLabel($property->getComment() ?: $property->getPropertyName())
                ->setFieldType($type)
                ->setConfig($config)
                ->setSortOrder($sort++);
            $this->em->persist($field);
        }

        $this->em->flush();
    }

    /**
     * 规整布局：确保分组覆盖全部绑定字段，剔除未知字段（AI 输出不完整时兜底）。
     */
    private function normalizeLayout(View $view, array $layout): array
    {
        $fields = $this->em->getRepository(ViewField::class)
            ->findBy(['view' => $view], ['sortOrder' => 'ASC']);
        $all = array_map(static fn (ViewField $f) => $f->getFieldName(), $fields);

        $groups = $layout['groups'] ?? [];
        if (!\is_array($groups) || $groups === []) {
            $layout['groups'] = [['fields' => $all]];
            return $layout;
        }

        // 剔除未知字段 / drop unknown fields
        foreach ($groups as &$group) {
            $group['fields'] = array_values(array_filter(
                $group['fields'] ?? [],
                static fn ($n) => \in_array($n, $all, true)
            ));
        }
        unset($group);
        $groups = array_values(array_filter($groups, static fn ($g) => !empty($g['fields'])));

        // 补全遗漏字段到末组 / append missing fields to the last group
        $covered = [];
        foreach ($groups as $group) {
            foreach ($group['fields'] as $n) {
                $covered[$n] = true;
            }
        }
        $missing = array_values(array_filter($all, static fn ($n) => !isset($covered[$n])));
        if ($missing !== []) {
            if ($groups === []) {
                $groups[] = ['fields' => $missing];
            } else {
                $last = \count($groups) - 1;
                $groups[$last]['fields'] = array_merge($groups[$last]['fields'], $missing);
            }
        }

        $layout['groups'] = $groups;

        return $layout;
    }
}
