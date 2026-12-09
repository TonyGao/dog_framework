<?php

namespace App\Tests\App\Form;

use App\Service\Form\PhoneCandidateSanitizer;
use App\Service\Form\PhoneRuleSanitizer;
use PHPUnit\Framework\TestCase;

/**
 * 电话候选规则清洗 / phone candidate sanitizer.
 */
class PhoneCandidateSanitizerTest extends TestCase
{
    private PhoneCandidateSanitizer $sanitizer;

    protected function setUp(): void
    {
        $this->sanitizer = new PhoneCandidateSanitizer(new PhoneRuleSanitizer());
    }

    public function testNormalizesAndDeduplicates(): void
    {
        $json = json_encode([
            ['regex' => '/^\\+49\\d{10}$/', 'explanation' => '德国', 'prompt' => '德国手机'],
            ['regex' => '\\+49\\d{10}', 'explanation' => '重复', 'prompt' => 'dup'],
            ['regex' => '(', 'explanation' => '非法'],
            ['regex' => '(?R)', 'explanation' => '危险'],
            ['regex' => '0\\d{10}', 'prompt' => '国内座机'],
        ]);

        $result = $this->sanitizer->normalize($json);

        $this->assertCount(2, $result);
        $this->assertSame('\\+49\\d{10}', $result[0]['regex']);
        $this->assertSame('德国', $result[0]['explanation']);
        $this->assertSame('0\\d{10}', $result[1]['regex']);
    }

    public function testCapsAtFive(): void
    {
        $items = [];
        for ($i = 0; $i < 8; ++$i) {
            $items[] = ['regex' => '1[3-9]\\d{'.(8 + $i).'}'];
        }

        $this->assertCount(5, $this->sanitizer->fromArray($items));
    }

    public function testInvalidJsonYieldsEmptyList(): void
    {
        $this->assertSame([], $this->sanitizer->normalize('not-json'));
        $this->assertSame([], $this->sanitizer->normalize(null));
    }
}
