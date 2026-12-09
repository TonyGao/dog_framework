<?php

namespace App\Tests\App\Form;

use App\Form\Common\TagsType;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\FormBuilderInterface;

/**
 * 标签控件的数组/JSON 转换 / tags control array ↔ JSON conversion.
 */
class TagsTypeTest extends TestCase
{
    public function testNormalizeAcceptsJsonLegacyCsvAndArrays(): void
    {
        self::assertSame(['A', 'B'], TagsType::normalize('["A","B"]'));
        self::assertSame(['A', 'B', 'C'], TagsType::normalize('A, B，C'));
        self::assertSame(['A', 'B'], TagsType::normalize("A\nB"));
        self::assertSame(['A'], TagsType::normalize(['A', 'A', '  ']));
        self::assertSame(['A'], TagsType::normalize('["A","A"]'));
        self::assertSame([], TagsType::normalize(null));
        self::assertSame([], TagsType::normalize(''));
    }

    public function testTransformerRoundTrip(): void
    {
        $transformer = $this->captureTransformer();

        self::assertSame('["A","B"]', $transformer->transform(['A', 'B']));
        self::assertSame('', $transformer->transform([]));
        self::assertSame(['A', 'B'], $transformer->reverseTransform('["A","B"]'));
        self::assertSame(['A', 'B'], $transformer->reverseTransform('A,B'));
        self::assertSame([], $transformer->reverseTransform(''));
    }

    private function captureTransformer()
    {
        $captured = null;
        $builder = $this->createMock(FormBuilderInterface::class);
        $builder->expects(self::once())
            ->method('addModelTransformer')
            ->willReturnCallback(function ($transformer) use (&$captured) {
                $captured = $transformer;

                return $this->createMock(FormBuilderInterface::class);
            });

        (new TagsType())->buildForm($builder, []);

        self::assertNotNull($captured);

        return $captured;
    }
}
