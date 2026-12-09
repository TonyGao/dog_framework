<?php

namespace App\Service\App\Build\Steps;

use App\Entity\Platform\DataGrid;
use App\Entity\Platform\DataSource;
use App\Lib\Str;
use App\Service\App\AppService;
use App\Service\App\Build\BuildStepInterface;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 列表/台账步骤 / List (data grid) step.
 *
 * 把 BuildPlan 的 list 节点落地为「数据源 + 数据表格」：DataSource(type=entity, resource=FQCN)
 * 供 DataGridService 读取，DataGrid.defaultConfigData 承载列/筛选/默认排序。
 * Materializes a data source + data grid consumed by DataGridService.
 */
final class ListStep implements BuildStepInterface
{
    use ResolvesEntity;

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AppService $appService,
    ) {}

    public function type(): string
    {
        return 'list';
    }

    public function apply(array $node, array $context, ?callable $progress = null): array
    {
        $entityRef = (string) ($node['entity'] ?? '');
        $entity = $this->resolveEntity($entityRef, $context);
        if ($entity === null) {
            throw new \InvalidArgumentException('app.build.error.form_entity_unknown:'.$entityRef);
        }

        $fqcn = (string) $entity->getFqn();

        // 数据源（幂等）/ data source (idempotent)
        $dsRepo = $this->em->getRepository(DataSource::class);
        $dataSource = $dsRepo->findOneBy(['resource' => $fqcn, 'type' => 'entity']);
        if ($dataSource === null) {
            $dataSource = new DataSource();
            $dataSource->setName($entity->getClassName())
                ->setType('entity')
                ->setResource($fqcn);
            $this->em->persist($dataSource);
            $this->em->flush();
        }

        $name = (string) ($node['key'] ?? '') !== ''
            ? (string) $node['key']
            : 'list_'.Str::tableize($entity->getClassName());

        $gridRepo = $this->em->getRepository(DataGrid::class);
        $grid = $gridRepo->findOneBy(['name' => $name]);
        if ($grid === null) {
            $grid = new DataGrid();
            $grid->setName($name)->setDataSource($dataSource);
            $this->em->persist($grid);
        }

        $config = $grid->getDefaultConfigData() ?? [];
        if (!empty($node['columns']) && \is_array($node['columns'])) {
            $config['columns'] = array_map(
                static function ($column) {
                    // 列可以是字段名字符串，也可以是带 type/scale 的展示配置
                    // A column may be a field-name string or a display config with type/scale.
                    if (\is_array($column)) {
                        $field = (string) ($column['field'] ?? $column['name'] ?? '');
                        $normalized = [
                            'label' => (string) ($column['label'] ?? $field),
                            'field' => $field,
                        ];

                        foreach (['type', 'format', 'scale', 'decimals', 'height', 'rounded', 'color', 'trackColor', 'showText', 'width', 'align', 'sortable', 'visible'] as $key) {
                            if (\array_key_exists($key, $column)) {
                                $normalized[$key] = $column[$key];
                            }
                        }

                        return $normalized;
                    }

                    return ['label' => (string) $column, 'field' => (string) $column];
                },
                $node['columns']
            );
        }
        if (!empty($node['filters']) && \is_array($node['filters'])) {
            $config['filters'] = array_values($node['filters']);
        }
        if (!empty($node['defaultSort']) && \is_array($node['defaultSort'])) {
            // createViewDataGrid 使用 direction（兼容 AI 的 dir）/ createViewDataGrid expects "direction"
            $sort = $node['defaultSort'];
            $config['defaultSort'] = [
                'field' => (string) ($sort['field'] ?? ''),
                'direction' => strtoupper((string) ($sort['direction'] ?? $sort['dir'] ?? 'DESC')) === 'ASC' ? 'ASC' : 'DESC',
            ];
        }
        $grid->setDefaultConfigData($config);

        $this->em->flush();

        $appId = $context['appId'] ?? null;
        if ($appId) {
            $this->appService->attach((string) $appId, 'datagrid', (string) $grid->getId(), 'list');
        }

        return ['assetType' => 'datagrid', 'assetId' => (string) $grid->getId()];
    }
}
