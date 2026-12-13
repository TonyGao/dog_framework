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
