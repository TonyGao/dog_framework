<?php

namespace App\Tests\App\Build\Steps;

use App\Service\App\Build\Steps\ModelStep;
use App\Service\Entity\ModelFileGenerator;
use PHPUnit\Framework\TestCase;

/**
 * 验证 ModelStep 的实体文件生成器 / Verifies the entity file generator.
 *
 * 不触库、不跑迁移：为 ModelStep 注入统一生成器后调用私有 generateFile，生成真实 PHP 源码并做语法校验。
 */
class ModelStepGeneratorTest extends TestCase
{
    public function testGeneratedEntityFileIsValidAndCorrect(): void
    {
        $ref = new \ReflectionClass(ModelStep::class);
        $step = $ref->newInstanceWithoutConstructor();
        $ref->getProperty('fileGenerator')->setValue($step, new ModelFileGenerator());
        $method = new \ReflectionMethod($step, 'generateFile');

        $code = $method->invoke(
            $step,
            'App\\Entity\\Generated\\TestWidget',
            'TestWidget',
            'app_entity_generated_test_widget',
            [
                ['name' => 'title', 'label' => '标题', 'type' => 'string'],
                ['name' => 'amount', 'label' => '金额', 'type' => 'decimal', 'precision' => 12, 'scale' => 2],
                ['name' => 'active', 'label' => '启用', 'type' => 'boolean'],
                ['name' => 'owner', 'label' => '负责人', 'type' => 'entity', 'targetEntity' => 'App\\Entity\\Organization\\Employee'],
                ['name' => 'apply_date', 'label' => '申请日期', 'type' => 'date'],
            ]
        );

        self::assertStringContainsString('namespace App\\Entity\\Generated;', $code);
        self::assertStringContainsString("class TestWidget", $code);
        self::assertStringContainsString("#[ORM\\Table(name: 'app_entity_generated_test_widget')]", $code);
        self::assertStringContainsString("private ?string \$title = null;", $code);
        self::assertStringContainsString("precision: 12, scale: 2", $code);
        self::assertStringContainsString("private bool \$active = false;", $code);
        self::assertStringContainsString("targetEntity: 'App\\Entity\\Organization\\Employee'", $code);
        self::assertStringContainsString('function setApplyDate(', $code);

        // 真实语法校验 / real syntax check
        $tmp = tempnam(sys_get_temp_dir(), 'ef_entity_').'.php';
        file_put_contents($tmp, $code);
        $output = shell_exec(escapeshellarg(PHP_BINARY).' -l '.escapeshellarg($tmp).' 2>&1');
        @unlink($tmp);

        self::assertStringContainsString('No syntax errors detected', (string) $output);
    }
}
