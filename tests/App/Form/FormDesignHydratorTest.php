<?php

namespace App\Tests\App\Form;

use App\Service\Form\FormDesignHydrator;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Form\FormView;

/**
 * 设计槽位填充 / design slot hydration.
 */
class FormDesignHydratorTest extends TestCase
{
    private function formView(array $names): FormView
    {
        $form = new FormView();
        foreach ($names as $name) {
            $form->children[$name] = new FormView();
        }

        return $form;
    }

    private function renderer(): callable
    {
        return static function (string $name): string {
            return '<span class="ef-input-wrapper hydrated"><input name="form['.$name.']"></span>'
                .'<ul class="ef-form-error"><li>invalid</li></ul>';
        };
    }

    public function testHydratesKnownSlotsAndKeepsOthers(): void
    {
        $html = <<<'HTML'
<table><tbody><tr>
  <td><div class="cell-content">
    <div class="ef-component ef-form-widget" data-field-name="f_tel_1" data-field-type="tel" data-field-alias="电话">
      <span class="ef-input-wrapper"><input type="tel" placeholder="old"></span>
    </div>
  </div></td>
  <td><div class="cell-content">
    <div class="ef-component ef-form-widget" data-field-name="f_unknown" data-field-type="string">
      <span class="ef-input-wrapper"><input type="text" placeholder="keep"></span>
    </div>
  </div></td>
  <td><div class="cell-content">
    <div class="ef-component ef-form-widget" data-field-name="f_graphic" data-field-type="graphic">
      <div class="ef-graphic"></div>
    </div>
  </div></td>
</tr></tbody></table>
HTML;

        $result = (new FormDesignHydrator())->hydrate($html, $this->formView(['f_tel_1']), $this->renderer());

        // 已知字段被填充 / known field is hydrated
        $this->assertStringContainsString('name="form[f_tel_1]"', $result);
        $this->assertStringContainsString('ef-form-error', $result);
        $this->assertStringNotContainsString('placeholder="old"', $result);

        // 槽位外层属性保留 / slot element keeps its attributes
        $this->assertStringContainsString('data-field-name="f_tel_1"', $result);
        $this->assertStringContainsString('data-field-type="tel"', $result);

        // 未绑定 / 展示类槽位保持原样 / unknown and display-only slots stay static
        $this->assertStringContainsString('placeholder="keep"', $result);
        $this->assertStringContainsString('class="ef-graphic"', $result);
        $this->assertStringNotContainsString('name="form[f_unknown]"', $result);
        $this->assertStringNotContainsString('name="form[f_graphic]"', $result);
    }

    public function testHydratesDuplicateSlotOnlyOnce(): void
    {
        $html = <<<'HTML'
<div class="ef-component ef-form-widget" data-field-name="f_a" data-field-type="string"><input value="first"></div>
<div class="ef-component ef-form-widget" data-field-name="f_a" data-field-type="string"><input value="second"></div>
HTML;

        $result = (new FormDesignHydrator())->hydrate($html, $this->formView(['f_a']), $this->renderer());

        $this->assertSame(1, substr_count($result, 'name="form[f_a]"'));
        $this->assertStringContainsString('value="second"', $result);
    }

    public function testEmptyHtmlIsReturnedAsIs(): void
    {
        $this->assertSame('', (new FormDesignHydrator())->hydrate('', $this->formView(['a']), $this->renderer()));
    }
}
