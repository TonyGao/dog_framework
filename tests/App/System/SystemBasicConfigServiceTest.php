<?php

namespace App\Tests\App\System;

use App\Entity\System\SystemBasicConfig;
use App\Service\System\SystemBasicConfigService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

/**
 * 系统基础配置读写 / system basic config storage.
 */
class SystemBasicConfigServiceTest extends TestCase
{
    public function testGetConfigMergesDefaults(): void
    {
        $row = (new SystemBasicConfig())->setConfig(['system_name' => 'Acme']);
        $repo = $this->createMock(EntityRepository::class);
        $repo->method('findOneBy')->willReturn($row);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);

        $config = (new SystemBasicConfigService($em))->getConfig();

        self::assertSame('Acme', $config['system_name']);
        self::assertSame('zh_CN', $config['default_locale']);
        self::assertSame(20, $config['default_page_size']);
    }

    public function testSupportedCountriesRoundTrip(): void
    {
        $row = null;
        $repo = $this->createMock(EntityRepository::class);
        $repo->method('findOneBy')->willReturnCallback(function () use (&$row) { return $row; });
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);
        $em->method('persist')->willReturnCallback(function ($entity) use (&$row) { $row = $entity; });
        $em->method('flush');

        $service = new SystemBasicConfigService($em);
        self::assertSame([], $service->supportedCountryCodes());
        $service->saveSupportedCountries(['cn', 'US', 'CN'], 'tester');
        self::assertSame(['CN', 'US'], $service->supportedCountryCodes());
    }

    public function testCountryProfilesAreDefaultedAndRemovable(): void
    {
        $row = (new SystemBasicConfig())->setConfig([
            'supported_countries' => ['CN', 'US'],
        ]);
        $repo = $this->createMock(EntityRepository::class);
        $repo->method('findOneBy')->willReturn($row);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);
        $em->method('flush');

        $service = new SystemBasicConfigService($em);
        $profiles = $service->countryProfiles();
        self::assertSame('zh_CN', $profiles['CN']['locale']);
        self::assertSame('en_US', $profiles['US']['locale']);

        $service->removeSupportedCountry('US', 'tester');
        self::assertSame(['CN'], $service->supportedCountryCodes());
        self::assertArrayNotHasKey('US', $service->countryProfiles());
    }

    public function testImportKeepsKnownKeysAndNormalizesCountries(): void
    {
        $row = null;
        $repo = $this->createMock(EntityRepository::class);
        $repo->method('findOneBy')->willReturnCallback(function () use (&$row) { return $row; });
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);
        $em->method('persist')->willReturnCallback(function ($entity) use (&$row) { $row = $entity; });
        $em->method('flush');

        $service = new SystemBasicConfigService($em);
        $config = $service->importConfig([
            'system_name' => 'Imported',
            'unknown_key' => 'ignored',
            'supported_countries' => ['cn', 'US'],
            'country_profiles' => ['US' => ['locale' => 'en_US', 'nested' => ['bad']]],
        ], 'tester');

        self::assertSame('Imported', $config['system_name']);
        self::assertArrayNotHasKey('unknown_key', $config);
        self::assertSame(['CN', 'US'], $config['supported_countries']);
        self::assertSame('en_US', $config['country_profiles']['US']['locale']);
        self::assertArrayNotHasKey('nested', $config['country_profiles']['US']);
    }

    public function testResetClearsCachedConfig(): void
    {
        $repo = $this->createMock(EntityRepository::class);
        $repo->expects(self::exactly(2))->method('findOneBy')->willReturn(null);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);

        $service = new SystemBasicConfigService($em);
        $service->getConfig();
        $service->getConfig();
        $service->reset();
        $service->getConfig();
    }

    public function testExportContainsCountryProfiles(): void
    {
        $row = (new SystemBasicConfig())->setConfig(['supported_countries' => ['CN']]);
        $repo = $this->createMock(EntityRepository::class);
        $repo->method('findOneBy')->willReturn($row);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);

        $exported = (new SystemBasicConfigService($em))->exportConfig();

        self::assertSame('zh_CN', $exported['country_profiles']['CN']['locale']);
        self::assertSame(['CN'], $exported['supported_countries']);
    }

    public function testSaveCreatesRowAndMerges(): void
    {
        $repo = $this->createMock(EntityRepository::class);
        $repo->method('findOneBy')->willReturn(null);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($repo);
        $em->expects(self::once())->method('persist')->with(self::isInstanceOf(SystemBasicConfig::class));
        $em->expects(self::once())->method('flush');

        $service = new SystemBasicConfigService($em);
        $config = $service->save(['system_name' => 'Acme', 'maintenance_mode' => true], 'tester');

        self::assertSame('Acme', $config['system_name']);
        self::assertTrue($config['maintenance_mode']);
        self::assertSame('CN', $config['default_country']);
    }
}
