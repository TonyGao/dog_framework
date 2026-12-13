<?php

namespace App\Controller\Admin\App;

use App\Controller\BaseController;
use App\Entity\Platform\DataGrid;
use App\Service\Platform\DataGridService;
use App\Service\System\SystemBasicConfigService;
use App\Service\System\SystemFormatService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 应用列表页与数据接口 / App list page and data API.
 *
 * 把 DataGrid 配置渲染为可用的列表页，并提供分页数据与 CSV 导出。
 * Renders a DataGrid config into a usable list page with paged data and CSV export.
 */
#[IsGranted('ROLE_ADMIN')]
class AppListController extends BaseController
{
    #[Route('/admin/app/list/{gridId}', name: 'admin_app_list')]
    public function page(string $gridId, Request $request, EntityManagerInterface $em, SystemBasicConfigService $basicConfig): Response
    {
        $grid = $this->requireGrid($em, $gridId);

        return $this->render('admin/app/list.html.twig', [
            'grid' => $grid,
            'gridId' => $gridId,
            'columns' => $this->columns($grid),
            'page' => $request->query->getInt('page', 1),
            'pageSize' => (int) ($request->query->getInt('pageSize') ?: ($basicConfig->getConfig()['default_page_size'] ?? 20)),
        ]);
    }

    #[Route('/api/admin/app/list/{gridId}/data', name: 'api_app_list_data', methods: ['GET'])]
    public function data(string $gridId, Request $request, EntityManagerInterface $em, DataGridService $dataGridService, SystemBasicConfigService $basicConfig): JsonResponse
    {
        $class = $this->entityClass($em, $gridId);
        $filters = $request->query->all('filters');

        $result = $dataGridService->getTableData($class, [
            'page' => $request->query->getInt('page', 1),
            'pageSize' => (int) ($request->query->getInt('pageSize') ?: ($basicConfig->getConfig()['default_page_size'] ?? 20)),
            'filters' => $filters,
            'showCheckbox' => true,
            'showRowNumber' => true,
        ], empty($filters) ? 'cached 1 hour' : null);

        return $this->json($result);
    }

    /**
     * 导出为 CSV / Export as CSV.
     */
    #[Route('/api/admin/app/list/{gridId}/export', name: 'api_app_list_export', methods: ['GET'])]
    public function export(string $gridId, EntityManagerInterface $em, DataGridService $dataGridService, SystemFormatService $formats): Response
    {
        $grid = $this->requireGrid($em, $gridId);
        $class = $this->entityClass($em, $gridId);
        $columns = $this->columns($grid);

        $result = $dataGridService->getTableData($class, ['page' => 1, 'pageSize' => 10000]);
        $rows = $result['data'] ?? [];

        $handle = fopen('php://temp', 'r+');
        // UTF-8 BOM，便于 Excel 正确识别 / BOM so Excel detects UTF-8
        fwrite($handle, "\xEF\xBB\xBF");
        fputcsv($handle, array_map(static fn ($c) => $c['label'], $columns));
        foreach ($rows as $row) {
            $line = [];
            foreach ($columns as $column) {
                $field = $column['field'];
                $value = \is_array($row) ? ($row[$field] ?? '') : '';

                // 进度条列导出为百分比文本 / progress columns export as percentage text
                if (($column['type'] ?? '') === 'progress' || ($column['format'] ?? '') === 'progress') {
                    $numeric = is_numeric($value) ? (float) $value : 0.0;
                    $percent = ($column['scale'] ?? 'ratio') === 'ratio' ? $numeric * 100 : $numeric;
                    $percent = max(0.0, min(100.0, $percent));
                    $value = number_format($percent, (int) ($column['decimals'] ?? 0)).'%';
                } elseif (($column['type'] ?? '') === 'percent' || ($column['format'] ?? '') === 'percent') {
                    // 百分比列：0–1 默认，导出 0–100% / percent column: 0–1 by default, export 0–100%
                    $numeric = is_numeric($value) ? (float) $value : 0.0;
                    $percent = ($column['scale'] ?? 'ratio') === 'ratio' ? $numeric * 100 : $numeric;
                    $value = number_format($percent, (int) ($column['decimals'] ?? 0)).'%';
                } elseif (($column['type'] ?? '') === 'datetime' && \is_string($value) && '' !== $value) {
                    try {
                        $value = $formats->formatDateTime(new \DateTimeImmutable($value));
                    } catch (\Throwable) {
                        // 保留原始字符串 / keep the raw value
                    }
                } elseif (\is_array($value) || \is_object($value)) {
                    $value = json_encode($value, JSON_UNESCAPED_UNICODE);
                }
                $line[] = (string) $value;
            }
            fputcsv($handle, $line);
        }
        rewind($handle);
        $csv = (string) stream_get_contents($handle);
        fclose($handle);

        return new Response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$grid->getName().'.csv"',
        ]);
    }

    private function requireGrid(EntityManagerInterface $em, string $gridId): DataGrid
    {
        $grid = $em->getRepository(DataGrid::class)->find($gridId);
        if ($grid === null) {
            throw $this->createNotFoundException('Data grid not found');
        }

        return $grid;
    }

    private function entityClass(EntityManagerInterface $em, string $gridId): string
    {
        $grid = $this->requireGrid($em, $gridId);
        $resource = $grid->getDataSource()?->getResource();
        if (!$resource) {
            throw $this->createNotFoundException('Data source not found');
        }

        return $resource;
    }

    /**
     * @return array<int, array{field: string, label: string}>
     */
    private function columns(DataGrid $grid): array
    {
        $columns = $grid->getDefaultConfigData()['columns'] ?? [];

        return array_values(array_map(static function ($column) {
            if (\is_array($column)) {
                // 保留 type/scale 等展示配置（进度条、布尔、日期等）
                // Keep display config such as type/scale (progress, boolean, datetime...).
                $column['field'] = (string) ($column['field'] ?? '');
                $column['label'] = (string) ($column['label'] ?? $column['field'] ?? '');

                return $column;
            }

            return ['field' => (string) $column, 'label' => (string) $column];
        }, $columns));
    }
}
