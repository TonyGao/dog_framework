<?php

namespace App\Controller\Api\Admin\Organization;

use App\Entity\Organization\Company;
use App\Entity\Organization\Department;
use App\Entity\Organization\Position;
use App\Entity\Organization\PositionLevel;
use App\Entity\Platform\Entity;
use App\Service\System\SystemBasicConfigService;
use App\Service\Organization\OrgEntityFieldProvider;
use App\Service\Platform\DataGridService;
use App\Service\Platform\CacheConfig;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use App\Controller\Api\ApiResponse;
use App\Entity\Organization\Corporation;
use App\Entity\Organization\Employee;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Contracts\Translation\TranslatorInterface;
use Symfony\Component\Serializer\SerializerInterface;

class OrgApiController extends AbstractController
{
  #[Route('/api/admin/org/company/list', name: 'api_org_company_list')]
  public function listCompany(Request $request, EntityManagerInterface $em): JsonResponse
  {
    $repo = $em->getRepository(Company::class);
    $company = null;
    $company = $repo->findAll();
    $data = ['status' => 'ok'];

    return new JsonResponse($data);
  }

  #[Route(
    '/api/admin/org/company/batchcreate',
    name: 'api_org_company_batchcreate',
    methods: ['POST']
  )]
  public function batchCreateCompany(Request $request, EntityManagerInterface $em): JsonResponse
  {
    //Todo 暂时只支持单集团模式
    $corporationRepo = $em->getRepository(Corporation::class);
    $corporation = $corporationRepo->findOneBy([]);

    $payload = $request->toArray();
    $repo = $em->getRepository(Company::class);
    $root = $repo->findOneBy(['lvl' => 0]);
    foreach ($payload['company'] as $company) {
      $com = new Company();
      $com->setName($company)
        ->setAlias($company)
        ->setOwnerCompany($com)
        ->setParent($root);
      $em->persist($com);
      $em->flush();

      $depRepo = $em->getRepository(Department::class);
      $depRoot = $depRepo->findOneBy(['lvl' => 0]);
      $department = new Department();
      $department->setName($company)
        ->setAlias($company)
        ->setCompany($com)
        ->setType('company')
        ->setParent($depRoot)
        ->setOwnerCompany($com);
      $em->persist($department);
      $em->flush();
    }
    $data = ['status' => 'ok'];

    return new JsonResponse($data);
  }

  /**
   * 新建公司（可作为子/孙公司）/ Create a company, optionally under a parent.
   */
  #[Route('/api/admin/org/company/create', name: 'api_org_company_create', methods: ['POST'])]
  public function createCompany(Request $request, EntityManagerInterface $em): ApiResponse
  {
    $payload = $request->toArray();
    $name = trim((string) ($payload['name'] ?? ''));
    if ($name === '') {
      return ApiResponse::error('', 'msg.org.company_name_required');
    }

    $repo = $em->getRepository(Company::class);
    $parent = !empty($payload['parentId']) ? $repo->find((string) $payload['parentId']) : null;
    if ($parent === null) {
      $parent = $repo->findOneBy(['lvl' => 0]);
    }

    $company = new Company();
    $company->setName($name)
      ->setAlias((string) ($payload['alias'] ?? $name))
      ->setOwnerCompany($company)
      ->setParent($parent);
    if (isset($payload['code'])) {
      $company->setCode((string) $payload['code']);
    }
    $em->persist($company);
    $em->flush();

    // 同步部门节点 / mirror a department node of type "company"
    $depRepo = $em->getRepository(Department::class);
    $depRoot = $depRepo->findOneBy(['lvl' => 0]);
    $department = new Department();
    $department->setName($name)
      ->setAlias($company->getAlias())
      ->setCompany($company)
      ->setType('company')
      ->setParent($depRoot)
      ->setOwnerCompany($company);
    $em->persist($department);
    $em->flush();

    return ApiResponse::success(json_encode(['id' => (string) $company->getId()]), 200, 'msg.org.company_created');
  }

  /**
   * 删除公司（仅限无子公司）/ Delete a company (leaf only).
   */
  #[Route('/api/admin/org/company/delete', name: 'api_org_company_delete', methods: ['POST'])]
  public function deleteCompany(Request $request, EntityManagerInterface $em): ApiResponse
  {
    $id = (string) ($request->toArray()['id'] ?? '');
    $repo = $em->getRepository(Company::class);
    $company = $repo->find($id);
    if ($company === null) {
      return ApiResponse::error('', 'msg.org.company_not_found');
    }
    if ($repo->childCount($company, true) > 0) {
      return ApiResponse::error('', 'msg.org.company_has_children');
    }

    $em->beginTransaction();
    try {
      // 解除并软删除引用该公司的部门节点 / detach and soft-delete referencing departments
      foreach ($em->getRepository(Department::class)->findBy(['company' => $company]) as $department) {
        $department->setCompany(null);
        $em->remove($department);
      }
      $em->flush();

      $repo->removeFromTree($company);
      $em->remove($company);
      $em->flush();
      $em->commit();
    } catch (\Throwable $e) {
      $em->rollback();

      return ApiResponse::error('', 'msg.org.company_delete_failed');
    }

    return ApiResponse::success();
  }

  #[Route(
    '/api/admin/org/department/searchByKey',
    name: 'api_org_department_searchByKey',
    methods: ['POST']
  )]
  public function searchByKey(
    Request $request,
    EntityManagerInterface $em,
    SerializerInterface $serializer,
    \App\Service\Organization\DepartmentDisplayService $display,
    \App\Service\Organization\OrgScopeFilter $scopeFilter
  ): ApiResponse {
    $payload = $request->toArray();
    $repo = $em->getRepository(Department::class);
    $qb = $repo->createQueryBuilder('d');
    $qb
      ->andWhere($qb->expr()->orX('d.alias LIKE :key', 'd.name LIKE :key'))
      ->andWhere('d.state = true')
      ->andWhere('d.type = :type')
      ->setParameter('key', '%' . $payload['key'] . '%')
      ->setParameter('type', 'department');
    
    // Filter by selected company directly.
    // Using d.company is safer than nested-tree intervals when tree boundaries are stale.
    if (!empty($payload['companyId'])) {
      $qb->andWhere('d.company = :companyId')
         ->setParameter('companyId', $payload['companyId']);
    }

    // 可选范围限制：公司/部门可混合，取并集 / optional scope: union of company & department sets
    $scope = $scopeFilter->resolve((string) ($payload['scope'] ?? ''));
    $scopeOr = [];
    if (!empty($scope['companyIds'])) {
      $scopeOr[] = 'd.company IN (:scopeCompanies)';
      $qb->setParameter('scopeCompanies', $scope['companyIds']);
    }
    if (!empty($scope['departmentIds'])) {
      $scopeOr[] = 'd.id IN (:scopeDepartments)';
      $qb->setParameter('scopeDepartments', $scope['departmentIds']);
    }
    if ($scopeOr) {
      $qb->andWhere($qb->expr()->orX(...$scopeOr));
    } elseif (!empty($scope['active'])) {
      $qb->andWhere('1 = 0');
    }
    
    $data = $qb->getQuery()->getResult();

    foreach ($data as $item) {
      // 依据全局/部门配置决定显示全路径或部门名称 / honor global and per-department config
      $item->setDisplayName($display->displayName($item));
    }

    $content = $serializer->serialize($data, 'json', ['groups' => ['api']]);
    return ApiResponse::success($content, '200', 'success');
  }

  /**
   * 读取全局「显示全路径」配置 / Read the global full-path setting.
   */
  #[Route('/api/admin/org/department/display-path', name: 'api_org_department_display_path', methods: ['GET'])]
  public function getDepartmentDisplayPath(\App\Service\Organization\DepartmentDisplayService $display): ApiResponse
  {
    return ApiResponse::success(json_encode(['fullPath' => $display->isGlobalFullPath()]));
  }

  /**
   * 保存全局「显示全路径」配置 / Save the global full-path setting.
   */
  #[Route('/api/admin/org/department/display-path', name: 'api_org_department_display_path_save', methods: ['POST'])]
  public function saveDepartmentDisplayPath(
    Request $request,
    \App\Service\Organization\DepartmentDisplayService $display
  ): ApiResponse {
    $payload = $request->toArray();
    $display->setGlobalFullPath((bool) ($payload['fullPath'] ?? true));

    return ApiResponse::success(json_encode(['fullPath' => $display->isGlobalFullPath()]));
  }

  /**
   * 保存单个部门的「显示全路径」覆盖值（null 恢复继承全局）。
   * Save a department's full-path override (null inherits the global setting).
   */
  #[Route('/api/admin/org/department/{id}/display-path', name: 'api_org_department_display_path_dept', methods: ['POST'])]
  public function saveDepartmentFullPath(
    string $id,
    Request $request,
    EntityManagerInterface $em
  ): ApiResponse {
    $department = $em->getRepository(Department::class)->find($id);
    if (!$department) {
      return ApiResponse::error('', 'msg.org.department_not_found');
    }
    $payload = $request->toArray();
    $value = $payload['fullPath'] ?? null;
    $department->setShowFullPath(null === $value ? null : (bool) $value);
    $em->flush();

    return ApiResponse::success(json_encode(['showFullPath' => $department->getShowFullPath()]));
  }

  #[Route(
    '/api/admin/org/department/getByCompany',
    name: 'api_org_department_getByCompany',
    methods: ['GET']
  )]
  public function getDepartmentsByCompany(
    Request $request,
    EntityManagerInterface $em,
    SerializerInterface $serializer
  ): ApiResponse {
    $companyId = $request->query->get('companyId');
    $repo = $em->getRepository(Department::class);
    
    $qb = $repo->createQueryBuilder('d')
      ->where('d.state = true')
      ->andWhere('d.type = :type')
      ->setParameter('type', 'department')
      ->orderBy('d.name', 'ASC');
    
    if ($companyId) {
      $qb->andWhere('d.company = :companyId')
         ->setParameter('companyId', $companyId);
    }
    
    $data = $qb->getQuery()->getResult();

    // Build tree structure
    $tree = [];
    foreach ($data as $item) {
      $path = $repo->getPath($item);
      $pathNames = [];
      foreach ($path as $pathItem) {
        $itemType = $pathItem->getType();
        if ($itemType == 'corperations' || $itemType == 'company') {
          $pathNames[] = $pathItem->getAlias() ?: $pathItem->getName();
        } else {
          $pathNames[] = $pathItem->getName();
        }
      }
      
      $tree[] = [
        'id' => $item->getId(),
        'name' => $item->getName(),
        'alias' => $item->getAlias(),
        'companyId' => $item->getCompany()?->getId(),
        'companyName' => $item->getCompany()?->getName(),
        'path' => implode('/', $pathNames),
        'parentId' => $item->getParent()?->getId(),
      ];
    }

    $content = $serializer->serialize($tree, 'json');
    return ApiResponse::success($content, '200', 'success');
  }

  #[Route('/api/admin/org/position/list', name: 'api_org_position_list', methods: ['GET'])]
  public function positionList(Request $request, DataGridService $dataGridService, SystemBasicConfigService $basicConfig): JsonResponse
  {
    $page = $request->query->getInt('page', 1);
    $pageSize = (int) ($request->query->getInt('pageSize') ?: ($basicConfig->getConfig()['default_page_size'] ?? 20));
    $filters = $request->query->all('filters');

    // 使用 DataGridService 获取表格数据和配置
    // 可以通过 $configOverrides 参数覆盖默认配置
    $result = $dataGridService->getTableData(
      'App\\Entity\\Organization\\Position',
      [
        'page' => $page,
        'pageSize' => $pageSize,
        'filters' => $filters
      ],
      empty($filters) ? 'cached 1 hour' : null // Only cache if no filters
    );

    return $this->json($result);
  }

  #[Route('/api/admin/org/position-level/list', name: 'api_org_position_level_list', methods: ['GET'])]
  public function positionLevelList(Request $request, DataGridService $dataGridService, EntityManagerInterface $em, TranslatorInterface $translator, SystemBasicConfigService $basicConfig): JsonResponse
  {
    $page = $request->query->getInt('page', 1);
    $pageSize = (int) ($request->query->getInt('pageSize') ?: ($basicConfig->getConfig()['default_page_size'] ?? 20));
    $filters = $request->query->all('filters');

    $result = $dataGridService->getTableData(
      'App\\Entity\\Organization\\PositionLevel',
      [
        'page' => $page,
        'pageSize' => $pageSize,
        'filters' => $filters,
        'showCheckbox' => true,
        'showRowNumber' => true
      ],
      empty($filters) ? 'cached 1 hour' : null
    );

    // 统计每个职级的在职人数（随人员管理的职级配置动态变化）。
    // Count active employees per level (reflects employees' level configuration live).
    $counts = [];
    $countRows = $em->createQueryBuilder()
      ->select('IDENTITY(p.level) AS levelId', 'COUNT(e.id) AS cnt')
      ->from(Employee::class, 'e')
      ->join('e.position', 'p')
      ->where('e.deletedAt IS NULL')
      ->andWhere('e.isSystem = false')
      ->andWhere('e.employmentStatus = :status')
      ->andWhere('p.level IS NOT NULL')
      ->setParameter('status', 'active')
      ->groupBy('p.level')
      ->getQuery()
      ->getArrayResult();
    foreach ($countRows as $r) {
      $counts[(string) $r['levelId']] = (int) $r['cnt'];
    }

    if (isset($result['data']) && is_array($result['data'])) {
      foreach ($result['data'] as &$row) {
        $row['employeeCount'] = $counts[(string) ($row['id'] ?? '')] ?? 0;
      }
      unset($row);
    }

    // 注入「人数」列（位于操作列之前）。 / Inject the headcount column before the actions column.
    if (isset($result['gridConfig']['columns']) && is_array($result['gridConfig']['columns'])) {
      $columns = $result['gridConfig']['columns'];
      $hasColumn = false;
      foreach ($columns as $c) {
        if (($c['field'] ?? '') === 'employeeCount') {
          $hasColumn = true;
          break;
        }
      }
      if (!$hasColumn) {
        $headcountColumn = [
          'field' => 'employeeCount',
          'label' => $translator->trans('posLevelIndex.headcount'),
          'visible' => true,
          'width' => 90,
          'sortable' => false,
        ];
        $insertAt = count($columns);
        foreach ($columns as $i => $c) {
          if (($c['field'] ?? '') === 'actions') {
            $insertAt = $i;
            break;
          }
        }
        array_splice($columns, $insertAt, 0, [$headcountColumn]);
        $result['gridConfig']['columns'] = $columns;
      }
    }

    return $this->json($result);
  }

  /**
   * 批量删除岗位级别
   */
  #[Route('/api/admin/org/position-level/batch-delete', name: 'api_org_position_level_batch_delete', methods: ['POST'])]
  public function batchDeletePositionLevel(Request $request, EntityManagerInterface $em, DataGridService $dataGridService): ApiResponse
  {
    $ids = $request->request->all('ids');
    if (empty($ids)) {
      // Support JSON body as fallback
      $payload = $request->toArray();
      $ids = $payload['ids'] ?? [];
    }

    if (empty($ids) || !is_array($ids)) {
      return ApiResponse::error(
        json_encode([]),
        400,
        '请选择要删除的岗位级别'
      );
    }

    try {
      $deletedCount = 0;
      $errors = [];

      foreach ($ids as $id) {
        $positionLevel = $em->getRepository(PositionLevel::class)->find($id);

        if (!$positionLevel) {
          $errors[] = "岗位级别ID {$id} 不存在";
          continue;
        }

        // 检查是否有岗位关联到此级别
        $positionCount = $em->getRepository(Position::class)
          ->count(['level' => $positionLevel]);

        if ($positionCount > 0) {
          $errors[] = "级别 '{$positionLevel->getName()}' 下还有 {$positionCount} 个岗位，无法删除";
          continue;
        }

        $em->remove($positionLevel);
        $deletedCount++;
      }

      if ($deletedCount > 0) {
        $em->flush();
        // 清除缓存，确保下次加载时获取最新数据
        $dataGridService->clearEntityCache(PositionLevel::class);
      }

      $message = $translator->trans('msg.org.levels_deleted', ['count' => $deletedCount]);
      if (!empty($errors)) {
        $message .= "，但有 " . count($errors) . " 个级别删除失败";
      }

      if ($deletedCount === 0 && !empty($errors)) {
        return ApiResponse::error(
          json_encode(['errors' => $errors]),
          400,
          implode('; ', $errors)
        );
      }

      return ApiResponse::success(
        json_encode([
          'deletedCount' => $deletedCount,
          'errors' => $errors
        ]),
        200,
        $message
      );

    } catch (\Exception $e) {
      return ApiResponse::error(
        json_encode([]),
        500,
        '删除失败：' . $e->getMessage()
      );
    }
  }

  /**
   * 批量删除岗位
   */
  #[Route('/api/admin/org/position/batch-delete', name: 'api_org_position_batch_delete', methods: ['POST'])]
  public function batchDeletePosition(Request $request, EntityManagerInterface $em, DataGridService $dataGridService): ApiResponse
  {
    $ids = $request->request->get('ids', []);

    if (empty($ids) || !is_array($ids)) {
      return ApiResponse::error(
        json_encode([]),
        400,
        'msg.org.select_positions'
      );
    }

    try {
      $deletedCount = 0;
      $errors = [];

      foreach ($ids as $id) {
        $position = $em->getRepository(Position::class)->find($id);

        if (!$position) {
          $errors[] = "岗位ID {$id} 不存在";
          continue;
        }

        // 检查是否有员工关联到此岗位
        $employeeCount = $em->getRepository('App\\Entity\\Organization\\Employee')
          ->count(['position' => $position]);

        if ($employeeCount > 0) {
          $errors[] = "岗位 '{$position->getName()}' 下还有 {$employeeCount} 名员工，无法删除";
          continue;
        }

        // 检查是否有下级岗位
        $childPositions = $em->getRepository(Position::class)
          ->findBy(['parent' => $position]);

        if (!empty($childPositions)) {
          $errors[] = "岗位 '{$position->getName()}' 下还有下级岗位，无法删除";
          continue;
        }

        $em->remove($position);
        $deletedCount++;
      }

      if ($deletedCount > 0) {
        $em->flush();
        // 清除缓存
        $dataGridService->clearEntityCache(Position::class);
      }

      $message = $translator->trans('msg.org.deleted', ['count' => $deletedCount]);
      if (!empty($errors)) {
        $message .= "，但有 " . count($errors) . " 个岗位删除失败";
      }

      return ApiResponse::success(
        json_encode([
          'deletedCount' => $deletedCount,
          'errors' => $errors
        ]),
        200,
        $message
      );

    } catch (\Exception $e) {
      return ApiResponse::error(
        json_encode([]),
        500,
        '删除失败：' . $e->getMessage()
      );
    }
  }

  /**
   * 用户搜索（按姓名/拼音/工号）
   */
  #[Route(
    '/api/admin/org/user/searchByKey',
    name: 'api_org_user_searchByKey',
    methods: ['POST']
  )]
  public function searchUserByKey(
    Request $request,
    EntityManagerInterface $em,
    \App\Service\Organization\OrgScopeFilter $scopeFilter
  ): ApiResponse {
    $payload = $request->toArray();
    $key = $payload['key'] ?? '';
    $companyId = $payload['companyId'] ?? null;

    if (empty($key)) {
      return ApiResponse::success(json_encode([]), '200', 'success');
    }

    $repo = $em->getRepository(Employee::class);
    $depRepo = $em->getRepository(Department::class);

    $qb = $repo->createQueryBuilder('e')
      ->leftJoin('e.department', 'd')
      ->leftJoin('e.company', 'c')
      ->where('e.employmentStatus = :status')
      ->andWhere('(e.isSystem = false OR e.isSystem IS NULL)')
      ->setParameter('status', 'active');

    if ($companyId) {
      $qb->andWhere('e.company = :companyId')
         ->setParameter('companyId', $companyId);
    }

    // 可选范围限制：以组织树为准——公司范围展开为其下部门，再与部门/人员范围取并集。
    // Optional scope follows the org tree: company scope expands to its departments, then union
    // with department / explicit user sets. (Employee.company and department trees can disagree
    // in imported data, so the tree is the source of truth for the picker.)
    $scope = $scopeFilter->resolve((string) ($payload['scope'] ?? ''));
    $scopeOr = [];
    $scopeDepartments = $scopeFilter->departmentIds($scope);
    if (!empty($scopeDepartments)) {
      $scopeOr[] = 'e.department IN (:scopeDepartments)';
      $qb->setParameter('scopeDepartments', $scopeDepartments);
    }
    if (!empty($scope['userIds'])) {
      $scopeOr[] = 'e.id IN (:scopeUsers)';
      $qb->setParameter('scopeUsers', $scope['userIds']);
    }
    if ($scopeOr) {
      $qb->andWhere($qb->expr()->orX(...$scopeOr));
    } elseif ($scopeFilter->resolvesToNothing($scope)) {
      $qb->andWhere('1 = 0');
    }

    // 搜索：姓名 / 工号模糊匹配
    $qb->andWhere(
      $qb->expr()->orX(
        'e.name LIKE :key',
        'e.employeeNo LIKE :key',
        'e.englishName LIKE :key'
      )
    )->setParameter('key', '%' . $key . '%');

    $qb->orderBy('e.name', 'ASC')->setMaxResults(20);
    $employees = $qb->getQuery()->getResult();

    $result = [];
    foreach ($employees as $emp) {
      // 构建部门全路径
      $deptPath = '';
      if ($emp->getDepartment()) {
        $path = $depRepo->getPath($emp->getDepartment());
        $pathNames = [];
        foreach ($path as $pathItem) {
          $itemType = $pathItem->getType();
          if ($itemType === 'corperations') continue;
          if ($itemType === 'company') {
            $pathNames[] = $pathItem->getAlias() ?: $pathItem->getName();
          } else {
            $pathNames[] = $pathItem->getName();
          }
        }
        $deptPath = implode('/', $pathNames);
      }

      $displayName = $emp->getName();
      $extra = [];
      if ($deptPath) $extra[] = $deptPath;
      if ($emp->getEmployeeNo()) $extra[] = $emp->getEmployeeNo();
      if (!empty($extra)) {
        $displayName .= '（' . implode(' · ', $extra) . '）';
      }

      $result[] = [
        'id' => (string) $emp->getId(),
        'name' => $emp->getName(),
        'employeeNo' => $emp->getEmployeeNo(),
        'departmentName' => $emp->getDepartment()?->getName() ?? '',
        'departmentPath' => $deptPath,
        'companyName' => $emp->getCompany()?->getName() ?? '',
        'positionName' => $emp->getPosition()?->getName() ?? '',
        'email' => $emp->getEmail() ?? '',
        'mobile' => $emp->getMobile() ?? '',
        'displayName' => $displayName,
      ];
    }

    return ApiResponse::success(json_encode($result), '200', 'success');
  }

  /**
   * 组织类对象可展示字段（供设计器「显示信息 / 超链接 → 显示属性」动态列出）
   * Displayable fields of org objects for the designer's dynamic field pickers.
   *
   * GET /api/admin/org/entity-fields?type=user|department|company|positionLevel|position
   * 以 EntityProperty 元数据为准，实体新增属性后自动出现。
   * Backed by EntityProperty metadata, so newly added entity properties appear automatically.
   */
  #[Route('/api/admin/org/entity-fields', name: 'api_org_entity_fields', methods: ['GET'])]
  public function entityFields(Request $request, OrgEntityFieldProvider $fields): ApiResponse
  {
    $type = (string) $request->query->get('type', '');
    if ($fields->entityClass($type) === null) {
      return ApiResponse::error('', 'orgDetail.badType');
    }

    return ApiResponse::success(json_encode($fields->schema($type)));
  }

  /**
   * 解析组织对象的关联属性（用于表单控件“数据关联/自动带入”）。
   * Resolve an org object's related attributes (for control data-linking / auto-fill).
   *
   * GET /api/admin/org/relations?type=user|department|company&id=<uuid>
   * 返回 / returns: { company: {id,name}|null, department: {id,name,path}|null }
   */
  #[Route('/api/admin/org/relations', name: 'api_org_relations', methods: ['GET'])]
  public function relations(Request $request, EntityManagerInterface $em, \App\Service\Organization\DepartmentDisplayService $display, OrgEntityFieldProvider $fields): Response
  {
    $type = (string) $request->query->get('type', '');
    $id = (string) $request->query->get('id', '');

    $company = null;
    $department = null;
    $employee = null;
    $entity = null;
    $extra = [];

    // 部分 getter 声明了非空返回类型但字段可能为 null，安全调用 / guard nullable getters.
    $val = static function (callable $fn) {
      try { return $fn(); } catch (\Throwable $e) { return null; }
    };

    if ($id !== '') {
      if ($type === 'user') {
        $employee = $em->getRepository(Employee::class)->find($id);
        if ($employee) {
          $entity = $employee;
          $company = $employee->getCompany();
          $department = $employee->getDepartment();
        }
      } elseif ($type === 'department') {
        $dept = $em->getRepository(Department::class)->find($id);
        if ($dept) {
          $entity = $dept;
          $company = $dept->getCompany();
          $extra['code'] = (string) ($val(fn () => $dept->getCode()) ?: '');
          $parent = $val(fn () => $dept->getParent());
          if ($parent && (string) $val(fn () => $parent->getType()) !== 'corperations') {
            $extra['parent'] = (string) ($parent->getName() ?: $parent->getAlias());
          }
          $extra['manager'] = (string) ($val(fn () => $dept->getBuMenJingLi()) ?: '');
        }
      } elseif ($type === 'company') {
        $company = $em->getRepository(Company::class)->find($id);
        if ($company) {
          $entity = $company;
          $extra['code'] = (string) ($val(fn () => $company->getCode()) ?: '');
          $parent = $val(fn () => $company->getParent());
          if ($parent) {
            $extra['parent'] = (string) ($parent->getName() ?: $parent->getAlias());
          }
          $extra['phone'] = (string) ($val(fn () => $company->getPhone()) ?: '');
          $extra['email'] = (string) ($val(fn () => $company->getEmail()) ?: '');
          $extra['address'] = (string) ($val(fn () => $company->getAddress()) ?: '');
        }
      } elseif ($type === 'positionLevel') {
        // 职级信息（供「显示信息」展示）/ position-level details for the "display info" feature
        $level = $em->getRepository(PositionLevel::class)->find($id);
        if ($level) {
          $entity = $level;
          $extra['code'] = (string) ($val(fn () => $level->getCode()) ?: '');
          $order = $val(fn () => $level->getLevelOrder());
          if ($order !== null) { $extra['levelOrder'] = (string) $order; }
          $salary = static function ($v): string {
            if ($v === null || $v === '') { return ''; }
            return rtrim(rtrim(number_format((float) $v, 2, '.', ''), '0'), '.');
          };
          $min = $val(fn () => $level->getSalaryMin());
          $max = $val(fn () => $level->getSalaryMax());
          $minText = $salary($min);
          $maxText = $salary($max);
          if ($minText !== '' && $maxText !== '') {
            $extra['salary'] = $minText.' - '.$maxText;
          } elseif ($minText !== '' || $maxText !== '') {
            $extra['salary'] = $minText !== '' ? $minText : $maxText;
          }
          $extra['description'] = (string) ($val(fn () => $level->getDescription()) ?: '');
        }
      } elseif ($type === 'position') {
        $position = $em->getRepository(Position::class)->find($id);
        if ($position) {
          $entity = $position;
          // 岗位自身的职务级别（供数据关联带入）/ the position's level for data-linking
          $positionLevel = $val(fn () => $position->getLevel());
          if ($positionLevel && $positionLevel->getId()) {
            $extra['positionLevel'] = [
              'id' => (string) $positionLevel->getId(),
              'name' => $this->positionLevelLabel($positionLevel),
            ];
          }
        }
      }
    }

    $data = [
      'company' => ($company && $company->getId())
        ? ['id' => (string) $company->getId(), 'name' => (string) ($company->getName() ?: $company->getAlias())]
        : null,
      'department' => ($department && $department->getId())
        ? [
          'id' => (string) $department->getId(),
          'name' => (string) ($department->getName() ?: $department->getAlias()),
          'path' => $display->displayName($department),
        ]
        : null,
    ] + $extra;

    // 人员扩展属性：供「显示信息」（选中人员后额外展示的对象属性）
    // Extra user attributes for the "display fields" feature.
    if ($employee) {
      $position = $employee->getPosition();
      $level = $position ? $position->getLevel() : null;
      $data['employeeNo'] = (string) ($employee->getEmployeeNo() ?: '');
      $data['position'] = ($position && $position->getId())
        ? ['id' => (string) $position->getId(), 'name' => (string) $position->getName()]
        : null;
      $data['positionLevel'] = ($level && $level->getId())
        ? ['id' => (string) $level->getId(), 'name' => $this->positionLevelLabel($level)]
        : null;
    }

    // 设计器「显示信息」勾选的动态属性（按 EntityProperty 元数据解析）
    // Dynamic attributes picked in the designer, resolved from EntityProperty metadata.
    $requested = trim((string) $request->query->get('fields', ''));
    if ($entity && $requested !== '') {
      $labels = [];
      foreach (array_filter(array_map('trim', explode(',', $requested))) as $key) {
        if ($key === '') {
          continue;
        }
        // 动态字段的标签随数据返回，供「显示信息」直接展示 / labels for dynamic fields
        $label = $fields->label($type, $key);
        if ($label !== null) {
          $labels[$key] = $label;
        }
        if (array_key_exists($key, $data)) {
          continue;
        }
        $value = $fields->value($type, $entity, $key);
        if ($value !== null) {
          $data[$key] = $value;
        }
      }
      if ($labels !== []) {
        $data['_labels'] = $labels;
      }
    }

    return ApiResponse::success(json_encode($data), '200', 'success');
  }

  /** 职务级别展示名「名称（编码）」 / position-level label "name (code)" */
  private function positionLevelLabel(PositionLevel $level): string
  {
    $name = (string) ($level->getName() ?: $level->getId());
    $code = (string) ($level->getCode() ?: '');

    return $code !== '' ? $name.'（'.$code.'）' : $name;
  }

  /**
   * 组织实体详情（用于人员/部门/公司控件已选值的链接抽屉）
   * Org entity detail for the link drawer of selected user/department/company values.
   *
   * GET /api/admin/org/entity-detail?type=user|department|company&id=<uuid>
   * 返回 / returns: { type, title, subtitle, fields: [{ labelKey, value }] }
   */
  #[Route('/api/admin/org/entity-detail', name: 'api_org_entity_detail', methods: ['GET'])]
  public function entityDetail(Request $request, EntityManagerInterface $em, \App\Service\Organization\DepartmentDisplayService $display, OrgEntityFieldProvider $fieldProvider): Response
  {
    $type = (string) $request->query->get('type', '');
    $id = (string) $request->query->get('id', '');

    $fields = [];
    $entity = null;
    // 安全调用 getter：部分 getter 声明了 string 返回类型但字段可能为 null，会抛错。
    // Safe getter call: some getters declare a string return type but may return null.
    $val = static function (callable $fn) {
      try { return $fn(); } catch (\Throwable $e) { return null; }
    };
    $add = static function (array &$fields, string $labelKey, $value): void {
      if (is_string($value)) { $value = trim($value); }
      if ($value === null || $value === '') { return; }
      $fields[] = ['labelKey' => $labelKey, 'value' => (string) $value];
    };

    $title = '';
    $subtitle = '';

    if ($type === 'user') {
      $emp = $em->getRepository(Employee::class)->find($id);
      if (!$emp) { return ApiResponse::error('', 'orgDetail.notFound'); }
      $entity = $emp;
      $title = (string) $val(fn () => $emp->getName());
      $subtitle = (string) $val(fn () => $emp->getEmployeeNo());
      $add($fields, 'orgDetail.name', $val(fn () => $emp->getName()));
      $add($fields, 'orgDetail.employeeNo', $val(fn () => $emp->getEmployeeNo()));
      $add($fields, 'orgDetail.englishName', $val(fn () => $emp->getEnglishName()));
      $dept = $val(fn () => $emp->getDepartment());
      if ($dept) { $add($fields, 'orgDetail.department', $display->displayName($dept)); }
      $company = $val(fn () => $emp->getCompany());
      if ($company) { $add($fields, 'orgDetail.company', $company->getName() ?: $company->getAlias()); }
      $position = $val(fn () => $emp->getPosition());
      if ($position) { $add($fields, 'orgDetail.position', $val(fn () => $position->getName())); }
      $level = $position ? $val(fn () => $position->getLevel()) : null;
      if ($level) { $add($fields, 'orgDetail.positionLevel', $val(fn () => $level->getName())); }
      $add($fields, 'orgDetail.username', $val(fn () => $emp->getUsername()));
      $add($fields, 'orgDetail.mobile', $val(fn () => $emp->getMobile()));
      $add($fields, 'orgDetail.email', $val(fn () => $emp->getEmail()));
      $hire = $val(fn () => $emp->getHireDate());
      if ($hire) { $add($fields, 'orgDetail.hireDate', $hire->format('Y-m-d')); }
      $add($fields, 'orgDetail.status', $val(fn () => $emp->getWorkStatus()) ?: $val(fn () => $emp->getEmploymentStatus()));
    } elseif ($type === 'department') {
      $dept = $em->getRepository(Department::class)->find($id);
      if (!$dept) { return ApiResponse::error('', 'orgDetail.notFound'); }
      $entity = $dept;
      $title = (string) ($val(fn () => $dept->getName()) ?: $val(fn () => $dept->getAlias()));
      $subtitle = $display->displayName($dept);
      $add($fields, 'orgDetail.name', $val(fn () => $dept->getName()));
      $add($fields, 'orgDetail.alias', $val(fn () => $dept->getAlias()));
      $company = $val(fn () => $dept->getCompany());
      if ($company) { $add($fields, 'orgDetail.company', $company->getName() ?: $company->getAlias()); }
      $parent = $val(fn () => $dept->getParent());
      if ($parent && $val(fn () => $parent->getType()) !== 'corperations') {
        $add($fields, 'orgDetail.parent', $parent->getName() ?: $parent->getAlias());
      }
      $add($fields, 'orgDetail.code', $val(fn () => $dept->getCode()));
      $add($fields, 'orgDetail.manager', $val(fn () => $dept->getBuMenJingLi()));
    } elseif ($type === 'company') {
      $company = $em->getRepository(Company::class)->find($id);
      if (!$company) { return ApiResponse::error('', 'orgDetail.notFound'); }
      $entity = $company;
      $title = (string) ($val(fn () => $company->getName()) ?: $val(fn () => $company->getAlias()));
      $subtitle = (string) $val(fn () => $company->getAlias());
      $add($fields, 'orgDetail.name', $val(fn () => $company->getName()));
      $add($fields, 'orgDetail.alias', $val(fn () => $company->getAlias()));
      $add($fields, 'orgDetail.code', $val(fn () => $company->getCode()));
      $parent = $val(fn () => $company->getParent());
      if ($parent) { $add($fields, 'orgDetail.parent', $parent->getName() ?: $parent->getAlias()); }
      $add($fields, 'orgDetail.phone', $val(fn () => $company->getPhone()));
      $add($fields, 'orgDetail.email', $val(fn () => $company->getEmail()));
      $add($fields, 'orgDetail.address', $val(fn () => $company->getAddress()));
    } elseif ($type === 'positionLevel') {
      // 职务级别（与职级管理一致）/ position level, mirroring the level admin
      $level = $em->getRepository(PositionLevel::class)->find($id);
      if (!$level) { return ApiResponse::error('', 'orgDetail.notFound'); }
      $entity = $level;
      $title = (string) ($val(fn () => $level->getName()) ?: $id);
      $subtitle = (string) ($val(fn () => $level->getCode()) ?: '');
      $add($fields, 'orgDetail.name', $val(fn () => $level->getName()));
      $add($fields, 'orgDetail.code', $val(fn () => $level->getCode()));
      $add($fields, 'orgDetail.levelOrder', $val(fn () => $level->getLevelOrder()));
      $num = static function ($v): string {
        if ($v === null || $v === '') { return ''; }
        return rtrim(rtrim(number_format((float) $v, 2, '.', ''), '0'), '.');
      };
      $min = $num($val(fn () => $level->getSalaryMin()));
      $max = $num($val(fn () => $level->getSalaryMax()));
      if ($min !== '' && $max !== '') {
        $add($fields, 'orgDetail.salaryRange', $min.' - '.$max);
      } elseif ($min !== '' || $max !== '') {
        $add($fields, 'orgDetail.salaryRange', $min !== '' ? $min : $max);
      }
      $add($fields, 'orgDetail.description', $val(fn () => $level->getDescription()));
    } elseif ($type === 'position') {
      // 岗位 / position
      $position = $em->getRepository(Position::class)->find($id);
      if (!$position) { return ApiResponse::error('', 'orgDetail.notFound'); }
      $entity = $position;
      $title = (string) ($val(fn () => $position->getName()) ?: $id);
      $subtitle = (string) ($val(fn () => $position->getCode()) ?: '');
      $add($fields, 'orgDetail.name', $val(fn () => $position->getName()));
      $add($fields, 'orgDetail.code', $val(fn () => $position->getCode()));
      $posDept = $val(fn () => $position->getDepartment());
      if ($posDept) { $add($fields, 'orgDetail.department', $display->displayName($posDept)); }
      $posLevel = $val(fn () => $position->getLevel());
      if ($posLevel) { $add($fields, 'orgDetail.level', $val(fn () => $posLevel->getName())); }
      $add($fields, 'orgDetail.positionType', $val(fn () => $position->getType()));
      $add($fields, 'orgDetail.description', $val(fn () => $position->getDescription()));
    } else {
      return ApiResponse::error('', 'orgDetail.badType');
    }

    // 只返回设计器勾选的属性（fields=name,code,...）；留空表示全部。
    // 勾选的属性可以来自 EntityProperty 元数据（含后续新增/自定义属性）。
    // Only the attributes picked in the designer; empty means all. Picked keys may come from
    // EntityProperty metadata (including properties added later).
    $wanted = trim((string) $request->query->get('fields', ''));
    if ($wanted !== '') {
      $keys = array_filter(array_map('trim', explode(',', $wanted)), static fn ($k) => $k !== '');
      $byKey = [];
      foreach ($fields as $f) {
        $key = str_starts_with($f['labelKey'], 'orgDetail.') ? substr($f['labelKey'], 10) : $f['labelKey'];
        if (!isset($byKey[$key])) { $byKey[$key] = $f; }
      }
      $ordered = [];
      foreach ($keys as $key) {
        if (isset($byKey[$key])) { $ordered[] = $byKey[$key]; continue; }
        $label = $fieldProvider->label($type, $key);
        if ($label === null) { continue; }
        $value = $entity ? $fieldProvider->value($type, $entity, $key) : null;
        if ($value !== null) { $ordered[] = ['labelKey' => $label, 'value' => $value]; }
      }
      $fields = $ordered;
    }

    return ApiResponse::success(json_encode([
      'type' => $type,
      'title' => $title,
      'subtitle' => $subtitle,
      'fields' => $fields,
    ]), '200', 'success');
  }
}
