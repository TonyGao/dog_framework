<?php

namespace App\Service\Utils;

/**
 * 文字图形 SVG 结构审计 / structural audit for text-graphic SVGs.
 *
 * 不做像素渲染，只检查可自动判定的结构与工艺问题，供 AI 自动修复使用。
 * Render-free checks for structure/craft issues; the report is fed back to the model
 * so it can correct its own output before the SVG reaches the canvas.
 */
final class SvgAudit
{
    private const DRAWABLE_TAGS = ['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'];
    private const SAFE_COLORS = ['currentcolor', 'none', 'transparent', '#fff', '#ffffff', '#000', '#000000'];

    /**
     * @return array{
     *   ok: bool,
     *   needsRepair: bool,
     *   score: int,
     *   issues: array<int, array{level: string, code: string, message: string}>,
     *   stats: array<string, int|float>
     * }
     */
    public function audit(string $svg): array
    {
        $issues = [];
        $stats = [
            'elements' => 0,
            'anchors' => 0,
            'hardcodedColors' => 0,
            'tinyShapes' => 0,
            'viewBoxWidth' => 0.0,
            'viewBoxHeight' => 0.0,
        ];

        $dom = new \DOMDocument();
        $previous = libxml_use_internal_errors(true);
        $loaded = $dom->loadXML(trim($svg), LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if (!$loaded || !$dom->documentElement) {
            $issues[] = $this->issue('error', 'invalid-xml', 'The SVG is not well-formed XML.');

            return $this->report($issues, $stats);
        }

        $root = $dom->documentElement;
        if ('svg' !== strtolower($root->localName ?: $root->nodeName)) {
            $issues[] = $this->issue('error', 'missing-svg-root', 'The root element must be <svg>.');

            return $this->report($issues, $stats);
        }

        $viewBox = trim($root->getAttribute('viewBox'));
        $vb = null;
        if ('' === $viewBox) {
            $issues[] = $this->issue('error', 'missing-viewbox', 'Missing viewBox. Add viewBox="0 0 240 120" (or "0 0 200 200" for round seals).');
        } else {
            $parts = preg_split('/[\s,]+/', $viewBox);
            if (!\is_array($parts) || 4 !== \count($parts) || !is_numeric($parts[2]) || !is_numeric($parts[3])
                || (float) $parts[2] <= 0 || (float) $parts[3] <= 0) {
                $issues[] = $this->issue('error', 'invalid-viewbox', 'The viewBox must contain four numbers with positive width and height.');
            } else {
                $vb = [(float) $parts[0], (float) $parts[1], (float) $parts[2], (float) $parts[3]];
                $stats['viewBoxWidth'] = $vb[2];
                $stats['viewBoxHeight'] = $vb[3];
            }
        }

        $xpath = new \DOMXPath($dom);

        foreach (['script', 'foreignobject', 'image', 'iframe', 'style'] as $tag) {
            if ($xpath->query("//*[local-name()='{$tag}']")->length > 0) {
                $issues[] = $this->issue('error', 'forbidden-element', "Element <{$tag}> is not allowed in a decorative SVG.");
            }
        }

        $hrefs = $xpath->query('//*[@href]');
        if ($hrefs) {
            foreach ($hrefs as $hrefNode) {
                $href = trim((string) $hrefNode->getAttribute('href'));
                if ('' !== $href && '#' !== $href[0]) {
                    $issues[] = $this->issue('error', 'external-reference', 'External references are not allowed; use local #ids only.');
                    break;
                }
            }
        }

        if ($xpath->query("//*[local-name()='text' or local-name()='tspan']")->length > 0) {
            $issues[] = $this->issue('warning', 'contains-text', 'Do not put text in the SVG; the editable text is overlaid by the widget.');
        }

        $drawables = $xpath->query(
            '//*[' . implode(' or ', array_map(fn (string $tag): string => "local-name()='{$tag}'", self::DRAWABLE_TAGS)) . ']'
        );
        $count = $drawables ? $drawables->length : 0;
        $stats['elements'] = $count;

        if (0 === $count) {
            $issues[] = $this->issue('error', 'empty-graphic', 'The SVG contains no drawable shapes.');

            return $this->report($issues, $stats);
        }

        $minSide = $vb ? min($vb[2], $vb[3]) : 0.0;
        $anchors = 0;
        $hardcoded = [];
        $tiny = 0;
        $invisible = 0;

        foreach ($drawables as $el) {
            if (!$el instanceof \DOMElement) {
                continue;
            }
            $tag = strtolower($el->localName ?: $el->nodeName);

            if ('path' === $tag) {
                $d = $el->getAttribute('d');
                $anchors += (int) preg_match_all('/[MLCQSTAZmlcqstaz]/', $d);
            }

            foreach (['fill', 'stroke'] as $attr) {
                if (!$el->hasAttribute($attr)) {
                    continue;
                }
                $value = strtolower(trim($el->getAttribute($attr)));
                if ('' === $value || \in_array($value, self::SAFE_COLORS, true)) {
                    continue;
                }
                if (str_starts_with($value, 'rgba(0,0,0,') || str_starts_with($value, 'rgba(255,255,255,')) {
                    continue;
                }
                if ('url(' !== substr($value, 0, 4)) {
                    $hardcoded[$value] = true;
                }
            }

            if ('none' === strtolower($el->getAttribute('fill'))
                && \in_array(strtolower($el->getAttribute('stroke')), ['', 'none'], true)) {
                ++$invisible;
            }
            if ($el->hasAttribute('stroke-width') && (float) $el->getAttribute('stroke-width') <= 0) {
                $issues[] = $this->issue('warning', 'zero-stroke', 'A shape has stroke-width 0 and may be invisible.');
            }

            if ($minSide > 0) {
                $limit = $minSide / 60;
                if ('rect' === $tag) {
                    $w = (float) $el->getAttribute('width');
                    $h = (float) $el->getAttribute('height');
                    if ($w > 0 && $h > 0 && $w < $limit && $h < $limit) {
                        ++$tiny;
                    }
                } elseif (\in_array($tag, ['circle', 'ellipse'], true)) {
                    $r = (float) ($el->getAttribute('r') ?: min((float) $el->getAttribute('rx'), (float) $el->getAttribute('ry')));
                    if ($r > 0 && $r < $limit) {
                        ++$tiny;
                    }
                }
            }
        }

        $stats['anchors'] = $anchors;
        $stats['hardcodedColors'] = \count($hardcoded);
        $stats['tinyShapes'] = $tiny;

        if ($count > 160) {
            $issues[] = $this->issue('warning', 'too-many-elements', "The graphic has {$count} drawable elements; simplify it (keep the silhouette and key ornaments).");
        }
        if ($anchors > 240) {
            $issues[] = $this->issue('warning', 'too-many-anchors', "The paths use about {$anchors} commands; reduce detail and keep only meaningful geometry.");
        }
        if (\count($hardcoded) > 2) {
            $issues[] = $this->issue('warning', 'hardcoded-colors', 'Use currentColor for the main shape/border; reserve white/black with opacity for highlights and shadows.');
        }
        if ($invisible > 0) {
            $issues[] = $this->issue('warning', 'invisible-shape', 'Some shapes have neither fill nor stroke and will not render.');
        }
        if ($tiny > 2) {
            $issues[] = $this->issue('warning', 'tiny-details', 'Several shapes are smaller than 1/60 of the canvas and will disappear at small sizes.');
        }

        if ($vb) {
            $aspect = $vb[2] / $vb[3];
            if ($aspect < 0.25 || $aspect > 6) {
                $issues[] = $this->issue('warning', 'extreme-aspect', 'The viewBox aspect ratio is extreme; keep it between 1:6 and 6:1 for form graphics.');
            }
        }

        return $this->report($issues, $stats);
    }

    /**
     * @param array<int, array{level: string, code: string, message: string}> $issues
     * @param array<string, int|float> $stats
     *
     * @return array{ok: bool, needsRepair: bool, score: int, issues: array<int, array{level: string, code: string, message: string}>, stats: array<string, int|float>}
     */
    private function report(array $issues, array $stats): array
    {
        $errors = 0;
        $warnings = 0;
        foreach ($issues as $issue) {
            if ('error' === $issue['level']) {
                ++$errors;
            } else {
                ++$warnings;
            }
        }

        $score = max(0, min(100, 100 - $errors * 25 - $warnings * 5));

        return [
            'ok' => 0 === $errors && $score >= 85,
            'needsRepair' => $errors > 0 || $score < 85,
            'score' => $score,
            'issues' => $issues,
            'stats' => $stats,
        ];
    }

    /** @return array{level: string, code: string, message: string} */
    private function issue(string $level, string $code, string $message): array
    {
        return ['level' => $level, 'code' => $code, 'message' => $message];
    }
}
