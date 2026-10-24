<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 组织范围选择控件 / Organization scope selector.
 *
 * 非复合类型，提交值是以通用选择器（EfScopeSelector）产出的 JSON 字符串；
 * 用于「表单控件调色板」创建的组织类独立控件（公司/部门/用户/职务级别/岗位）。
 * Non-compound field; submits a JSON string produced by the generic scope selector.
 */
class OrgSelectorType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['types'] = $options['types'];
        $view->vars['multiple'] = $options['multiple'];
        $view->vars['placeholder'] = $options['placeholder'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'types' => ['company'],
            'multiple' => false,
            'compound' => false,
            'placeholder' => null,
        ]);
        $resolver->setAllowedTypes('types', 'array');
        $resolver->setAllowedTypes('multiple', 'bool');
    }

    public function getBlockPrefix(): string
    {
        return 'org_selector';
    }
}
