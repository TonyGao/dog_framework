<?php

namespace App\Tests\App\Utils;

use App\Service\Utils\SvgSanitizer;
use PHPUnit\Framework\TestCase;

/**
 * 内联 SVG 安全过滤 / inline SVG sanitization.
 */
class SvgSanitizerTest extends TestCase
{
    public function testKeepsDrawingElementsAndCurrentColor(): void
    {
        $svg = '<svg viewBox="0 0 10 10" xmlns="http://www.w3.org/2000/svg">'
            .'<rect width="10" height="10" fill="currentColor"/>'
            .'<circle cx="5" cy="5" r="4" stroke="currentColor" fill="none"/>'
            .'</svg>';

        $clean = (new SvgSanitizer())->sanitize($svg);

        self::assertNotNull($clean);
        self::assertStringContainsString('<rect', $clean);
        self::assertStringContainsString('fill="currentColor"', $clean);
        self::assertStringContainsString('<circle', $clean);
    }

    public function testStripsScriptsEventsAndExternalReferences(): void
    {
        $svg = '<svg viewBox="0 0 10 10" onload="alert(1)" xmlns="http://www.w3.org/2000/svg">'
            .'<script>alert(1)</script>'
            .'<rect width="10" height="10" fill="currentColor" onclick="x()"/>'
            .'<a href="https://evil.example"><circle cx="5" cy="5" r="4"/></a>'
            .'<image href="https://evil.example/a.png"/>'
            .'</svg>';

        $clean = (new SvgSanitizer())->sanitize($svg);

        self::assertNotNull($clean);
        self::assertStringNotContainsString('script', $clean);
        self::assertStringNotContainsString('onload', $clean);
        self::assertStringNotContainsString('onclick', $clean);
        self::assertStringNotContainsString('evil.example', $clean);
        self::assertStringNotContainsString('<a', $clean);
        self::assertStringNotContainsString('<image', $clean);
    }

    public function testRejectsInvalidInput(): void
    {
        $sanitizer = new SvgSanitizer();

        self::assertNull($sanitizer->sanitize(''));
        self::assertNull($sanitizer->sanitize('not svg'));
        self::assertNull($sanitizer->sanitize('<div>no svg</div>'));
        self::assertNull($sanitizer->sanitize('<svg><rect></svg>'));
    }
}
