<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 树形下拉菜单 / Tree-mode select.
 *
 * 复用 ChoiceType 的提交值、校验、多选与默认值语义，只额外携带层级树用于下拉弹层渲染。
 * Reuses ChoiceType submission, validation, multiple and default-value semantics; the extra
 * tree is only used to render the hierarchy inside the dropdown.
 */
class TreeChoiceType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['tree'] = $options['tree'];
        $view->vars['tree_expand'] = $options['tree_expand'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'tree' => [],
            'tree_expand' => false,
        ]);
        $resolver->setAllowedTypes('tree', 'array');
        $resolver->setAllowedTypes('tree_expand', 'bool');
    }

    public function getParent(): string
    {
        return ChoiceType::class;
    }

    public function getBlockPrefix(): string
    {
        return 'tree_choice';
    }
}
