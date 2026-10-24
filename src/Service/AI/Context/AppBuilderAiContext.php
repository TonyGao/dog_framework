<?php

namespace App\Service\AI\Context;

use App\Service\AI\Runtime\AiContextProviderInterface;
use App\Service\AI\Tool\AppBuilderToolProvider;

/**
 * 应用构建 AI 上下文 / App builder AI context.
 *
 * 在应用构建器中启用：AI 可通过 app_planBuild / app_applyBuild 生成并落地应用。
 * Enables the AI in the app builder to plan and materialize an application.
 */
class AppBuilderAiContext implements AiContextProviderInterface
{
    public function __construct(
        private readonly AppBuilderToolProvider $toolProvider,
    ) {}

    public function getName(): string
    {
        return 'app_builder';
    }

    public function getRoleCode(): string
    {
        return 'general';
    }

    public function getSystemPrompt(): string
    {
        return (string) file_get_contents(__DIR__.'/../Runtime/app_builder_prompt.md');
    }

    public function getToolProviders(): array
    {
        return [$this->toolProvider];
    }

    public function buildPrompt(string $message, string $contextId): string
    {
        // contextId 为构建器页面 URL（末尾为应用 ID）/ contextId is the builder URL ending with the app id
        $parts = array_values(array_filter(explode('/', trim((string) parse_url($contextId, PHP_URL_PATH), '/'))));
        $appId = $parts ? end($parts) : '';

        $lines = [];
        if ($appId !== '') {
            $lines[] = '[当前应用ID: '.$appId.']';
        }

        return implode("\n", $lines)."\n\n".$message;
    }
}
