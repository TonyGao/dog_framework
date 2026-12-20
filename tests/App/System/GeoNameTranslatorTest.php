<?php

namespace App\Tests\App\System;

use App\Service\Platform\Llm\ChatResponse;
use App\Service\Platform\Llm\LlmRouter;
use App\Service\System\GeoNameTranslator;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * 一级行政区名称 AI 翻译 / AI translation of first-level region names.
 */
class GeoNameTranslatorTest extends TestCase
{
    private string $tmpDir;

    protected function setUp(): void
    {
        $this->tmpDir = sys_get_temp_dir().'/ef-geo-'.bin2hex(random_bytes(4));
        mkdir($this->tmpDir.'/src/Service/Form/Data', 0775, true);
        file_put_contents(
            $this->tmpDir.'/src/Service/Form/Data/country_regions.json',
            (string) json_encode([
                'DE' => ['BY' => 'Bavaria', 'BE' => 'Berlin'],
                'BR' => ['SP' => 'São Paulo'],
            ], JSON_UNESCAPED_UNICODE)
        );
    }

    protected function tearDown(): void
    {
        foreach (glob($this->tmpDir.'/translations/geo/*') ?: [] as $file) {
            @unlink($file);
        }
        @rmdir($this->tmpDir.'/translations/geo');
        @rmdir($this->tmpDir.'/translations');
        @unlink($this->tmpDir.'/src/Service/Form/Data/country_regions.json');
        @rmdir($this->tmpDir.'/src/Service/Form/Data');
        @rmdir($this->tmpDir.'/src/Service/Form');
        @rmdir($this->tmpDir.'/src/Service');
        @rmdir($this->tmpDir.'/src');
        @rmdir($this->tmpDir);
    }

    public function testGeneratesTranslatedRegionPack(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->expects(self::once())->method('chatByRole')->willReturn(
            new ChatResponse((string) json_encode([
                'DE-BY' => 'Baviera',
                'DE-BE' => 'Berlim',
                'BR-SP' => 'São Paulo',
            ], JSON_UNESCAPED_UNICODE), 'stop', 10, 20, 100.0)
        );

        $translator = new GeoNameTranslator($router, new NullLogger(), $this->tmpDir);
        $result = $translator->ensureRegionPack('pt_BR');

        self::assertSame('generated', $result['status']);
        self::assertSame(3, $result['keys']);
        $data = json_decode((string) file_get_contents($this->tmpDir.'/translations/geo/regions.pt_BR.json'), true);
        self::assertSame('Baviera', $data['DE-BY']);
        self::assertSame('Berlim', $data['DE-BE']);
    }

    public function testEnglishSkipsAi(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->expects(self::never())->method('chatByRole');

        $translator = new GeoNameTranslator($router, new NullLogger(), $this->tmpDir);
        self::assertSame('exists', $translator->ensureRegionPack('en_US')['status']);
        self::assertFileDoesNotExist($this->tmpDir.'/translations/geo/regions.en_US.json');
    }

    public function testMissingTranslationsFallBackToSourceAndAreWritten(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->method('chatByRole')->willReturn(
            new ChatResponse((string) json_encode(['DE-BY' => 'Baviera'], JSON_UNESCAPED_UNICODE), 'stop', 10, 20, 100.0)
        );

        $translator = new GeoNameTranslator($router, new NullLogger(), $this->tmpDir);
        $result = $translator->ensureRegionPack('pt_BR');

        self::assertSame('generated', $result['status']);
        $data = json_decode((string) file_get_contents($this->tmpDir.'/translations/geo/regions.pt_BR.json'), true);
        self::assertSame('Baviera', $data['DE-BY']);
        self::assertSame('Berlin', $data['DE-BE']);
        self::assertSame('São Paulo', $data['BR-SP']);
    }
}
