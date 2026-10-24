<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 树形选择控件 / Tree selector.
 *
 * 以选项集树为数据源，非复合类型，提交选中值（或数组）的 JSON。
 * Tree selector backed by an option-set tree; submits selected value(s) as JSON.
 */
class TreeSelectType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['tree'] = $options['tree'];
        $view->vars['multiple'] = $options['multiple'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'tree' => [],
            'multiple' => false,
            'compound' => false,
        ]);
        $resolver->setAllowedTypes('tree', 'array');
    }

    public function getBlockPrefix(): string
    {
        return 'tree_select';
    }
}
