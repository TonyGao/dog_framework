<?php

namespace App\Tests\App\Form;

use App\Service\Form\FieldRenameService;
use App\Service\Form\ViewFieldSnapshotService;
use App\Service\Platform\View\ViewPathResolver;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;

/**
 * 字段改名引用重写 / field rename reference rewriting.
 */
class FieldRenameServiceTest extends TestCase
{
    private function service(): FieldRenameService
    {
        return new FieldRenameService(
            $this->createMock(EntityManagerInterface::class),
            $this->createMock(ViewFieldSnapshotService::class),
            $this->createMock(ViewPathResolver::class)
        );
    }

    public function testRewritesNestedConfigReferences(): void
    {
        $config = [
            'required' => true,
            'sourceField' => 'f_old_1',
            'formula' => 'f_old_1 * 2',
            'showCondition' => [
                'logic' => 'and',
                'rules' => [
                    ['field' => 'f_old_1', 'operator' => 'eq', 'value' => 'x'],
                    ['field' => 'f_other', 'operator' => 'eq', 'value' => 'f_old_1'],
                ],
            ],
            'graphicBindField' => 'f_old_1',
            'graphicBranches' => [
                ['match' => ['field' => 'f_old_1'], 'text' => '命中'],
            ],
            'label' => 'f_old_1 的标签',
        ];

        $result = $this->service()->rewriteConfig($config, 'f_old_1', 'f_new_1');

        $this->assertSame('f_new_1', $result['sourceField']);
        $this->assertSame('f_new_1 * 2', $result['formula']);
        $this->assertSame('f_new_1', $result['showCondition']['rules'][0]['field']);
        $this->assertSame('f_new_1', $result['showCondition']['rules'][1]['value']);
        $this->assertSame('f_new_1', $result['graphicBindField']);
        $this->assertSame('f_new_1', $result['graphicBranches'][0]['match']['field']);
        // 标签文本不按标识符替换 / label text is not rewritten
        $this->assertSame('f_old_1 的标签', $result['label']);
    }

    public function testFormulaTokenReplacementDoesNotHitPartialNames(): void
    {
        $result = $this->service()->rewriteConfig(
            ['formula' => 'f_old_10 + f_old_1 * 2'],
            'f_old_1',
            'f_new_1'
        );

        $this->assertSame('f_old_10 + f_new_1 * 2', $result['formula']);
    }

    public function testRewritesDesignAttributesOnly(): void
    {
        $html = <<<'HTML'
<div class="ef-component ef-form-widget" data-field-name="f_old_1"
     data-formula-expr="f_old_1 + 1"
     data-show-condition="{&quot;field&quot;:&quot;f_old_1&quot;}"
     data-graphic-bind-field="f_old_1"
     data-field-alias="f_old_1 标签">
  f_old_1
</div>
HTML;

        $result = $this->service()->rewriteHtml($html, 'f_old_1', 'f_new_1');

        $this->assertStringContainsString('data-field-name="f_new_1"', $result);
        $this->assertStringContainsString('data-formula-expr="f_new_1 + 1"', $result);
        $this->assertStringContainsString('data-graphic-bind-field="f_new_1"', $result);
        $this->assertStringContainsString('f_new_1', $result);
        // 别名与正文不被改写 / alias text and inner text are untouched
        $this->assertStringContainsString('data-field-alias="f_old_1 标签"', $result);
        $this->assertStringContainsString('  f_old_1'."\n", $result);
    }
}
