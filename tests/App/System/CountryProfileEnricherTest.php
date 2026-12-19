<?php

namespace App\Tests\App\System;

use App\Service\Platform\Llm\ChatResponse;
use App\Service\Platform\Llm\LlmException;
use App\Service\Platform\Llm\LlmRouter;
use App\Service\System\CountryProfileEnricher;
use App\Service\System\LanguagePackTranslator;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

class CountryProfileEnricherTest extends TestCase
{
    public function testBrazilIsEnrichedFromBuiltinDefaults(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->expects(self::exactly(2))->method('chatByRole')->willThrowException(new LlmException('offline'));

        $result = (new CountryProfileEnricher($router, new NullLogger()))->enrich('BR', [
            'default_locale' => 'zh_Hans',
            'default_currency' => 'USD',
            'default_timezone' => 'America/New_York',
        ]);

        self::assertSame('builtin', $result['source']);
        self::assertSame('pt_BR', $result['profile']['locale']);
        self::assertSame('BRL', $result['profile']['currency']);
        self::assertSame('America/Sao_Paulo', $result['profile']['timezone']);
        self::assertSame('+55', $result['profile']['phone_code']);
        self::assertSame('^\\d{5}-?\\d{3}$', $result['profile']['postal_pattern']);
    }

    public function testLanguagePackIsEnsuredForResolvedLocale(): void
    {
        $router = $this->createMock(LlmRouter::class);
        $router->method('chatByRole')->willThrowException(new LlmException('offline'));

        $packs = $this->createMock(LanguagePackTranslator::class);
        $packs->expects(self::once())->method('ensurePack')->with('pt_BR')->willReturn([
            'locale' => 'pt_BR',
            'status' => 'generated',
            'keys' => 3659,
            'error' => null,
        ]);

        $result = (new CountryProfileEnricher($router, new NullLogger(), $packs))->enrich('BR', []);

        self::assertSame('generated', $result['language_pack']['status']);
        self::assertSame('pt_BR', $result['language_pack']['locale']);
    }

    public function testAiSuggestionIsNormalizedAndValidated(): void
    {
        $content = json_encode([
            'locale' => 'pt-BR',
            'currency' => 'brl',
            'timezone' => 'America/Sao_Paulo',
            'phone_code' => '55',
            'postal_pattern' => '^\\d{5}-?\\d{3}$',
            'state_required' => true,
            'city_required' => 'true',
            'postal_required' => true,
        ], JSON_UNESCAPED_UNICODE);
        $router = $this->createMock(LlmRouter::class);
        $router->expects(self::once())->method('chatByRole')->willReturn(
            new ChatResponse((string) $content, 'stop', 10, 20, 100.0)
        );

        $result = (new CountryProfileEnricher($router, new NullLogger()))->enrich('BR', []);

        self::assertSame('ai', $result['source']);
        self::assertSame('pt_BR', $result['profile']['locale']);
        self::assertSame('BRL', $result['profile']['currency']);
        self::assertSame('America/Sao_Paulo', $result['profile']['timezone']);
        self::assertSame('+55', $result['profile']['phone_code']);
        self::assertSame('^\\d{5}-?\\d{3}$', $result['profile']['postal_pattern']);
        self::assertTrue($result['profile']['state_required']);
        self::assertTrue($result['profile']['city_required']);
        self::assertTrue($result['profile']['postal_required']);
    }

    public function testInvalidAiValuesAreIgnored(): void
    {
        $content = json_encode([
            'locale' => 'xx_YY',
            'currency' => 'ZZZ',
            'timezone' => 'Mars/Phobos',
            'phone_code' => 'not-a-phone',
            'postal_pattern' => '[',
            'state_required' => 'maybe',
        ], JSON_UNESCAPED_UNICODE);
        $router = $this->createMock(LlmRouter::class);
        $router->method('chatByRole')->willReturn(
            new ChatResponse((string) $content, 'stop', 10, 20, 100.0)
        );

        $result = (new CountryProfileEnricher($router, new NullLogger()))->enrich('BR', []);

        self::assertSame('builtin', $result['source']);
        self::assertSame('BRL', $result['profile']['currency']);
        self::assertSame('America/Sao_Paulo', $result['profile']['timezone']);
        self::assertSame('+55', $result['profile']['phone_code']);
        self::assertSame('^\\d{5}-?\\d{3}$', $result['profile']['postal_pattern']);
    }

    public function testPartialAiValuesKeepValidatedFields(): void
    {
        $content = json_encode([
            'locale' => 'pt_BR',
            'currency' => 'ZZZ',
            'postal_pattern' => '^\\d{5}-?\\d{3}$',
        ], JSON_UNESCAPED_UNICODE);
        $router = $this->createMock(LlmRouter::class);
        $router->method('chatByRole')->willReturn(
            new ChatResponse((string) $content, 'stop', 10, 20, 100.0)
        );

        $result = (new CountryProfileEnricher($router, new NullLogger()))->enrich('TH', [
            'default_locale' => 'zh_Hans',
            'default_currency' => 'USD',
            'default_timezone' => 'America/New_York',
        ]);

        self::assertSame('ai', $result['source']);
        self::assertSame('pt_BR', $result['profile']['locale']);
        self::assertSame('THB', $result['profile']['currency']);
        self::assertSame('^\\d{5}-?\\d{3}$', $result['profile']['postal_pattern']);
    }
}
