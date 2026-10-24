<?php

namespace App\Command;

use App\Service\Organization\Option\OptionSetService;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 幂等落库内置选项集 / Idempotently seed built-in option sets.
 */
#[AsCommand(name: 'ef:seed-system-options', description: '初始化系统内置选项集（幂等）')]
class EfSeedSystemOptionsCommand extends Command
{
    public function __construct(private OptionSetService $service)
    {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $created = 0;

        foreach ($this->definitions() as $def) {
            if ($this->service->getSetByCode($def['code'])) {
                continue;
            }
            $set = $this->service->createSet([
                'code' => $def['code'],
                'name' => $def['name'],
                'namespace' => $def['namespace'],
                'scope' => 'system',
                'cascade' => $def['cascade'] ?? false,
                'valueType' => $def['valueType'] ?? 'string',
                'isSystem' => 'sys' === $def['namespace'],
                'description' => $def['description'] ?? null,
            ]);
            $this->service->saveItems((string) $set->getId(), $def['items']);
            $this->service->publish((string) $set->getId(), 'seed');
            ++$created;
        }

        $io->success(sprintf('已创建 %d 个选项集（已存在的跳过）', $created));

        return Command::SUCCESS;
    }

    /** @return array<int,array<string,mixed>> */
    private function definitions(): array
    {
        $t = static fn (string $value, string $zh, string $en = '', ?string $color = null): array => array_filter([
            'value' => $value, 'label' => $zh, 'labels' => $en ? ['en' => $en] : null, 'color' => $color, 'state' => true,
        ], static fn ($v) => null !== $v);

        return [
            [
                'code' => 'sys.employee_status', 'name' => '员工状态', 'namespace' => 'sys', 'description' => '在职状态',
                'items' => [$t('active', '在职', 'Active', '#12B76A'), $t('probation', '试用', 'Probation', '#2E90FA'), $t('resigned', '离职', 'Resigned', '#F79009'), $t('retired', '退休', 'Retired', '#667085'), $t('disabled', '停用', 'Disabled', '#F04438')],
            ],
            [
                'code' => 'sys.priority', 'name' => '优先级', 'namespace' => 'sys',
                'items' => [$t('high', '高', 'High', '#F04438'), $t('medium', '中', 'Medium', '#F79009'), $t('low', '低', 'Low', '#12B76A')],
            ],
            [
                'code' => 'sys.gender', 'name' => '性别', 'namespace' => 'sys',
                'items' => [$t('male', '男', 'Male'), $t('female', '女', 'Female'), $t('other', '其他', 'Other')],
            ],
            [
                'code' => 'org.department_type', 'name' => '部门类型', 'namespace' => 'org',
                'items' => [$t('company', '公司', 'Company'), $t('department', '部门', 'Department'), $t('team', '小组', 'Team')],
            ],
            [
                'code' => 'org.post_type', 'name' => '岗位类型', 'namespace' => 'org',
                'items' => [$t('manage', '管理岗', 'Management'), $t('tech', '技术岗', 'Technology'), $t('business', '业务岗', 'Business'), $t('function', '职能岗', 'Function')],
            ],
            [
                'code' => 'org.education', 'name' => '学历', 'namespace' => 'org',
                'items' => [$t('highschool', '高中', 'High school'), $t('college', '大专', 'College'), $t('bachelor', '本科', "Bachelor's"), $t('master', '硕士', "Master's"), $t('doctor', '博士', 'Doctor')],
            ],
            [
                'code' => 'org.region', 'name' => '地区', 'namespace' => 'org', 'cascade' => true, 'description' => '省/市/区级联',
                'items' => [
                    $t('330000', '浙江省', 'Zhejiang') + ['children' => [
                        $t('330100', '杭州市', 'Hangzhou') + ['children' => [$t('330106', '西湖区', 'Xihu District'), $t('330102', '上城区', 'Shangcheng District')]],
                        $t('330200', '宁波市', 'Ningbo'),
                    ]],
                    $t('320000', '江苏省', 'Jiangsu'),
                    $t('340000', '安徽省', 'Anhui'),
                    $t('350000', '福建省', 'Fujian'),
                    $t('370000', '山东省', 'Shandong'),
                ],
            ],
            [
                'code' => 'app.biz_type', 'name' => '业务类型', 'namespace' => 'app',
                'items' => [$t('sale', '销售', 'Sales'), $t('purchase', '采购', 'Purchase'), $t('expense', '费用', 'Expense')],
            ],
            [
                'code' => 'app.approve_type', 'name' => '审批类型', 'namespace' => 'app',
                'items' => [$t('single', '单级审批', 'Single'), $t('multi', '多级审批', 'Multi'), $t('countersign', '会签', 'Countersign')],
            ],
            [
                'code' => 'form.field_type', 'name' => '字段类型', 'namespace' => 'form',
                'items' => [$t('text', '单行文本', 'Text'), $t('number', '数字', 'Number'), $t('date', '日期', 'Date'), $t('select', '下拉选择', 'Select')],
            ],
            [
                'code' => 'form.db_source', 'name' => '数据源类型', 'namespace' => 'form',
                'items' => [$t('entity', '实体', 'Entity'), $t('sql', 'SQL', 'SQL'), $t('http', 'HTTP', 'HTTP')],
            ],
            [
                'code' => 'sys.enable_status', 'name' => '启用状态', 'namespace' => 'sys',
                'items' => [$t('enabled', '启用', 'Enabled', '#12B76A'), $t('disabled', '停用', 'Disabled', '#98A2B3')],
            ],
            [
                'code' => 'sys.yes_no', 'name' => '是/否', 'namespace' => 'sys',
                'items' => [$t('yes', '是', 'Yes'), $t('no', '否', 'No')],
            ],
            [
                'code' => 'sys.app_status', 'name' => '应用状态', 'namespace' => 'sys',
                'items' => [$t('draft', '草稿', 'Draft', '#98A2B3'), $t('published', '已发布', 'Published', '#12B76A'), $t('archived', '已停用', 'Archived', '#F04438')],
            ],
            [
                'code' => 'sys.workflow_node_type', 'name' => '流程节点类型', 'namespace' => 'sys',
                'items' => [$t('start', '发起', 'Start'), $t('approval', '审批', 'Approval'), $t('condition', '条件', 'Condition'), $t('cc', '抄送', 'CC'), $t('end', '结束', 'End')],
            ],
        ];
    }
}
