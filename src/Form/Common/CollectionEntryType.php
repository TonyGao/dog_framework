<?php

namespace App\Form\Common;

use App\Lib\Str;
use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 明细集合子项表单 / Collection entry form.
 *
 * 按 `fields` 选项动态构建子字段，用于「明细表 / 子表单」集合控件的每一项。
 * Builds sub-fields dynamically from the `fields` option for each collection entry.
 */
class CollectionEntryType extends AbstractType
{
    public function buildForm(FormBuilderInterface $builder, array $options): void
    {
        foreach ($options['fields'] as $f) {
            if (!\is_array($f)) {
                continue;
            }
            $name = (string) ($f['name'] ?? '');
            if ('' === $name) {
                continue;
            }
            $type = (string) ($f['type'] ?? 'string');
            $opts = [
                'label' => (string) ($f['label'] ?? $name),
                'required' => (bool) ($f['required'] ?? false),
            ];
            if (!empty($f['placeholder'])) {
                $opts['attr']['placeholder'] = (string) $f['placeholder'];
            }
            if (\in_array($type, ['select', 'radio', 'checkbox'], true)) {
                $choices = [];
                foreach (($f['choices'] ?? []) as $c) {
                    if (\is_array($c)) {
                        $choices[(string) ($c['label'] ?? $c['value'] ?? '')] = (string) ($c['value'] ?? '');
                    }
                }
                $opts['choices'] = $choices;
                $opts['choice_translation_domain'] = false;
                if (\in_array($type, ['radio', 'checkbox'], true)) {
                    $opts['expanded'] = true;
                }
            }
            $class = Str::convertFormType($type) ?: TextType::class;
            $builder->add($name, $class, $opts);
        }
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'fields' => [],
            'data_class' => null,
        ]);
        $resolver->setAllowedTypes('fields', 'array');
    }
}
