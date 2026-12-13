<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 省市区地址控件 / Region address (province/city/district + detail).
 *
 * 以选项集树渲染三级级联 + 详细地址，非复合类型，提交 JSON 字符串。
 * Renders 3-level cascade + detail address from an option-set tree; submits JSON.
 */
class RegionAddressType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['tree'] = $options['tree'];
        $view->vars['postal'] = $options['postal'];
        $view->vars['detail_placeholder'] = $options['detail_placeholder'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'tree' => [],
            'postal' => false,
            'detail_placeholder' => '',
            'compound' => false,
        ]);
        $resolver->setAllowedTypes('tree', 'array');
        $resolver->setAllowedTypes('postal', 'bool');
        $resolver->setAllowedTypes('detail_placeholder', 'string');
    }

    public function getBlockPrefix(): string
    {
        return 'region_address';
    }
}
