<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\ViewField;
use App\Form\Common\CountryRegionType;
use App\Service\Form\FormFieldRenderer;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\Form\FormEvent;
use Symfony\Component\Form\FormEvents;
use Symfony\Component\Form\FormInterface;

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

    /**
     * 建立 bindDesignerDefaults 的监听闭包并返回 / capture the POST_SET_DATA listener from bindDesignerDefaults.
     *
     * @param ViewField[] $fields
     */
    private function captureDesignerDefaultsListener(array $fields): \Closure
    {
        $listener = null;
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects(self::once())
            ->method('addEventListener')
            ->with(FormEvents::POST_SET_DATA, self::callback(function ($cb) use (&$listener): bool {
                $listener = $cb;

                return is_callable($cb);
            }));

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        $method = (new \ReflectionClass(FormFieldRenderer::class))->getMethod('bindDesignerDefaults');
        $method->invoke($renderer, $builder, $fields);

        self::assertInstanceOf(\Closure::class, $listener);

        return $listener;
    }

    /** @return array{0: FormInterface, 1: FormInterface} */
    private function mockFormChild(string $name, mixed $currentData, ?string &$capturedData): array
    {
        $child = $this->createMock(FormInterface::class);
        $child->method('getData')->willReturn($currentData);
        $child->expects(self::any())
            ->method('setData')
            ->willReturnCallback(function ($value) use (&$capturedData, $child) {
                $capturedData = $value;

                return $child;
            });

        $root = $this->createMock(FormInterface::class);
        $root->method('has')->with($name)->willReturn(true);
        $root->method('get')->with($name)->willReturn($child);

        return [$root, $child];
    }

    public function testCountryDefaultAppliedWhenEmpty(): void
    {
        $field = (new ViewField())
            ->setFieldName('home_country')
            ->setFieldType('country')
            ->setConfig(['defaultValue' => 'cn']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('home_country', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertSame('CN', $captured);
    }

    public function testCountryDefaultAppliedWhenFieldMissing(): void
    {
        $field = (new ViewField())
            ->setFieldName('home_country')
            ->setFieldType('country')
            ->setConfig(['defaultValue' => 'BR']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('other_field', '', $captured);
        $root = $this->createMock(FormInterface::class);
        $root->method('has')->with('home_country')->willReturn(false);
        $root->expects(self::never())->method('get');
        $listener(new FormEvent($root, null));

        self::assertNull($captured);
    }

    public function testCountryDefaultDoesNotOverrideExistingValue(): void
    {
        $field = (new ViewField())
            ->setFieldName('home_country')
            ->setFieldType('country')
            ->setConfig(['defaultValue' => 'CN']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('home_country', 'US', $captured);
        $listener(new FormEvent($root, null));

        self::assertNull($captured);
    }

    public function testCountryRegionDefaultAppliedAndNormalized(): void
    {
        $field = (new ViewField())
            ->setFieldName('area')
            ->setFieldType('countryRegion')
            ->setConfig(['defaultValue' => '{"country":" cn ","region":"cn-zj","city":"3301"}']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('area', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertSame('{"country":"CN","region":"CN-ZJ","city":"3301"}', $captured);
    }

    public function testCountryRegionInvalidChildLevelsAreCleared(): void
    {
        $field = (new ViewField())
            ->setFieldName('area')
            ->setFieldType('countryRegion')
            ->setConfig(['defaultValue' => '{"country":"CN","region":"CN-ZZ","city":"9999"}']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('area', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertSame('{"country":"CN","region":"","city":""}', $captured);
    }

    public function testCountryRegionDefaultDoesNotOverrideExistingValue(): void
    {
        $field = (new ViewField())
            ->setFieldName('area')
            ->setFieldType('countryRegion')
            ->setConfig(['defaultValue' => '{"country":"CN","region":"CN-ZJ","city":"3301"}']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('area', '{"country":"US","region":"US-CA","city":"Los Angeles"}', $captured);
        $listener(new FormEvent($root, null));

        self::assertNull($captured);
    }

    public function testLanguageDefaultAppliedAndNormalized(): void
    {
        $field = (new ViewField())
            ->setFieldName('lang')
            ->setFieldType('language')
            ->setConfig(['defaultValue' => ' ZH ']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('lang', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertSame('zh', $captured);
    }

    public function testInvalidLanguageDefaultIsIgnored(): void
    {
        $field = (new ViewField())
            ->setFieldName('lang')
            ->setFieldType('language')
            ->setConfig(['defaultValue' => 'not_a_language']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('lang', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertNull($captured);
    }

    public function testLanguageDefaultDoesNotOverrideExistingValue(): void
    {
        $field = (new ViewField())
            ->setFieldName('lang')
            ->setFieldType('language')
            ->setConfig(['defaultValue' => 'zh']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('lang', 'en', $captured);
        $listener(new FormEvent($root, null));

        self::assertNull($captured);
    }

    public function testLanguageControlUsesUnifiedLocalizedNames(): void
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
            ->setFieldName('lang')
            ->setFieldLabel('语言')
            ->setFieldType('language')
            ->setConfig([]);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        $previous = \Locale::getDefault();
        \Locale::setDefault('zh_CN');
        try {
            (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder')
                ->invoke($renderer, $builder, $field, []);
        } finally {
            \Locale::setDefault($previous);
        }

        self::assertSame(\Symfony\Component\Form\Extension\Core\Type\ChoiceType::class, $captured['type']);
        $labels = array_flip($captured['options']['choices']);
        self::assertSame('英语', $labels['en'] ?? null);
        self::assertSame('阿拉巴马文', $labels['akz'] ?? null);
        self::assertCount(\count(\App\Service\System\LanguageNames::names('zh_CN')), $captured['options']['choices']);
    }

    public function testLanguageUseLocaleDefaultNormalized(): void
    {
        $field = (new ViewField())
            ->setFieldName('lang_mode')
            ->setFieldType('language')
            ->setConfig(['useLocale' => true, 'defaultValue' => 'zh_cn']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('lang_mode', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertSame('zh_CN', $captured);
    }

    public function testLegacyLocaleDefaultNormalized(): void
    {
        $field = (new ViewField())
            ->setFieldName('locale_legacy')
            ->setFieldType('locale')
            ->setConfig(['defaultValue' => 'pt_br']);
        $listener = $this->captureDesignerDefaultsListener([$field]);

        $captured = null;
        [$root] = $this->mockFormChild('locale_legacy', '', $captured);
        $listener(new FormEvent($root, null));

        self::assertSame('pt_BR', $captured);
    }

    public function testLanguageUseLocaleRendersLocaleChoices(): void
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
            ->setFieldName('lang_locale')
            ->setFieldLabel('语言')
            ->setFieldType('language')
            ->setConfig(['useLocale' => true]);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        $previous = \Locale::getDefault();
        \Locale::setDefault('zh_CN');
        try {
            (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder')
                ->invoke($renderer, $builder, $field, []);
        } finally {
            \Locale::setDefault($previous);
        }

        self::assertSame(\Symfony\Component\Form\Extension\Core\Type\ChoiceType::class, $captured['type']);
        $labels = array_flip($captured['options']['choices']);
        self::assertSame('中文（中国）', $labels['zh_CN'] ?? null);
        self::assertSame('英语（美国）', $labels['en_US'] ?? null);
        self::assertCount(\count(\Symfony\Component\Intl\Locales::getNames('zh_CN')), $captured['options']['choices']);
    }
}
