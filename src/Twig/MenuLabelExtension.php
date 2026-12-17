<?php

namespace App\Twig;

use Symfony\Contracts\Translation\TranslatorInterface;
use Twig\Extension\AbstractExtension;
use Twig\TwigFilter;

/**
 * 系统菜单标签翻译 / Translate system menu labels.
 *
 * 系统预置菜单按中文标签映射到翻译键；管理员自定义的菜单标签保持原样。
 * Built-in system menu labels map to translation keys; custom admin labels stay as entered.
 */
class MenuLabelExtension extends AbstractExtension
{
    /** @var array<string, string> */
    private const LABEL_KEYS = [
        '首页' => 'menuLabel.home',
        '组织架构' => 'menuLabel.organization',
        '公司架构' => 'menuLabel.companyStructure',
        '部门管理' => 'menuLabel.departments',
        '岗位管理' => 'menuLabel.positions',
        '职级管理' => 'menuLabel.positionLevels',
        '人员管理' => 'menuLabel.personnel',
        '花名册' => 'menuLabel.roster',
        '模型和接口' => 'menuLabel.modelsApis',
        '模型管理' => 'menuLabel.modelManagement',
        '接口管理' => 'menuLabel.apiManagement',
        'LLM配置' => 'menuLabel.llmConfig',
        '应用程序构建器' => 'menuLabel.applicationBuilder',
        '视图设计器' => 'menuLabel.viewDesigner',
        '表单设计器' => 'menuLabel.formDesigner',
        '应用中心' => 'menuLabel.appCenter',
        '待办中心' => 'menuLabel.todoCenter',
        '工作台' => 'menuLabel.workbench',
        '菜单管理' => 'menuLabel.menuManagement',
        '系统设置' => 'menuLabel.systemSettings',
        '系统基础配置' => 'menuLabel.systemBasicConfig',
        '存储配置' => 'menuLabel.storageConfig',
        '安全配置' => 'menuLabel.securityConfig',
        '邮件配置' => 'menuLabel.mailConfig',
        '定时任务' => 'menuLabel.scheduledTasks',
        '系统日历' => 'menuLabel.systemCalendar',
        '系统管理员管理' => 'menuLabel.systemAdministrators',
        '选项与枚举' => 'menuLabel.optionsEnums',
    ];

    public function __construct(private readonly TranslatorInterface $translator)
    {
    }

    public function getFilters(): array
    {
        return [
            new TwigFilter('ef_menu_label', [$this, 'label']),
        ];
    }

    /**
     * 翻译预置菜单标签；未命中的自定义标签原样返回 / translate known labels, keep custom ones.
     */
    public function label(?string $label): string
    {
        $label = trim((string) $label);
        if ('' === $label) {
            return '';
        }
        $key = self::LABEL_KEYS[$label] ?? null;
        if (null === $key) {
            return $label;
        }
        $translated = $this->translator->trans($key);

        return $translated === $key ? $label : $translated;
    }
}
