<?php

namespace App\Tests\App\Form;

use App\Controller\Api\Admin\Platform\ViewEditorApiController;
use App\Entity\Platform\EntityProperty;
use App\Entity\Platform\View;
use App\Entity\Platform\ViewField;
use App\Service\Utils\SvgSanitizer;
use App\Service\Form\PhoneCandidateSanitizer;
use App\Service\Form\PhoneRuleSanitizer;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

/**
 * 画布字段提取：字段行 + 单元格控件 + 重名治理 / canvas field extraction.
 *
 * Covers field rows, in-cell widgets and duplicate-name deduplication, which is
 * what makes table layouts produce real field declarations.
 */
class ViewFieldExtractionTest extends TestCase
{
    public function testExtractsRowsCellsAndRenamesDuplicates(): void
    {
        $html = <<<'HTML'
<div class="editor-field-row">
  <div class="ef-component ef-form-label" data-field-name="f_string_1" data-height="36">
    <label class="ef-form-item-label">事由</label>
    <div class="ef-component ef-form-widget" data-field-name="f_string_1" data-field-type="string">
      <span class="ef-input-wrapper"><input type="text"></span>
    </div>
  </div>
</div>
<table><tbody><tr>
  <td><div class="cell-content">
    <div class="ef-component ef-form-widget" data-field-name="f_tel_1" data-field-type="tel" data-field-alias="电话">
      <span class="ef-input-wrapper"><input type="tel"></span>
    </div>
  </div></td>
  <td><div class="cell-content">
    <div class="ef-component ef-form-widget" data-field-name="f_tel_1" data-field-type="tel" data-field-alias="备用电话">
      <span class="ef-input-wrapper"><input type="tel"></span>
    </div>
  </div></td>
</tr></tbody></table>
HTML;

        /** @var ViewField[] $persisted */
        $persisted = [];

        $fieldRepo = $this->createMock(EntityRepository::class);
        $fieldRepo->method('findOneBy')->willReturn(null);
        $fieldRepo->method('findBy')->willReturn([]);

        $propRepo = $this->createMock(EntityRepository::class);
        $propRepo->method('findOneBy')->willReturn(null);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(
            static function (string $class) use ($fieldRepo, $propRepo) {
                return $class === EntityProperty::class ? $propRepo : $fieldRepo;
            }
        );
        $em->method('persist')->willReturnCallback(static function ($entity) use (&$persisted) {
            if ($entity instanceof ViewField) {
                $persisted[] = $entity;
            }
        });
        $em->method('flush')->willReturn(null);

        $view = $this->createMock(View::class);
        $view->method('getFormEntity')->willReturn(null);

        $controller = new ViewEditorApiController();
        $ref = new \ReflectionMethod($controller, 'extractAndPersistFieldConfig');
        $resultHtml = $ref->invoke($controller, $html, $view, $em, new SvgSanitizer(), new PhoneCandidateSanitizer(new PhoneRuleSanitizer()));

        $names = array_map(static fn (ViewField $f) => $f->getFieldName(), $persisted);
        $types = array_map(static fn (ViewField $f) => $f->getFieldType(), $persisted);
        $labels = array_map(static fn (ViewField $f) => $f->getFieldLabel(), $persisted);

        $this->assertSame(['f_string_1', 'f_tel_1', 'f_tel_1_2'], $names);
        $this->assertSame(['string', 'tel', 'tel'], $types);
        $this->assertSame(['事由', '电话', '备用电话'], $labels);

        // 重名回写画布 / renamed duplicate is written back into the canvas
        $this->assertStringContainsString('data-field-name="f_tel_1_2"', (string) $resultHtml);
    }

    public function testExtractsUseLocaleFlagIntoConfig(): void
    {
        $html = <<<'HTML'
<div class="editor-field-row">
  <div class="ef-component ef-form-label" data-field-name="f_language_1" data-height="36" data-use-locale="true" data-rounded="false">
    <label class="ef-form-item-label">语言</label>
    <div class="ef-component ef-form-widget" data-field-name="f_language_1" data-field-type="language" data-use-locale="true" data-rounded="false">
      <span class="ef-select-view"><span class="ef-select-view-value">选择区域设置</span></span>
    </div>
  </div>
</div>
HTML;

        $persisted = [];
        $fieldRepo = $this->createMock(EntityRepository::class);
        $fieldRepo->method('findOneBy')->willReturn(null);
        $fieldRepo->method('findBy')->willReturn([]);
        $propRepo = $this->createMock(EntityRepository::class);
        $propRepo->method('findOneBy')->willReturn(null);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(
            static fn (string $class) => $class === EntityProperty::class ? $propRepo : $fieldRepo
        );
        $em->method('persist')->willReturnCallback(static function ($entity) use (&$persisted) {
            if ($entity instanceof ViewField) {
                $persisted[] = $entity;
            }
        });
        $em->method('flush')->willReturn(null);

        $view = $this->createMock(View::class);
        $view->method('getFormEntity')->willReturn(null);

        $controller = new ViewEditorApiController();
        $ref = new \ReflectionMethod($controller, 'extractAndPersistFieldConfig');
        $ref->invoke($controller, $html, $view, $em, new SvgSanitizer(), new PhoneCandidateSanitizer(new PhoneRuleSanitizer()));

        self::assertCount(1, $persisted);
        self::assertSame('language', $persisted[0]->getFieldType());
        self::assertTrue($persisted[0]->getConfig()['useLocale'] ?? null);
        self::assertFalse($persisted[0]->getConfig()['rounded'] ?? true);
    }
}
