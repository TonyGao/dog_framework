<?php

namespace App\Tests\App\Entity;

use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use App\Service\Entity\FormModelPublisher;
use App\Service\Entity\MigrationService;
use App\Service\Entity\EntityService;
use App\Service\Entity\ModelChangePolicy;
use App\Service\Entity\ModelFileGenerator;
use App\Service\Entity\ModelSchemaBuilder;
use App\Service\Entity\ModelSchemaDiff;
use App\Service\Form\FieldRenameService;
use App\Service\Form\ViewFieldSnapshotService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

/**
 * 子表字段演进 / child table field evolution.
 *
 * 直接调用私有 planChild，覆盖新增、安全变更、下线保留与阻断场景。
 */
class FormModelPublisherChildPlanTest extends TestCase
{
    /**
     * @param EntityProperty[] $existing
     */
    private function plan(array $existing, array $entryFields, bool $existingEntity = true): array
    {
        $entity = $this->createMock(Entity::class);

        $entityRepo = $this->createMock(EntityRepository::class);
        $entityRepo->method('findOneBy')->willReturn($existingEntity ? $entity : null);

        $propertyRepo = $this->createMock(EntityRepository::class);
        $propertyRepo->method('findBy')->willReturn($existing);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(
            static fn (string $class) => $class === Entity::class ? $entityRepo : $propertyRepo
        );

        $publisher = new FormModelPublisher(
            $em,
            $this->createMock(EntityService::class),
            $this->createMock(MigrationService::class),
            new ModelFileGenerator(),
            new ModelSchemaBuilder(),
            new ModelSchemaDiff(),
            new ModelChangePolicy(),
            $this->createMock(ViewFieldSnapshotService::class),
            new FieldRenameService(
                $em,
                $this->createMock(ViewFieldSnapshotService::class),
                $this->createMock(\App\Service\Platform\View\ViewPathResolver::class)
            ),
            $this->createMock(\App\Service\Form\CollectionDataMigrator::class),
            sys_get_temp_dir()
        );

        $method = new \ReflectionMethod($publisher, 'planChild');

        return $method->invoke($publisher, [
            'class' => 'DemoForm',
            'fqn' => 'App\\Entity\\Generated\\Demo\\DemoForm',
            'table' => 'app_form_demo',
            'path' => 'src/Entity/Generated/Demo/DemoForm.php',
        ], 'f_items_1', ['label' => '明细', 'entryFields' => $entryFields]);
    }

    private function property(string $name, string $type, ?int $length = null, int $precision = 0, int $scale = 0): EntityProperty
    {
        $property = $this->createMock(EntityProperty::class);
        $property->method('getPropertyName')->willReturn($name);
        $property->method('getType')->willReturn($type);
        $property->method('getLength')->willReturn($length);
        $property->method('getDecimalPrecision')->willReturn($precision);
        $property->method('getDecimalScale')->willReturn($scale);

        return $property;
    }

    public function testNewChildIsAdditive(): void
    {
        $plan = $this->plan([], [
            ['name' => 'item_name', 'label' => '名称', 'type' => 'string'],
        ], false);

        $this->assertTrue($plan['ok']);
        $this->assertSame(['item_name'], $plan['adds']);
        $this->assertSame([], $plan['retires']);
    }

    public function testDroppedChildFieldIsRetiredNotBlocked(): void
    {
        $plan = $this->plan(
            [$this->property('item_name', 'string', 32), $this->property('note', 'string', 255)],
            [['name' => 'item_name', 'label' => '名称', 'type' => 'string']]
        );

        $this->assertTrue($plan['ok']);
        $this->assertSame(['note'], $plan['retires']);
        $this->assertSame([], $plan['changes']);
    }

    public function testSafeChildTypeChangeEvolves(): void
    {
        $plan = $this->plan(
            [$this->property('amount', 'decimal', null, 8, 1)],
            [['name' => 'amount', 'label' => '金额', 'type' => 'money']]
        );

        $this->assertTrue($plan['ok']);
        $this->assertArrayHasKey('amount', $plan['evolves']);
    }

    public function testUnsafeChildTypeChangeBlocks(): void
    {
        $plan = $this->plan(
            [$this->property('amount', 'integer')],
            [['name' => 'amount', 'label' => '金额', 'type' => 'money']]
        );

        $this->assertFalse($plan['ok']);
        $this->assertArrayHasKey('amount', $plan['changes']);
    }

    public function testUnsupportedChildFieldBlocks(): void
    {
        $plan = $this->plan([], [
            ['name' => 'ref', 'label' => '关联', 'type' => 'entityRef'],
        ], false);

        $this->assertFalse($plan['ok']);
        $this->assertArrayHasKey('ref', $plan['unsupported']);
    }
}
