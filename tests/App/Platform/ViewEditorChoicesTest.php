<?php

namespace App\Tests\App\Platform;

use App\Controller\Api\Admin\Platform\ViewEditorApiController;
use PHPUnit\Framework\TestCase;

/**
 * 画布选项列表归一化 / normalize canvas choices for ViewField.config.
 */
class ViewEditorChoicesTest extends TestCase
{
    private function normalize(string $json): array
    {
        $ref = new \ReflectionClass(ViewEditorApiController::class);
        $controller = $ref->newInstanceWithoutConstructor();
        $method = $ref->getMethod('normalizeChoicesJson');

        return $method->invoke($controller, $json);
    }

    public function testNormalizesLabelsValuesAndFallbacks(): void
    {
        $json = json_encode([
            ['label' => '选项A', 'value' => 'a'],
            ['label' => '选项B'],
            ['value' => 'c'],
            ['label' => '  ', 'value' => ''],
            ['label' => '选项D', 'value' => 'd'],
        ], JSON_UNESCAPED_UNICODE);

        self::assertSame([
            ['value' => 'a', 'label' => '选项A'],
            ['value' => '选项B', 'label' => '选项B'],
            ['value' => 'c', 'label' => 'c'],
            ['value' => 'd', 'label' => '选项D'],
        ], $this->normalize($json));
    }

    public function testDuplicatesAndInvalidJson(): void
    {
        self::assertSame([
            ['value' => 'a', 'label' => 'A'],
        ], $this->normalize('[{"label":"A","value":"a"},{"label":"A2","value":"a"}]'));
        self::assertSame([], $this->normalize('not json'));
        self::assertSame([], $this->normalize('[]'));
    }
}
