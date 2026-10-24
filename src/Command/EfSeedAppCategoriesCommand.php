<?php

namespace App\Command;

use App\Entity\Platform\AppCategory;
use App\Service\App\AppCategoryService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 内置应用/表单分类 / Built-in app (form) categories.
 *
 * 幂等：已存在的分类不重复创建，并按既定顺序重排。
 * Idempotent: existing categories are kept and re-ordered to the predefined sequence.
 */
#[AsCommand(name: 'ef:seed-app-categories', description: 'Seed common enterprise app/form categories')]
class EfSeedAppCategoriesCommand extends Command
{
    /** 企业常用表单分类（按推荐顺序）/ Common enterprise form categories, in order */
    private const CATEGORIES = [
        '人事管理',
        '招聘管理',
        '培训管理',
        '薪酬福利',
        '绩效考核',
        '考勤管理',
        '员工关系',
        '财务报销',
        '费用管控',
        '预算管理',
        '合同管理',
        '采购管理',
        '供应商管理',
        '销售管理',
        '客户管理',
        '项目管理',
        '行政办公',
        '资产管理',
        '用印管理',
        '公文管理',
        '会议管理',
        '车辆管理',
        '档案管理',
        '质量管理',
        '生产管理',
        '研发管理',
        '仓储物流',
        '法务合规',
        '审计风控',
        '信息技术',
    ];

    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly AppCategoryService $categoryService,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $repo = $this->em->getRepository(AppCategory::class);

        $ids = [];
        $created = 0;
        foreach (self::CATEGORIES as $name) {
            $category = $repo->findOneBy(['name' => $name]);
            if ($category === null) {
                $category = $this->categoryService->create($name);
                $created++;
            }
            $ids[] = (string) $category->getId();
        }

        // 按既定顺序重排 / reorder to the predefined sequence
        $this->categoryService->reorder($ids);

        $io->success(sprintf('created %d, total %d categories', $created, \count($ids)));

        return Command::SUCCESS;
    }
}
