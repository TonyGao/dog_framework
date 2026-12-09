<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\CallbackTransformer;
use Symfony\Component\Form\Extension\Core\Type\TextType;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;

/**
 * 标签输入 / Tags input.
 *
 * 模型数据是字符串数组，视图数据是 JSON 字符串（由隐藏域提交）；前端
 * `components/tags.js` 负责 chips 展示、回车/逗号添加与删除。
 * Model data is a string array; view data is a JSON string submitted by a hidden input.
 * The front-end script `components/tags.js` renders chips and handles add/remove.
 */
class TagsType extends AbstractType
{
    public function buildForm(FormBuilderInterface $builder, array $options): void
    {
        $builder->addModelTransformer(new CallbackTransformer(
            static fn ($value): string => self::encode(self::normalize($value)),
            static fn ($value): array => self::normalize($value)
        ));
    }

    public function getParent(): string
    {
        return TextType::class;
    }

    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        // 供模板直接渲染 chips，避免在 Twig 里解析 JSON / expose parsed tags to the theme
        $view->vars['tags'] = self::normalize($form->getData());
    }

    public function getBlockPrefix(): string
    {
        return 'tags';
    }

    /**
     * 归一化为去重、去空白的字符串数组；兼容 JSON 与旧版逗号分隔文本。
     * Normalize to a unique, trimmed string list; accepts JSON and legacy CSV text.
     *
     * @return string[]
     */
    public static function normalize($value): array
    {
        if (null === $value) {
            return [];
        }

        if (\is_array($value)) {
            $items = $value;
        } else {
            $text = trim((string) $value);
            if ('' === $text) {
                return [];
            }
            $decoded = json_decode($text, true);
            if (\is_array($decoded)) {
                $items = $decoded;
            } else {
                $parts = preg_split('/[,，\n\r]+/u', $text);
                $items = false === $parts ? [] : $parts;
            }
        }

        $tags = [];
        foreach ($items as $item) {
            if (\is_array($item) || \is_object($item)) {
                continue;
            }
            $tag = trim((string) $item);
            if ('' !== $tag && !\in_array($tag, $tags, true)) {
                $tags[] = $tag;
            }
        }

        return $tags;
    }

    /**
     * @param string[] $tags
     */
    private static function encode(array $tags): string
    {
        return [] === $tags ? '' : (string) json_encode($tags, JSON_UNESCAPED_UNICODE);
    }
}
