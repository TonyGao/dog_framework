<?php

namespace App\Tests\App\System;

use App\Service\System\LanguageNames;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Intl\Languages;

/**
 * 语言名称本地化补齐 / language display-name gap filling.
 */
class LanguageNamesTest extends TestCase
{
    public function testSimplifiedChineseHasNoEnglishFallbackNames(): void
    {
        $names = LanguageNames::names('zh_CN');
        $raw = Languages::getNames('zh_CN');

        self::assertCount(\count($raw), $names);
        foreach ($names as $code => $label) {
            self::assertDoesNotMatchRegularExpression('/^[\x20-\x7E]+$/', $label, "Language {$code} still falls back to English: {$label}");
        }
        self::assertSame('英语', $names['en']);
        self::assertSame('阿拉巴马文', $names['akz']);
        self::assertSame('赫蒙语（Njua）', $names['hnj']);
    }

    public function testOtherLocalesKeepCldrNames(): void
    {
        $en = LanguageNames::names('en');
        self::assertSame('English', $en['en']);
        self::assertSame('Alabama', $en['akz']);

        $pt = LanguageNames::names('pt_BR');
        self::assertSame(Languages::getNames('pt_BR'), $pt);
    }

    public function testSimplifiedChineseDetection(): void
    {
        self::assertTrue(LanguageNames::isSimplifiedChinese('zh_CN'));
        self::assertTrue(LanguageNames::isSimplifiedChinese('zh-Hans'));
        self::assertTrue(LanguageNames::isSimplifiedChinese('zh'));
        self::assertFalse(LanguageNames::isSimplifiedChinese('zh_TW'));
        self::assertFalse(LanguageNames::isSimplifiedChinese('zh_Hant'));
        self::assertFalse(LanguageNames::isSimplifiedChinese('en'));
    }
}
