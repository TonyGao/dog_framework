<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 穿梭框控件 / Transfer (dual-list) selector.
 *
 * 非复合类型，提交选中值数组的 JSON。
 * Dual-list transfer selector; submits selected values as a JSON array.
 */
class TransferType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['choices_data'] = $options['choices_data'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'choices_data' => [],
            'compound' => false,
        ]);
        $resolver->setAllowedTypes('choices_data', 'array');
    }

    public function getBlockPrefix(): string
    {
        return 'transfer';
    }
}
