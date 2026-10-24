<?php

namespace App\Controller\Admin\App;

use App\Controller\BaseController;
use App\Entity\Platform\DataGrid;
use App\Service\Platform\DataGridService;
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
    public function page(string $gridId, Request $request, EntityManagerInterface $em): Response
    {
        $grid = $this->requireGrid($em, $gridId);

        return $this->render('admin/app/list.html.twig', [
            'grid' => $grid,
            'gridId' => $gridId,
            'columns' => $this->columns($grid),
            'page' => $request->query->getInt('page', 1),
            'pageSize' => $request->query->getInt('pageSize', 20),
        ]);
    }

    #[Route('/api/admin/app/list/{gridId}/data', name: 'api_app_list_data', methods: ['GET'])]
    public function data(string $gridId, Request $request, EntityManagerInterface $em, DataGridService $dataGridService): JsonResponse
    {
        $class = $this->entityClass($em, $gridId);
        $filters = $request->query->all('filters');

        $result = $dataGridService->getTableData($class, [
            'page' => $request->query->getInt('page', 1),
            'pageSize' => $request->query->getInt('pageSize', 20),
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
    public function export(string $gridId, EntityManagerInterface $em, DataGridService $dataGridService): Response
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
                if (\is_array($value) || \is_object($value)) {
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
                return [
                    'field' => (string) ($column['field'] ?? ''),
                    'label' => (string) ($column['label'] ?? $column['field'] ?? ''),
                ];
            }

            return ['field' => (string) $column, 'label' => (string) $column];
        }, $columns));
    }
}
