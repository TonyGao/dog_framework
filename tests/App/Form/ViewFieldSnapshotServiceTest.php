<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Entity\Platform\ViewFieldVersion;
use App\Service\Form\ViewFieldSnapshotService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

/**
 * 字段版本快照服务 / view field snapshot service.
 *
 * 用 mock EM 模拟存储，验证快照内容、校验和去重、复制与冻结。
 * Uses a mocked EntityManager to check snapshot content, checksum dedupe,
 * copy between versions and freezing.
 */
class ViewFieldSnapshotServiceTest extends TestCase
{
    private EntityManagerInterface $em;
    private View $view;
    private array $sectionConfig = [];

    protected function setUp(): void
    {
        $this->sectionConfig = [];
        $this->view = $this->createMock(View::class);
        $this->view->method('getSectionConfig')->willReturnCallback(fn () => $this->sectionConfig);
        $this->view->method('setSectionConfig')->willReturnCallback(function (array $config) {
            $this->sectionConfig = $config;

            return $this->view;
        });
        $this->view->method('getCurrentVersion')->willReturn('1_0');
    }

    /**
     * @param ViewField[] $fields
     * @param ViewField[]|null $persisted 捕获新持久化的字段 / captured persisted fields
     * @param ViewField[]|null $removed   捕获删除的字段 / captured removed fields
     */
    private function makeService(
        array $fields,
        ?ViewFieldVersion &$stored,
        int &$flushCount,
        ?array &$workingSet = null,
        ?array &$persisted = null,
        ?array &$removed = null
    ): ViewFieldSnapshotService {
        $workingSet = $fields;

        $fieldRepo = $this->createMock(EntityRepository::class);
        $fieldRepo->method('findBy')->willReturnCallback(static function () use (&$workingSet) {
            return $workingSet;
        });

        $rows = [];
        $versionRepo = $this->createMock(EntityRepository::class);
        $versionRepo->method('findOneBy')->willReturnCallback(
            static function (array $criteria) use (&$rows) {
                return $rows[(string) ($criteria['version'] ?? '')] ?? null;
            }
        );

        $this->em = $this->createMock(EntityManagerInterface::class);
        $this->em->method('getRepository')->willReturnCallback(
            static function (string $class) use ($fieldRepo, $versionRepo) {
                return $class === ViewFieldVersion::class ? $versionRepo : $fieldRepo;
            }
        );
        $this->em->method('persist')->willReturnCallback(static function ($entity) use (&$stored, &$rows, &$persisted) {
            if ($entity instanceof ViewFieldVersion) {
                $stored = $entity;
                $rows[$entity->getVersion()] = $entity;
            }
            if ($persisted !== null && $entity instanceof ViewField) {
                $persisted[] = $entity;
            }
        });
        $this->em->method('remove')->willReturnCallback(static function ($entity) use (&$removed) {
            if ($removed !== null && $entity instanceof ViewField) {
                $removed[] = $entity;
            }
        });
        $this->em->method('flush')->willReturnCallback(static function () use (&$flushCount) {
            ++$flushCount;
        });

        return new ViewFieldSnapshotService($this->em);
    }

    private function field(string $name, string $type, int $order, array $config = []): ViewField
    {
        return (new ViewField())
            ->setFieldName($name)
            ->setFieldType($type)
            ->setFieldLabel(strtoupper($name))
            ->setSortOrder($order)
            ->setConfig($config);
    }

    public function testSnapshotContentAndChecksumDedupe(): void
    {
        $stored = null;
        $flushes = 0;
        $service = $this->makeService(
            [$this->field('f_tel_1', 'tel', 1, ['required' => true]), $this->field('f_text_1', 'text', 2)],
            $stored,
            $flushes
        );

        $row = $service->saveFromWorkingSet($this->view, '1_0');

        $this->assertSame('1_0', $row->getVersion());
        $this->assertCount(2, $row->getSnapshot()['fields']);
        $this->assertSame('tel', $row->getSnapshot()['fields'][0]['fieldType']);
        $this->assertSame(64, \strlen((string) $row->getChecksum()));
        $this->assertFalse($row->isFrozen());
        $this->assertSame(1, $flushes);

        // 内容未变 → 不再写入 / unchanged content is a no-op
        $service->saveFromWorkingSet($this->view, '1_0');
        $this->assertSame(1, $flushes);

        // 内容变化 → 校验和变化 / changed content updates the checksum
        $before = $row->getChecksum();
        $service2 = $this->makeService(
            [$this->field('f_tel_1', 'tel', 1, ['required' => false])],
            $stored,
            $flushes
        );
        $refreshed = $service2->saveFromWorkingSet($this->view, '1_0');
        $this->assertNotSame($before, $refreshed->getChecksum());
    }

    public function testCopyFromSourceAndBlank(): void
    {
        $stored = null;
        $flushes = 0;
        $service = $this->makeService([$this->field('f_a', 'string', 1)], $stored, $flushes);

        $service->saveFromWorkingSet($this->view, '1_0');

        // 复制已有版本 / copy an existing version
        $copy = $service->copy($this->view, '1_0', '1_1');
        $this->assertSame('1_1', $copy->getVersion());
        $this->assertSame($stored->getChecksum(), $copy->getChecksum());
        $this->assertCount(1, $copy->getSnapshot()['fields']);

        // 空白版本 / blank version starts empty
        $blank = $service->copy($this->view, null, '2_0');
        $this->assertSame([], $blank->getSnapshot()['fields']);
    }

    public function testFreezeBlocksFurtherWrites(): void
    {
        $stored = null;
        $flushes = 0;
        $service = $this->makeService([$this->field('f_a', 'string', 1)], $stored, $flushes);

        $service->saveFromWorkingSet($this->view, '1_0');
        $service->freeze($this->view, '1_0');

        $this->assertTrue($service->isFrozen($this->view, '1_0'));

        $this->expectException(\RuntimeException::class);
        $service->saveFromWorkingSet($this->view, '1_0');
    }

    public function testCheckoutRebuildsWorkingSetAndSkipsRepeat(): void
    {
        $stored = null;
        $flushes = 0;
        $working = [];
        $persisted = [];
        $removed = [];

        $service = $this->makeService(
            [
                $this->field('f_a', 'string', 1),
                $this->field('f_b', 'tel', 2),
            ],
            $stored,
            $flushes,
            $working,
            $persisted,
            $removed
        );

        // 1_0 快照由当前工作集生成 / snapshot 1_0 from the working set
        $service->saveFromWorkingSet($this->view, '1_0');
        $this->assertSame('1_0', $this->sectionConfig['fieldWorkingVersion']);

        // 工作集切换到 1_1 的字段并写快照 / working set moves to 1_1
        $working = [$this->field('f_c', 'text', 1)];
        $service->saveFromWorkingSet($this->view, '1_1');
        $this->assertSame('1_1', $this->sectionConfig['fieldWorkingVersion']);

        // checkout 1_0：重建 A/B，删除 1_1 的 C / checkout 1_0 rebuilds A/B and drops C
        $persisted = [];
        $removed = [];
        $this->assertTrue($service->checkout($this->view, '1_0'));
        $this->assertSame('1_0', $this->sectionConfig['fieldWorkingVersion']);
        $this->assertSame(['f_a', 'f_b'], array_map(static fn (ViewField $f) => $f->getFieldName(), $persisted));
        $this->assertSame(['f_c'], array_map(static fn (ViewField $f) => $f->getFieldName(), $removed));

        // 同一版本再次 checkout → 跳过 / a repeat checkout is a no-op
        $this->assertFalse($service->checkout($this->view, '1_0'));
    }

    public function testCheckoutWithoutSnapshotKeepsWorkingSet(): void
    {
        $stored = null;
        $flushes = 0;
        $working = [$this->field('f_keep', 'string', 1)];
        $persisted = [];
        $removed = [];

        $service = $this->makeService([], $stored, $flushes, $working, $persisted, $removed);

        $this->assertFalse($service->checkout($this->view, '2_0'));
        $this->assertSame([], $removed);
        $this->assertNull($this->sectionConfig['fieldWorkingVersion'] ?? null);
    }

    public function testCheckoutSeedsPreviousWorkingVersion(): void
    {
        $stored = null;
        $flushes = 0;
        $working = [$this->field('f_a', 'string', 1)];
        $persisted = [];
        $removed = [];

        $service = $this->makeService(
            [$this->field('f_a', 'string', 1), $this->field('f_b', 'tel', 2)],
            $stored,
            $flushes,
            $working,
            $persisted,
            $removed
        );

        // 1_1 有快照，工作集属于 1_0（尚未有快照）/ 1_1 has a snapshot, working set is 1_0 (no snapshot yet)
        $service->saveFromWorkingSet($this->view, '1_1');
        $this->sectionConfig = ['fieldWorkingVersion' => '1_0'];
        $working = [$this->field('f_a', 'string', 1)];

        $this->assertTrue($service->checkout($this->view, '1_1'));

        // 先播种 1_0，再切到 1_1 / 1_0 is seeded before switching to 1_1
        $this->assertTrue($service->find($this->view, '1_0') !== null);
        $this->assertSame('1_1', $this->sectionConfig['fieldWorkingVersion']);
    }

    public function testFieldsReturnsNullWhenNoSnapshot(): void
    {
        $stored = null;
        $flushes = 0;
        $service = $this->makeService([], $stored, $flushes);

        $this->assertNull($service->fields($this->view, '9_9'));
        $this->assertFalse($service->isFrozen($this->view, '9_9'));
    }
}
