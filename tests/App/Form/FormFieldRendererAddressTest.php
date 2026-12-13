<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\ViewField;
use App\Form\Common\RegionAddressType;
use App\Service\Form\FormFieldRenderer;
use App\Service\Organization\Option\OptionResolver;
use App\Service\System\SystemBasicConfigService;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\FormBuilderInterface;

/**
 * 地址控件的详细地址占位文本 / placeholder of the address detail input.
 */
class FormFieldRendererAddressTest extends TestCase
{
    /** @return array<string, mixed> */
    private function buildOptions(array $config): array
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
            ->setFieldName('addr')
            ->setFieldLabel('地址')
            ->setFieldType('address')
            ->setConfig($config);

        $configMock = $this->createMock(SystemBasicConfigService::class);
        $configMock->method('getConfig')->willReturn(['address_detail_placeholder' => '请输入详细地址']);

        $optionResolver = $this->createMock(OptionResolver::class);
        $optionResolver->method('resolve')->willReturn([]);

        $renderer = (new \ReflectionClass(FormFieldRenderer::class))->newInstanceWithoutConstructor();
        (new \ReflectionProperty(FormFieldRenderer::class, 'basicConfig'))->setValue($renderer, $configMock);
        (new \ReflectionProperty(FormFieldRenderer::class, 'optionResolver'))->setValue($renderer, $optionResolver);
        $method = (new \ReflectionClass(FormFieldRenderer::class))->getMethod('addFieldToBuilder');
        $method->invoke($renderer, $builder, $field, []);

        return $captured;
    }

    public function testUsesSystemPlaceholderWhenFieldHasNone(): void
    {
        $built = $this->buildOptions([]);

        self::assertSame(RegionAddressType::class, $built['type']);
        self::assertSame('请输入详细地址', $built['options']['detail_placeholder']);
        self::assertTrue($built['options']['postal']);
    }

    public function testFieldPlaceholderWins(): void
    {
        $built = $this->buildOptions(['placeholder' => '街道 / 门牌号']);

        self::assertSame('街道 / 门牌号', $built['options']['detail_placeholder']);
    }
}
