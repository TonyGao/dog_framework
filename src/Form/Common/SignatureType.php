<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 手写签名控件 / Signature pad.
 *
 * 非复合类型，提交值为 PNG data URL 字符串。
 * Non-compound field; submits a PNG data-URL string.
 */
class SignatureType extends AbstractType
{
    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults(['compound' => false]);
    }

    public function getBlockPrefix(): string
    {
        return 'signature';
    }
}
