<?php

namespace App\Service\Form;

use Symfony\Component\Form\FormView;

/**
 * 表单设计槽位填充 / hydrate design slots with real Symfony widgets.
 *
 * 设计稿（表格 / 自定义布局）里 `.ef-form-widget[data-field-name]` 是字段槽位：
 * 运行期把槽位内部替换成对应字段的 `form_widget` 输出，保留外层元素与 data-*，
 * 从而在不重排布局的前提下得到真实表单字段（name / CSRF / 校验 / 错误）。
 * Replaces the inner HTML of each `.ef-form-widget[data-field-name]` slot with the
 * real form widget while keeping the slot element, its classes and data attributes.
 */
final class FormDesignHydrator
{
    /**
     * @param callable(string, FormView): string $renderWidget 渲染单字段 widget + 错误
     */
    public function hydrate(string $html, FormView $formView, callable $renderWidget): string
    {
        if ('' === trim($html)) {
            return $html;
        }

        $useErrors = libxml_use_internal_errors(true);
        $dom = new \DOMDocument();
        $dom->loadHTML('<?xml encoding="UTF-8"><div>' . $html . '</div>', LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_use_internal_errors($useErrors);
        $xpath = new \DOMXPath($dom);

        $slots = $xpath->query("//*[contains(concat(' ', normalize-space(@class), ' '), ' ef-form-widget ')][@data-field-name]");
        $done = [];

        foreach ($slots as $slot) {
            if (!$slot instanceof \DOMElement) {
                continue;
            }

            $name = trim($slot->getAttribute('data-field-name'));
            if ('' === $name || isset($done[$name])) {
                continue;
            }

            $child = $formView->children[$name] ?? null;
            if (!$child instanceof FormView) {
                // 纯展示 / 计算 / 未绑定字段：保留设计稿原样 / display-only slots stay static
                continue;
            }

            $rendered = (string) $renderWidget($name, $child);
            if ('' === trim($rendered)) {
                continue;
            }

            while ($slot->firstChild !== null) {
                $slot->removeChild($slot->firstChild);
            }
            foreach ($this->fragmentNodes($dom, $rendered) as $node) {
                $slot->appendChild($node);
            }

            $done[$name] = true;
        }

        $container = $dom->getElementsByTagName('div')->item(0);
        if (!$container instanceof \DOMElement) {
            return $html;
        }

        $out = '';
        foreach ($container->childNodes as $child) {
            $out .= $dom->saveHTML($child);
        }

        return $out !== '' ? $out : $html;
    }

    /**
     * 把 HTML 片段转成可导入目标文档的节点 / import an HTML fragment into the target document.
     *
     * @return \DOMNode[]
     */
    private function fragmentNodes(\DOMDocument $target, string $html): array
    {
        $tmp = new \DOMDocument();
        $useErrors = libxml_use_internal_errors(true);
        $tmp->loadHTML('<?xml encoding="UTF-8"><div>' . $html . '</div>', LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_use_internal_errors($useErrors);

        $wrapper = $tmp->getElementsByTagName('div')->item(0);
        if (!$wrapper instanceof \DOMElement) {
            return [];
        }

        $nodes = [];
        foreach ($wrapper->childNodes as $child) {
            $nodes[] = $target->importNode($child, true);
        }

        return $nodes;
    }
}
