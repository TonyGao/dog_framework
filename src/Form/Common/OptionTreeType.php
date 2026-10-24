<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 选项树控件 / Option tree selector.
 *
 * 用于级联下拉 / 多级下拉：以选项集解析出的树为数据源，提交值为选中路径的 JSON。
 * Cascader / multi-level selector backed by an option-set tree; submits selected path as JSON.
 */
class OptionTreeType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['tree'] = $options['tree'];
        $view->vars['mode'] = $options['mode'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'tree' => [],
            'mode' => 'multilevel',
            'compound' => false,
        ]);
        $resolver->setAllowedTypes('tree', 'array');
    }

    public function getBlockPrefix(): string
    {
        return 'option_tree';
    }
}
