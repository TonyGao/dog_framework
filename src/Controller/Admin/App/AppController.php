<?php

namespace App\Controller\Admin\App;

use App\Controller\BaseController;
use App\Entity\Platform\App;
use App\Entity\Platform\AppMember;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\View;
use App\Entity\Platform\WorkflowDefinition;
use App\Service\App\AppCategoryService;
use App\Service\App\AppService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 应用中心页面 / Application center pages.
 */
#[IsGranted('ROLE_ADMIN')]
class AppController extends BaseController
{
    /**
     * 应用中心首页（应用卡片）/ App center (app cards).
     */
    #[Route('/admin/app/index', name: 'admin_app_index')]
    public function index(AppService $appService, AppCategoryService $categoryService): Response
    {
        $apps = $appService->list();
        $ids = array_map(static fn (App $app) => (string) $app->getId(), $apps);

        // 按分类分组（archived 单独成组）/ group by category, archived separately
        $grouped = [];
        $archived = [];
        foreach ($apps as $app) {
            if ($app->getStatus() === 'archived') {
                $archived[] = $app;
                continue;
            }
            $grouped[$app->getCategory() ?: ''][] = $app;
        }

        // 分类顺序：维护顺序 → 已使用但未维护 → 未分类 / category order
        $categories = $categoryService->list();
        $tabCategories = [];
        foreach ($categories as $category) {
            $tabCategories[] = $category->getName();
        }
        foreach (array_keys($grouped) as $used) {
            if ($used !== '' && !\in_array($used, $tabCategories, true)) {
                $tabCategories[] = $used;
            }
        }

        $groups = [];
        foreach ($tabCategories as $category) {
            if (isset($grouped[$category])) {
                $groups[] = ['category' => $category, 'apps' => $grouped[$category]];
            }
        }
        if (isset($grouped[''])) {
            $groups[] = ['category' => '', 'apps' => $grouped['']];
        }

        return $this->render('admin/app/index.html.twig', [
            'groups' => $groups,
            'archived' => $archived,
            'memberCounts' => $appService->memberCounts($ids),
            'categories' => $categories,
            'tabCategories' => $tabCategories,
        ]);
    }

    /**
     * 应用构建器（对话 + 预览 + 施工清单）/ App builder.
     */
    #[Route('/admin/app/design/{id}', name: 'admin_app_design')]
    public function design(string $id, AppService $appService, AppCategoryService $categoryService, EntityManagerInterface $em, \Symfony\Component\HttpFoundation\Request $request): Response
    {
        $application = $appService->require($id);

        // 当前标签页由 URL 决定（?tab=），保证可直达/可回退 /
        // the active tab is driven by the URL (?tab=) so it is shareable and back-navigable
        $activeTab = (string) $request->query->get('tab', 'basic');
        if (!\in_array($activeTab, ['basic', 'form', 'flow', 'advanced'], true)) {
            $activeTab = 'basic';
        }

        $formResource = $em->getRepository(AppResource::class)
            ->findOneBy(['app' => $application, 'assetType' => AppResource::TYPE_VIEW, 'role' => AppResource::ROLE_FORM]);
        $formView = $formResource !== null
            ? $em->getRepository(View::class)->find($formResource->getAssetId())
            : null;

        $workflow = $em->getRepository(WorkflowDefinition::class)->findOneBy(['app' => $application]);
        $members = $em->getRepository(AppMember::class)->findBy(['app' => $application]);

        // 成员姓名（供发起范围/管理员回显，支持多类型）/ member names for display, multi-type
        $byType = ['employee' => [], 'department' => [], 'company' => [], 'corporation' => []];
        foreach ($members as $member) {
            $type = $member->getSubjectType();
            if (isset($byType[$type])) {
                $byType[$type][] = $member->getSubjectId();
            }
        }
        $names = [];
        $resolve = static function (string $type, string $class, callable $name) use ($em, &$names, $byType): void {
            if ($byType[$type] === []) {
                return;
            }
            foreach ($em->getRepository($class)->findBy(['id' => $byType[$type]]) as $entity) {
                $names[$type.':'.$entity->getId()] = $name($entity);
            }
        };
        $resolve('employee', \App\Entity\Organization\Employee::class, static fn ($e) => (string) $e->getName());
        $resolve('department', \App\Entity\Organization\Department::class, static fn ($d) => (string) $d->getName());
        $resolve('company', \App\Entity\Organization\Company::class, static fn ($c) => (string) $c->getName());
        $resolve('corporation', \App\Entity\Organization\Corporation::class, static fn ($c) => (string) $c->getName());

        $memberList = array_map(static fn (AppMember $m) => [
            'id' => $m->getSubjectId(),
            'type' => $m->getSubjectType(),
            'name' => $names[$m->getSubjectType().':'.$m->getSubjectId()] ?? $m->getSubjectId(),
            'role' => $m->getRole(),
        ], $members);

        return $this->render('admin/app/design.html.twig', [
            'application' => $application,
            'categories' => $categoryService->list(),
            'formView' => $formView,
            'workflow' => $workflow,
            'memberList' => $memberList,
            'activeTab' => $activeTab,
        ]);
    }
}
