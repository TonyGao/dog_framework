<?php

namespace App\Tests\App\Organization;

use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Service\Organization\Option\ViewOptionBindingService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

/**
 * 未保存控件绑定选项集时补占位字段记录 /
 * placeholder ViewField for a canvas control bound before the design is saved.
 */
class ViewOptionBindingEnsureFieldTest extends TestCase
{
    public function testCreatesPlaceholderFieldFromPayload(): void
    {
        $view = $this->createMock(View::class);

        $viewRepo = $this->createMock(EntityRepository::class);
        $viewRepo->method('find')->willReturn($view);

        $fieldRepo = $this->createMock(EntityRepository::class);
        $fieldRepo->method('findOneBy')->willReturn(null);
        $fieldRepo->method('findBy')->willReturn([]);

        $persisted = null;
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(function (string $class) use ($viewRepo, $fieldRepo) {
            return View::class === $class ? $viewRepo : $fieldRepo;
        });
        $em->expects(self::once())->method('persist')->willReturnCallback(function ($field) use (&$persisted) {
            $persisted = $field;
        });

        $service = (new \ReflectionClass(ViewOptionBindingService::class))->newInstanceWithoutConstructor();
        $prop = new \ReflectionProperty(ViewOptionBindingService::class, 'em');
        $prop->setValue($service, $em);

        $method = new \ReflectionMethod(ViewOptionBindingService::class, 'ensureFieldByName');
        $field = $method->invoke($service, 'view-1', 'f_transfer_1', [
            'fieldLabel' => '穿梭框',
            'fieldType' => 'transfer',
        ]);

        self::assertInstanceOf(ViewField::class, $field);
        self::assertSame($field, $persisted);
        self::assertSame('f_transfer_1', $field->getFieldName());
        self::assertSame('穿梭框', $field->getFieldLabel());
        self::assertSame('transfer', $field->getFieldType());
        self::assertSame($view, $field->getView());
    }
}
