<?php

namespace App\Tests\App\Utils;

use App\Service\Utils\SvgAudit;
use PHPUnit\Framework\TestCase;

/**
 * 文字图形 SVG 结构审计 / structural audit for text-graphic SVGs.
 */
class SvgAuditTest extends TestCase
{
    public function testGoodBadgePasses(): void
    {
        $svg = '<svg viewBox="0 0 220 64" xmlns="http://www.w3.org/2000/svg">'
            .'<rect x="2" y="2" width="216" height="60" rx="30" fill="currentColor"/>'
            .'<rect x="8" y="8" width="204" height="48" rx="24" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.8"/>'
            .'</svg>';

        $report = (new SvgAudit())->audit($svg);

        self::assertTrue($report['ok']);
        self::assertFalse($report['needsRepair']);
        self::assertSame(100, $report['score']);
    }

    public function testMissingViewBoxIsAnError(): void
    {
        $report = (new SvgAudit())->audit('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10" fill="currentColor"/></svg>');

        self::assertFalse($report['ok']);
        self::assertTrue($report['needsRepair']);
        self::assertContains('missing-viewbox', array_column($report['issues'], 'code'));
    }

    public function testTextAndHardcodedColorsAreWarnings(): void
    {
        $svg = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">'
            .'<text x="10" y="10">X</text>'
            .'<rect x="0" y="0" width="100" height="100" fill="#ff0000"/>'
            .'<rect x="0" y="0" width="100" height="100" fill="#00ff00"/>'
            .'<rect x="0" y="0" width="100" height="100" fill="#0000ff"/>'
            .'</svg>';

        $report = (new SvgAudit())->audit($svg);
        $codes = array_column($report['issues'], 'code');

        self::assertContains('contains-text', $codes);
        self::assertContains('hardcoded-colors', $codes);
        self::assertSame(90, $report['score']);
    }

    public function testEmptyGraphicIsAnError(): void
    {
        $report = (new SvgAudit())->audit('<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"></svg>');

        self::assertFalse($report['ok']);
        self::assertContains('empty-graphic', array_column($report['issues'], 'code'));
    }

    public function testForbiddenElementsAreErrors(): void
    {
        $svg = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">'
            .'<script>alert(1)</script><foreignObject></foreignObject>'
            .'<rect width="100" height="100" fill="currentColor"/>'
            .'</svg>';

        $report = (new SvgAudit())->audit($svg);

        self::assertFalse($report['ok']);
        self::assertContains('forbidden-element', array_column($report['issues'], 'code'));
    }
}
