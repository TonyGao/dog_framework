<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\ViewField;
use App\Service\Form\FormFieldRenderer;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\Extension\Core\Type\TelType;
use Symfony\Component\Form\FormBuilderInterface;
use Symfony\Component\Validator\Constraints\Regex;

/**
 * 电话控件校验规则解析 / phone rule resolution for the tel control.
 */
class FormFieldRendererTelRuleTest extends TestCase
{
    private function resolve(array $config): array
    {
        $ref = new \ReflectionClass(FormFieldRenderer::class);
        $renderer = $ref->newInstanceWithoutConstructor();
        $basicConfig = $this->createMock(\App\Service\System\SystemBasicConfigService::class);
        $basicConfig->method('getConfig')->willReturn(['default_phone_rule' => 'mobile']);
        (new \ReflectionProperty(FormFieldRenderer::class, 'basicConfig'))->setValue($renderer, $basicConfig);
        $method = $ref->getMethod('resolveTelRule');

        return $method->invoke($renderer, $config);
    }

    /** 用 mock 表单构建器截获 addFieldToBuilder 生成的选项 / capture the options passed to the builder. */
    private function buildTelOptions(array $config): array
    {
        $captured = [];
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects($this->once())
            ->method('add')
            ->willReturnCallback(function (string $name, string $type, array $options) use (&$captured) {
                $captured = ['name' => $name, 'type' => $type, 'options' => $options];

                return $this->createMock(FormBuilderInterface::class);
            });

        $field = (new ViewField())
            ->setFieldName('phone')
            ->setFieldLabel('电话')
            ->setFieldType('tel')
            ->setConfig($config);

        $ref = new \ReflectionClass(FormFieldRenderer::class);
        $renderer = $ref->newInstanceWithoutConstructor();
        $basicConfig = $this->createMock(\App\Service\System\SystemBasicConfigService::class);
        $basicConfig->method('getConfig')->willReturn(['default_phone_rule' => 'mobile']);
        (new \ReflectionProperty(FormFieldRenderer::class, 'basicConfig'))->setValue($renderer, $basicConfig);
        $method = $ref->getMethod('addFieldToBuilder');
        $method->invoke($renderer, $builder, $field, []);

        return $captured;
    }

    public function testDefaultsToChinaMobile(): void
    {
        $rule = $this->resolve([]);

        $this->assertSame('1[3-9]\d{9}', $rule['pattern']);
        $this->assertSame('phone.mobile.invalid', $rule['message']);
    }

    public function testLandlineAndBothRules(): void
    {
        $this->assertSame(
            'phone.landline.invalid',
            $this->resolve(['phoneRule' => 'landline'])['message']
        );
        $this->assertSame(
            'phone.both.invalid',
            $this->resolve(['phoneRule' => 'both'])['message']
        );
    }

    public function testInternationalRule(): void
    {
        $rule = $this->resolve(['phoneRule' => 'international']);

        $this->assertSame('\\+?[1-9]\\d{6,14}', $rule['pattern']);
        $this->assertSame('phone.international.invalid', $rule['message']);
        $this->assertSame(1, preg_match('~^(?:'. $rule['pattern'] .')?$~', '+4915112345678'));
        $this->assertSame(1, preg_match('~^(?:'. $rule['pattern'] .')?$~', '13800138000'));
        $this->assertSame(0, preg_match('~^(?:'. $rule['pattern'] .')?$~', 'abc'));
    }

    public function testNoneDisablesValidation(): void
    {
        $this->assertNull($this->resolve(['phoneRule' => 'none'])['pattern']);
    }

    public function testUnknownRuleFallsBackToMobile(): void
    {
        $rule = $this->resolve(['phoneRule' => 'whatever']);

        $this->assertSame('phone.mobile.invalid', $rule['message']);
        $this->assertSame('1[3-9]\d{9}', $rule['pattern']);
    }

    public function testCustomPatternDropsAnchors(): void
    {
        $rule = $this->resolve(['phoneRule' => 'custom', 'phoneRegex' => '^400-?\d{3}-?\d{4}$']);

        $this->assertSame('400-?\d{3}-?\d{4}', $rule['pattern']);
        $this->assertSame('phone.custom.invalid', $rule['message']);
    }

    public function testInvalidOrEmptyCustomPatternDisablesValidation(): void
    {
        $this->assertNull($this->resolve(['phoneRule' => 'custom', 'phoneRegex' => ''])['pattern']);
        $this->assertNull($this->resolve(['phoneRule' => 'custom', 'phoneRegex' => '('])['pattern']);
    }

    public function testUsesSystemDefaultPhoneRuleWhenFieldHasNone(): void
    {
        $ref = new \ReflectionClass(FormFieldRenderer::class);
        $renderer = $ref->newInstanceWithoutConstructor();
        $basicConfig = $this->createMock(\App\Service\System\SystemBasicConfigService::class);
        $basicConfig->method('getConfig')->willReturn(['default_phone_rule' => 'both']);
        (new \ReflectionProperty(FormFieldRenderer::class, 'basicConfig'))->setValue($renderer, $basicConfig);
        $method = $ref->getMethod('resolveTelRule');
        $rule = $method->invoke($renderer, []);

        self::assertSame('phone.both.invalid', $rule['message']);
    }

    public function testGeneratedConstraintAcceptsEmptyButRejectsBadValue(): void
    {
        $pattern = '~^(?:'.$this->resolve([])['pattern'].')?$~';

        $this->assertSame(1, preg_match($pattern, ''));
        $this->assertSame(1, preg_match($pattern, '13800138000'));
        $this->assertSame(0, preg_match($pattern, '1380013800'));
        $this->assertSame(0, preg_match($pattern, '021-88886666'));
    }

    public function testBuilderGetsRegexConstraintAndPatternAttribute(): void
    {
        $built = $this->buildTelOptions([]);
        $options = $built['options'];

        $this->assertSame('phone', $built['name']);
        $this->assertSame(TelType::class, $built['type']);
        $this->assertSame('1[3-9]\d{9}', $options['attr']['pattern']);
        $this->assertInstanceOf(Regex::class, $options['constraints'][0]);
        $this->assertSame('~^(?:1[3-9]\d{9})?$~', $options['constraints'][0]->pattern);
        $this->assertSame('phone.mobile.invalid', $options['constraints'][0]->message);
    }

    public function testBuilderSkipsValidationWhenRuleIsNone(): void
    {
        $options = $this->buildTelOptions(['phoneRule' => 'none'])['options'];

        $this->assertArrayNotHasKey('constraints', $options);
        $this->assertArrayNotHasKey('pattern', $options['attr']);
    }
}

