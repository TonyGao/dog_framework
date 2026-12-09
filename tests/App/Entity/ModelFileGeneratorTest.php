<?php

namespace App\Tests\App\Entity;

use App\Service\Entity\ModelFileGenerator;
use PHPUnit\Framework\TestCase;

/**
 * 生成模型类源码 / generated model class source.
 */
class ModelFileGeneratorTest extends TestCase
{
    public function testGeneratesClassTableAndColumns(): void
    {
        $source = (new ModelFileGenerator())->generate(
            'App\\Entity\\Generated\\ExpenseClaim\\AppForm1',
            'AppForm1',
            'app_form_expense_claims_app_form_1',
            [
                ['name' => 'f_tel_1', 'label' => '电话', 'type' => 'string', 'length' => 32],
                ['name' => 'f_money_1', 'label' => '金额', 'type' => 'decimal', 'precision' => 12, 'scale' => 2],
                ['name' => 'f_tags_1', 'label' => '标签', 'type' => 'json'],
                ['name' => 'f_date_1', 'label' => '日期', 'type' => 'date'],
            ]
        );

        $this->assertStringContainsString('namespace App\\Entity\\Generated\\ExpenseClaim;', $source);
        $this->assertStringContainsString('class AppForm1', $source);
        $this->assertStringContainsString("name: 'app_form_expense_claims_app_form_1'", $source);
        $this->assertStringContainsString('length: 32', $source);
        $this->assertStringContainsString('precision: 12, scale: 2', $source);
        $this->assertStringContainsString("type: 'json'", $source);
        $this->assertStringContainsString('public function getFTel1(): ?string', $source);
        $this->assertStringContainsString('public function setFTags1(array $f_tags_1): self', $source);
        $this->assertStringContainsString('use App\\Entity\\Traits\\CommonTrait;', $source);
    }

    public function testGeneratedCodeIsValidPhp(): void
    {
        $source = (new ModelFileGenerator())->generate(
            'App\\Entity\\Generated\\Demo\\DemoForm',
            'DemoForm',
            'app_form_demo',
            [
                ['name' => 'title', 'label' => '标题', 'type' => 'string', 'length' => 100],
                ['name' => 'amount', 'label' => '金额', 'type' => 'decimal', 'precision' => 12, 'scale' => 2],
                ['name' => 'meta', 'label' => '附加', 'type' => 'json'],
            ]
        );

        $this->assertValidPhp($source);
    }

    public function testGeneratesRelationsForChildTables(): void
    {
        $child = (new ModelFileGenerator())->generate(
            'App\\Entity\\Generated\\Demo\\DemoFormItems',
            'DemoFormItems',
            'app_form_demo_demo_form_items',
            [
                ['name' => 'item_name', 'label' => '名称', 'type' => 'string'],
                [
                    'name' => 'parent',
                    'kind' => 'manyToOne',
                    'targetEntity' => 'App\\Entity\\Generated\\Demo\\DemoForm',
                    'inversedBy' => 'f_items_1',
                    'label' => '所属',
                ],
            ]
        );

        $this->assertStringContainsString(
            "ManyToOne(targetEntity: 'App\\Entity\\Generated\\Demo\\DemoForm', inversedBy: 'f_items_1')",
            $child
        );
        $this->assertStringContainsString("JoinColumn(name: 'parent_id'", $child);
        $this->assertValidPhp($child);

        $parent = (new ModelFileGenerator())->generate(
            'App\\Entity\\Generated\\Demo\\DemoForm',
            'DemoForm',
            'app_form_demo',
            [
                ['name' => 'title', 'label' => '标题', 'type' => 'string'],
                [
                    'name' => 'f_items_1',
                    'kind' => 'oneToMany',
                    'targetEntity' => 'App\\Entity\\Generated\\Demo\\DemoFormItems',
                    'mappedBy' => 'parent',
                    'label' => '明细',
                ],
            ]
        );

        $this->assertStringContainsString('use Doctrine\\Common\\Collections\\ArrayCollection;', $parent);
        $this->assertStringContainsString('use Doctrine\\Common\\Collections\\Collection;', $parent);
        $this->assertStringContainsString('$this->f_items_1 = new ArrayCollection();', $parent);
        $this->assertStringContainsString(
            "OneToMany(targetEntity: 'App\\Entity\\Generated\\Demo\\DemoFormItems', mappedBy: 'parent'",
            $parent
        );
        $this->assertStringContainsString('public function addFItems1(\\App\\Entity\\Generated\\Demo\\DemoFormItems $item): self', $parent);
        $this->assertValidPhp($parent);
    }

    private function assertValidPhp(string $source): void
    {
        $file = tempnam(sys_get_temp_dir(), 'ef_model_').'.php';
        file_put_contents($file, $source);
        exec(escapeshellarg(PHP_BINARY).' -l '.escapeshellarg($file).' 2>&1', $output, $status);
        @unlink($file);

        $this->assertSame(0, $status, implode("\n", $output));
    }
}
