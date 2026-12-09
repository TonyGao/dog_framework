<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\ViewField;
use App\Service\Form\FormFieldRenderer;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\Extension\Core\Type\ChoiceType;
use Symfony\Component\Form\FormBuilderInterface;

/**
 * 单选/复选控件的选项与展开渲染 / radio & checkbox choices and expanded rendering.
 */
class FormFieldRendererChoiceTest extends TestCase
{
    private function buildOptions(string $type, array $config): array
    {
        $captured = [];
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects($this->once())
            ->method('add')
            ->willReturnCallback(function (string $name, string $formType, array $options) use (&$captured) {
                $captured = ['name' => $name, 'type' => $formType, 'options' => $options];

                return $this->createMock(FormBuilderInterface::class);
            });

        $field = (new ViewField())
            ->setFieldName('pick')
            ->setFieldLabel('单选')
            ->setFieldType($type)
            ->setConfig($config);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        $method = (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder');
        $method->invoke($renderer, $builder, $field, []);

        return $captured;
    }

    public function testRadioUsesExpandedChoiceWithConfiguredOptions(): void
    {
        $built = $this->buildOptions('radio', [
            'choices' => [
                ['value' => 'a', 'label' => '选项A'],
                ['value' => 'b', 'label' => '选项B'],
            ],
        ]);

        $this->assertSame(ChoiceType::class, $built['type']);
        $this->assertTrue($built['options']['expanded']);
        $this->assertArrayNotHasKey('multiple', $built['options']);
        $this->assertSame(['选项A' => 'a', '选项B' => 'b'], $built['options']['choices']);
    }

    public function testCheckboxIsExpandedAndMultiple(): void
    {
        $built = $this->buildOptions('checkbox', [
            'choices' => [
                ['value' => 'a', 'label' => '选项A'],
            ],
        ]);

        $this->assertTrue($built['options']['expanded']);
        $this->assertTrue($built['options']['multiple']);
    }
}
