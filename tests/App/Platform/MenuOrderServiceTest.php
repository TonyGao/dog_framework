<?php

namespace App\Tests\App\Platform;

use App\Service\Platform\MenuOrderService;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;

/**
 * 菜单树嵌套集位置计算 / nested-set layout for the dragged menu tree.
 */
class MenuOrderServiceTest extends TestCase
{
    private function service(): MenuOrderService
    {
        return new MenuOrderService($this->createMock(EntityManagerInterface::class));
    }

    public function testComputesNestedSetPositions(): void
    {
        $tree = [
            ['id' => 'A', 'children' => [
                ['id' => 'A1', 'children' => []],
                ['id' => 'A2', 'children' => []],
            ]],
            ['id' => 'B', 'children' => []],
        ];

        $layout = $this->service()->computeLayout('R', ['R', 'A', 'A1', 'A2', 'B'], $tree);

        self::assertSame('R', $layout['root']);
        self::assertSame(['parent' => null, 'lvl' => 0, 'lft' => 1, 'rgt' => 10], $layout['rows']['R']);
        self::assertSame(['parent' => 'R', 'lvl' => 1, 'lft' => 2, 'rgt' => 7], $layout['rows']['A']);
        self::assertSame(['parent' => 'A', 'lvl' => 2, 'lft' => 3, 'rgt' => 4], $layout['rows']['A1']);
        self::assertSame(['parent' => 'A', 'lvl' => 2, 'lft' => 5, 'rgt' => 6], $layout['rows']['A2']);
        self::assertSame(['parent' => 'R', 'lvl' => 1, 'lft' => 8, 'rgt' => 9], $layout['rows']['B']);
    }

    public function testSupportsReparenting(): void
    {
        $tree = [
            ['id' => 'B', 'children' => [
                ['id' => 'A', 'children' => []],
            ]],
        ];

        $layout = $this->service()->computeLayout('R', ['R', 'A', 'B'], $tree);

        self::assertSame(['parent' => null, 'lvl' => 0, 'lft' => 1, 'rgt' => 6], $layout['rows']['R']);
        self::assertSame(['parent' => 'R', 'lvl' => 1, 'lft' => 2, 'rgt' => 5], $layout['rows']['B']);
        self::assertSame(['parent' => 'B', 'lvl' => 2, 'lft' => 3, 'rgt' => 4], $layout['rows']['A']);
    }

    public function testRejectsInvalidTrees(): void
    {
        $service = $this->service();

        $cases = [
            'missing' => [['id' => 'A', 'children' => []]],
            'duplicate' => [
                ['id' => 'A', 'children' => []],
                ['id' => 'A', 'children' => []],
            ],
            'unknown' => [['id' => 'X', 'children' => []]],
            'root' => [['id' => 'R', 'children' => []]],
        ];

        foreach ($cases as $name => $tree) {
            try {
                $service->computeLayout('R', ['R', 'A', 'B'], $tree);
                self::fail('Expected invalid tree rejected: '.$name);
            } catch (\InvalidArgumentException) {
                self::assertTrue(true);
            }
        }
    }

    public function testRejectsTooDeepTrees(): void
    {
        $ids = ['R'];
        $node = ['id' => 'N69', 'children' => []];
        for ($i = 69; $i >= 0; $i--) {
            $ids[] = 'N'.$i;
            if ($i < 69) {
                $node = ['id' => 'N'.($i + 1), 'children' => [$node]];
            }
        }
        $node = ['id' => 'N0', 'children' => [$node]];

        $this->expectException(\InvalidArgumentException::class);
        $this->service()->computeLayout('R', $ids, [$node]);
    }
}
