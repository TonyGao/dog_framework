<?php

namespace App\Tests\App\System;

use App\Service\Platform\Llm\ChatResponse;
use App\Service\Platform\Llm\LlmRouter;
use App\Service\System\LanguagePackTranslator;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\Yaml\Yaml;

class LanguagePackTranslatorTest extends TestCase
{
    private string $tmpDir;

    protected function setUp(): void
    {
        $this->tmpDir = sys_get_temp_dir().'/ef-langpack-'.bin2hex(random_bytes(4));
        mkdir($this->tmpDir.'/translations', 0775, true);
        file_put_contents($this->tmpDir.'/translations/messages.en.yaml', "greeting: 'Hello %name%'\nplain: 'Settings'\n");
        file_put_contents($this->tmpDir.'/translations/messages.zh_CN.yaml', "greeting: '你好 %name%'\nplain: '设置'\n");
    }

    protected function tearDown(): void
    {
        foreach (glob($this->tmpDir.'/translations/*') ?: [] as $file) {
            @unlink($file);
        }
        @rmdir($this->tmpDir.'/translations');
        @rmdir($this->tmpDir);
    }

    public function testGeneratesLanguagePackFromAiTranslations(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->expects(self::once())->method('chatByRole')->willReturn(
            new ChatResponse((string) json_encode([
                'greeting' => 'Olá %name%',
                'plain' => 'Configurações',
            ], JSON_UNESCAPED_UNICODE), 'stop', 10, 20, 100.0)
        );

        $translator = new LanguagePackTranslator($router, new NullLogger(), $this->tmpDir);
        $result = $translator->ensurePack('pt_BR');

        self::assertSame('generated', $result['status']);
        self::assertSame('pt_BR', $result['locale']);
        $data = Yaml::parseFile($this->tmpDir.'/translations/messages.pt_BR.yaml');
        self::assertSame('Olá %name%', $data['greeting']);
        self::assertSame('Configurações', $data['plain']);
    }

    public function testPlaceholderLossFallsBackToSourceValue(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->method('chatByRole')->willReturn(
            new ChatResponse((string) json_encode([
                'greeting' => 'Olá', // 丢失 %name% 占位符 / missing %name%
                'plain' => 'Configurações',
            ], JSON_UNESCAPED_UNICODE), 'stop', 10, 20, 100.0)
        );

        $translator = new LanguagePackTranslator($router, new NullLogger(), $this->tmpDir);
        $result = $translator->ensurePack('pt_BR');

        self::assertSame('generated', $result['status']);
        $data = Yaml::parseFile($this->tmpDir.'/translations/messages.pt_BR.yaml');
        self::assertSame('Hello %name%', $data['greeting']);
        self::assertSame('Configurações', $data['plain']);
    }

    public function testSameBaseLanguageIsConsideredCovered(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->expects(self::never())->method('chatByRole');

        $translator = new LanguagePackTranslator($router, new NullLogger(), $this->tmpDir);
        $result = $translator->ensurePack('en_US');

        self::assertSame('exists', $result['status']);
    }

    public function testAiFailureReturnsFailedWithoutWritingFile(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->method('chatByRole')->willThrowException(new \RuntimeException('offline'));

        $translator = new LanguagePackTranslator($router, new NullLogger(), $this->tmpDir);
        $result = $translator->ensurePack('pt_BR');

        self::assertSame('failed', $result['status']);
        self::assertFileDoesNotExist($this->tmpDir.'/translations/messages.pt_BR.yaml');
    }
}
