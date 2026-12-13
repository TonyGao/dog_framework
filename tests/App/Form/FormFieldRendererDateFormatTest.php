<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\ViewField;
use App\Service\Form\FormFieldRenderer;
use App\Service\System\SystemFormatService;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\FormBuilderInterface;

/**
 * 日期/时间控件套用系统格式 / date & time controls use the system patterns.
 */
class FormFieldRendererDateFormatTest extends TestCase
{
    /** @return array{name: string, type: string, options: array<string, mixed>} */
    private function buildOptions(string $type, bool $withSeconds = false): array
    {
        $captured = [];
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects($this->once())
            ->method('add')
            ->willReturnCallback(function (string $name, string $formType, array $options) use (&$captured) {
                $captured = ['name' => $name, 'type' => $formType, 'options' => $options];

                return $this->createMock(FormBuilderInterface::class);
            });

        $formats = $this->createMock(SystemFormatService::class);
        $formats->method('icuDateFormat')->willReturn('dd/MM/yyyy');
        $formats->method('icuTimeFormat')->willReturn($withSeconds ? 'HH:mm:ss' : 'HH:mm');
        $formats->method('momentDateFormat')->willReturn('DD/MM/YYYY');
        $formats->method('momentDateTimeFormat')->willReturn('DD/MM/YYYY '.($withSeconds ? 'HH:mm:ss' : 'HH:mm'));
        $formats->method('momentTimeFormat')->willReturn($withSeconds ? 'HH:mm:ss' : 'HH:mm');
        $formats->method('timeFormat')->willReturn($withSeconds ? 'H:i:s' : 'H:i');
        $formats->method('withSeconds')->willReturn($withSeconds);
        $formats->method('firstDayOfWeek')->willReturn(1);

        $field = (new ViewField())
            ->setFieldName('when')
            ->setFieldLabel('日期')
            ->setFieldType($type)
            ->setConfig([]);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        (new \ReflectionProperty(FormFieldRenderer::class, 'formats'))->setValue($renderer, $formats);
        $method = (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder');
        $method->invoke($renderer, $builder, $field, []);

        return $captured;
    }

    public function testDateUsesConfiguredDisplayPattern(): void
    {
        $built = $this->buildOptions('date');

        self::assertSame('single_text', $built['options']['widget']);
        self::assertFalse($built['options']['html5']);
        self::assertSame('dd/MM/yyyy', $built['options']['format']);
        self::assertSame('DD/MM/YYYY', $built['options']['attr']['data-format']);
        self::assertSame('1', $built['options']['attr']['data-first-day']);
    }

    public function testDateTimeIncludesTimePattern(): void
    {
        $built = $this->buildOptions('datetime', true);

        self::assertSame('dd/MM/yyyy HH:mm:ss', $built['options']['format']);
        self::assertSame('DD/MM/YYYY HH:mm:ss', $built['options']['attr']['data-format']);
        self::assertTrue($built['options']['with_seconds']);
    }

    public function testTimeKeepsSubmissionPatternAndPickerFormat(): void
    {
        $built = $this->buildOptions('time', true);

        self::assertSame('single_text', $built['options']['widget']);
        self::assertFalse($built['options']['html5']);
        self::assertArrayNotHasKey('format', $built['options']);
        self::assertSame('HH:mm:ss', $built['options']['attr']['data-format']);
        self::assertTrue($built['options']['with_seconds']);
    }
}
