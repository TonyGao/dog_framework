<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\ViewField;
use App\Form\Common\CountryRegionType;
use App\Service\Form\FormFieldRenderer;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\FormBuilderInterface;

/**
 * 国家 → 地区级联控件的表单类型 / country → region form type.
 */
class FormFieldRendererCountryRegionTest extends TestCase
{
    public function testBuildsCountryRegionType(): void
    {
        $captured = [];
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects(self::once())
            ->method('add')
            ->willReturnCallback(function (string $name, string $type, array $options) use (&$captured) {
                $captured = ['name' => $name, 'type' => $type, 'options' => $options];

                return $this->createMock(FormBuilderInterface::class);
            });

        $field = (new ViewField())
            ->setFieldName('area')
            ->setFieldLabel('国家/地区')
            ->setFieldType('countryRegion')
            ->setConfig([]);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        $configMock = $this->createMock(\App\Service\System\SystemBasicConfigService::class);
        $configMock->method('getConfig')->willReturn(['default_country' => 'CN', 'supported_countries' => []]);
        $configMock->method('supportedCountryCodes')->willReturn([]);
        $configMock->method('countryProfiles')->willReturn([]);
        $basicConfig = new \ReflectionProperty(FormFieldRenderer::class, 'basicConfig');
        $basicConfig->setValue($renderer, $configMock);
        $method = (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder');
        $method->invoke($renderer, $builder, $field, []);

        self::assertSame(CountryRegionType::class, $captured['type']);
        self::assertFalse($captured['options']['mapped']);
        self::assertNotEmpty($captured['options']['countries']);
        self::assertSame('CN', $captured['options']['attr']['data-default-country']);
    }

    public function testConfiguredCountriesDoNotRestrictAvailableCountries(): void
    {
        $captured = [];
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects(self::once())
            ->method('add')
            ->willReturnCallback(function (string $name, string $type, array $options) use (&$captured) {
                $captured = ['name' => $name, 'type' => $type, 'options' => $options];

                return $this->createMock(FormBuilderInterface::class);
            });

        $field = (new ViewField())
            ->setFieldName('area')
            ->setFieldLabel('国家/地区')
            ->setFieldType('countryRegion')
            ->setConfig([]);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        $configMock = $this->createMock(\App\Service\System\SystemBasicConfigService::class);
        $configMock->method('getConfig')->willReturn(['default_country' => 'BR', 'supported_countries' => ['BR']]);
        $configMock->method('supportedCountryCodes')->willReturn(['BR']);
        $configMock->method('countryProfiles')->willReturn([]);
        (new \ReflectionProperty(FormFieldRenderer::class, 'basicConfig'))->setValue($renderer, $configMock);
        $method = (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder');
        $method->invoke($renderer, $builder, $field, []);

        $codes = array_column($captured['options']['countries'], 'value');
        self::assertContains('BR', $codes);
        self::assertContains('CN', $codes);
        self::assertContains('US', $codes);
        self::assertGreaterThan(100, count($codes));
    }
}
