<?php

namespace App\Tests\App\System;

use App\Service\System\CountryProfileDefaults;
use PHPUnit\Framework\TestCase;

class CountryProfileDefaultsTest extends TestCase
{
    public function testMajorCountryDefaults(): void
    {
        $us = CountryProfileDefaults::for('US', []);
        self::assertSame('en_US', $us['locale']);
        self::assertSame('USD', $us['currency']);
        self::assertSame('+1', $us['phone_code']);

        $cn = CountryProfileDefaults::for('CN', []);
        self::assertSame('zh_CN', $cn['locale']);
        self::assertSame('CNY', $cn['currency']);
    }

    public function testUnknownCountryFallsBack(): void
    {
        $profile = CountryProfileDefaults::for('ZZ', ['default_locale' => 'en_US', 'default_currency' => 'USD', 'default_timezone' => 'UTC']);
        self::assertSame('en_US', $profile['locale']);
        self::assertSame('USD', $profile['currency']);
        self::assertSame('UTC', $profile['timezone']);
    }
}
