<?php

namespace App\Tests\App\Form;

use App\Service\Form\PhoneRuleSanitizer;
use PHPUnit\Framework\TestCase;

/**
 * 电话正则清洗 / phone regex sanitizer.
 */
class PhoneRuleSanitizerTest extends TestCase
{
    private PhoneRuleSanitizer $sanitizer;

    protected function setUp(): void
    {
        $this->sanitizer = new PhoneRuleSanitizer();
    }

    public function testStripsDelimitersAndAnchors(): void
    {
        $this->assertSame('1[3-9]\\d{9}', $this->sanitizer->normalize('/^1[3-9]\\d{9}$/u'));
        $this->assertSame('\\+49\\d{10}', $this->sanitizer->normalize('~^\\+49\\d{10}$~'));
    }

    public function testRejectsInvalidAndDangerousPatterns(): void
    {
        $this->assertNull($this->sanitizer->normalize(''));
        $this->assertNull($this->sanitizer->normalize('('));
        $this->assertNull($this->sanitizer->normalize('(?R)'));
        $this->assertNull($this->sanitizer->normalize(str_repeat('a', 260)));
    }

    public function testMatchesUsesAnchoredWholeValue(): void
    {
        $this->assertTrue($this->sanitizer->matches('\\+49\\d{10}', '+491511234567'));
        $this->assertFalse($this->sanitizer->matches('\\+49\\d{10}', '+491511234567x'));
        $this->assertTrue($this->sanitizer->matches('1[3-9]\\d{9}', '13800138000'));
    }
}
