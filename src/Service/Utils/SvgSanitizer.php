<?php

namespace App\Service\Utils;

/**
 * 内联 SVG 安全过滤器 / inline SVG sanitizer.
 *
 * 只保留绘图所需的标签与属性，移除脚本、事件、外部链接与样式，
 * 用于 AI 生成的图形以及用户自定义 SVG。
 *
 * Keeps only drawing-related tags/attributes and strips scripts, event handlers,
 * external links and styles. Used for AI-generated and user-provided SVG.
 */
final class SvgSanitizer
{
    private const ALLOWED_TAGS = [
        'svg' => true,
        'g' => true,
        'path' => true,
        'rect' => true,
        'circle' => true,
        'ellipse' => true,
        'line' => true,
        'polyline' => true,
        'polygon' => true,
        'text' => true,
        'tspan' => true,
        'defs' => true,
        'lineargradient' => true,
        'radialgradient' => true,
        'stop' => true,
        'clippath' => true,
        'mask' => true,
        'pattern' => true,
        'use' => true,
        'title' => true,
        'desc' => true,
    ];

    private const ALLOWED_ATTRS = [
        'id' => true,
        'class' => true,
        'viewbox' => true,
        'xmlns' => true,
        'width' => true,
        'height' => true,
        'x' => true,
        'y' => true,
        'x1' => true,
        'y1' => true,
        'x2' => true,
        'y2' => true,
        'cx' => true,
        'cy' => true,
        'r' => true,
        'rx' => true,
        'ry' => true,
        'd' => true,
        'points' => true,
        'fill' => true,
        'fill-opacity' => true,
        'fill-rule' => true,
        'stroke' => true,
        'stroke-width' => true,
        'stroke-linecap' => true,
        'stroke-linejoin' => true,
        'stroke-dasharray' => true,
        'stroke-dashoffset' => true,
        'stroke-opacity' => true,
        'opacity' => true,
        'transform' => true,
        'offset' => true,
        'stop-color' => true,
        'stop-opacity' => true,
        'gradientunits' => true,
        'gradienttransform' => true,
        'clippathunits' => true,
        'maskunits' => true,
        'patternunits' => true,
        'patterncontentunits' => true,
        'font-family' => true,
        'font-size' => true,
        'font-weight' => true,
        'text-anchor' => true,
        'dominant-baseline' => true,
        'letter-spacing' => true,
        'dx' => true,
        'dy' => true,
        'rotate' => true,
        'href' => true,
        'role' => true,
        'aria-hidden' => true,
        'focusable' => true,
    ];

    /**
     * 过滤并返回安全的 SVG 字符串；无效输入返回 null。
     * Returns a sanitized SVG string, or null when the input is not a usable SVG.
     */
    public function sanitize(string $svg, int $maxBytes = 102400): ?string
    {
        $svg = trim($svg);
        if ('' === $svg || \strlen($svg) > $maxBytes || false === stripos($svg, '<svg')) {
            return null;
        }

        $dom = new \DOMDocument();
        $previous = libxml_use_internal_errors(true);
        $loaded = $dom->loadXML($svg, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if (!$loaded || !$dom->documentElement) {
            return null;
        }

        $root = $dom->documentElement;
        if ('svg' !== strtolower($root->localName ?: $root->nodeName)) {
            return null;
        }

        $this->cleanNode($root);
        $root->setAttribute('xmlns', 'http://www.w3.org/2000/svg');

        $out = $dom->saveXML($root);

        return false === $out ? null : trim($out);
    }

    private function cleanNode(\DOMElement $node): void
    {
        $this->cleanAttributes($node);

        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child instanceof \DOMElement) {
                $tag = strtolower($child->localName ?: $child->nodeName);
                if (!isset(self::ALLOWED_TAGS[$tag])) {
                    $node->removeChild($child);
                    continue;
                }
                $this->cleanNode($child);
                continue;
            }
            if ($child instanceof \DOMComment || $child instanceof \DOMProcessingInstruction) {
                $node->removeChild($child);
            }
        }
    }

    private function cleanAttributes(\DOMElement $node): void
    {
        foreach (iterator_to_array($node->attributes) as $attr) {
            $name = strtolower($attr->nodeName);

            if (str_starts_with($name, 'on')) {
                $node->removeAttributeNode($attr);
                continue;
            }
            if (!isset(self::ALLOWED_ATTRS[$name])) {
                $node->removeAttributeNode($attr);
                continue;
            }

            $value = trim((string) $attr->nodeValue);

            // 只允许本地引用（渐变/裁剪/符号）/ local references only
            if (\in_array($name, ['href', 'xlink:href'], true) && ('' === $value || '#' !== $value[0])) {
                $node->removeAttributeNode($attr);
                continue;
            }

            // fill/stroke 只允许颜色或本地 url(#id) / only colors or local url(#id)
            if (\in_array($name, ['fill', 'stroke'], true) && false !== stripos($value, 'url(')) {
                if (!preg_match('/^url\(\s*#[\w-]+\s*\)$/i', $value)) {
                    $node->removeAttributeNode($attr);
                }
            }
        }
    }

}
