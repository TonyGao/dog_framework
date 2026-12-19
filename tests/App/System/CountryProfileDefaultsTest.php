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

        $br = CountryProfileDefaults::for('BR', []);
        self::assertSame('pt_BR', $br['locale']);
        self::assertSame('BRL', $br['currency']);
        self::assertSame('America/Sao_Paulo', $br['timezone']);
        self::assertSame('+55', $br['phone_code']);
        self::assertSame('^\\d{5}-?\\d{3}$', $br['postal_pattern']);
    }

    public function testIntlDerivedDefaultsForOtherCountries(): void
    {
        $th = CountryProfileDefaults::for('TH', [
            'default_locale' => 'en_US',
            'default_currency' => 'USD',
            'default_timezone' => 'America/New_York',
        ]);
        self::assertSame('THB', $th['currency']);
        self::assertSame('Asia/Bangkok', $th['timezone']);
    }

    public function testUnknownCountryFallsBack(): void
    {
        $profile = CountryProfileDefaults::for('ZZ', ['default_locale' => 'en_US', 'default_currency' => 'USD', 'default_timezone' => 'UTC']);
        self::assertSame('en_US', $profile['locale']);
        self::assertSame('USD', $profile['currency']);
        self::assertSame('UTC', $profile['timezone']);
    }
}
