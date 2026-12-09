<?php

namespace App\Tests\App\Form;

use App\Service\Form\CollectionDataMigrator;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;

class MigrateParentFixture
{
    /** @var object[] */
    public array $items = [];

    public function getItems(): array
    {
        return $this->items;
    }

    public function addItems(object $item): void
    {
        $this->items[] = $item;
    }
}

class MigrateChildFixture
{
    private ?string $name = null;

    public function getName(): ?string
    {
        return $this->name;
    }

    public function setName(?string $name): void
    {
        $this->name = $name;
    }
}

/**
 * 明细 JSON 迁移的逐父记录处理 / per-parent migration behaviour.
 */
class CollectionDataMigratorTest extends TestCase
{
    /**
     * @param array<string, mixed> $result
     */
    private function migrateParent(
        CollectionDataMigrator $migrator,
        MigrateParentFixture $parent,
        array $entries,
        bool $force,
        array &$result
    ): void {
        $method = new \ReflectionMethod($migrator, 'migrateParent');
        $args = [
            $parent,
            MigrateChildFixture::class,
            'getItems',
            'addItems',
            $entries,
            true,
            $force,
            &$result,
        ];
        $method->invokeArgs($migrator, $args);
    }

    public function testMapsEntriesIntoChildObjects(): void
    {
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects($this->once())->method('persist');
        $migrator = new CollectionDataMigrator($em);

        $parent = new MigrateParentFixture();
        $result = ['sources' => [], 'parents' => 0, 'entries' => 0, 'skipped' => 0, 'warnings' => []];

        $this->migrateParent($migrator, $parent, [
            ['name' => 'A'],
            ['name' => 'B'],
            ['unknown_key' => 'ignored'],
        ], false, $result);

        $this->assertSame(1, $result['parents']);
        $this->assertSame(3, $result['entries']);
        $this->assertCount(3, $parent->items);
        $this->assertSame('A', $parent->items[0]->getName());
        $this->assertSame('B', $parent->items[1]->getName());
        $this->assertNull($parent->items[2]->getName());
    }

    public function testSkipsParentsThatAlreadyHaveRows(): void
    {
        $em = $this->createMock(EntityManagerInterface::class);
        $migrator = new CollectionDataMigrator($em);

        $parent = new MigrateParentFixture();
        $parent->items[] = new MigrateChildFixture();

        $result = ['sources' => [], 'parents' => 0, 'entries' => 0, 'skipped' => 0, 'warnings' => []];
        $this->migrateParent($migrator, $parent, [['name' => 'A']], false, $result);

        $this->assertSame(1, $result['skipped']);
        $this->assertSame(0, $result['entries']);
        $this->assertCount(1, $parent->items);
    }
}
