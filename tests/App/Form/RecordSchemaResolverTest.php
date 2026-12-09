<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\Entity;
use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\ModelVersion;
use App\Entity\Platform\View;
use App\Service\Form\RecordSchemaResolver;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

class RecordWithVersionFixture
{
    public function __construct(private ?string $schemaVersion)
    {
    }

    public function getSchemaVersion(): ?string
    {
        return $this->schemaVersion;
    }
}

/**
 * 按记录版本解析展示字段 / record fields by schema version.
 */
class RecordSchemaResolverTest extends TestCase
{
    private function resolver(?ModelVersion $versionRow, array $currentProperties = []): RecordSchemaResolver
    {
        $versionRepo = $this->createMock(EntityRepository::class);
        $versionRepo->method('findOneBy')->willReturn($versionRow);

        $propertyRepo = $this->createMock(EntityRepository::class);
        $propertyRepo->method('findBy')->willReturn($currentProperties);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(
            static fn (string $class) => $class === ModelVersion::class ? $versionRepo : $propertyRepo
        );

        return new RecordSchemaResolver($em);
    }

    private function view(): View
    {
        $entity = $this->createMock(Entity::class);
        $view = $this->createMock(View::class);
        $view->method('getFormEntity')->willReturn($entity);

        return $view;
    }

    public function testUsesVersionSnapshotAndHidesLaterFields(): void
    {
        $row = $this->createMock(ModelVersion::class);
        $row->method('getSchema')->willReturn([
            'properties' => [
                ['name' => 'f_a', 'label' => '字段 A'],
                ['name' => 'schema_version', 'label' => 'Schema version'],
                ['name' => 'f_b', 'label' => '字段 B（旧标签）'],
            ],
        ]);

        $resolved = $this->resolver($row)->resolve($this->view(), new RecordWithVersionFixture('1_0'));

        $this->assertSame('1_0', $resolved['version']);
        $this->assertSame(['f_a', 'f_b'], array_column($resolved['fields'], 'name'));
        $this->assertSame('字段 B（旧标签）', $resolved['fields'][1]['label']);
    }

    public function testFallsBackToCurrentFieldsWhenSnapshotMissing(): void
    {
        $property = $this->createMock(EntityProperty::class);
        $property->method('getPropertyName')->willReturn('f_current');
        $property->method('getComment')->willReturn('当前字段');

        $resolved = $this->resolver(null, [$property])->resolve($this->view(), new RecordWithVersionFixture('1_0'));

        $this->assertSame('1_0', $resolved['version']);
        $this->assertSame([['name' => 'f_current', 'label' => '当前字段']], $resolved['fields']);
    }

    public function testRecordsWithoutVersionUseCurrentFields(): void
    {
        $property = $this->createMock(EntityProperty::class);
        $property->method('getPropertyName')->willReturn('f_a');
        $property->method('getComment')->willReturn('');

        $resolved = $this->resolver(null, [$property])->resolve($this->view(), new RecordWithVersionFixture(null));

        $this->assertNull($resolved['version']);
        $this->assertSame([['name' => 'f_a', 'label' => 'f_a']], $resolved['fields']);
    }
}
