<?php

namespace App\Service\System;

use App\Service\Platform\Llm\LlmRouter;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Intl\Locales;
use Symfony\Component\Yaml\Yaml;

/**
 * 语言包 AI 翻译 / AI translation of message language packs.
 *
 * 以 messages.en.yaml 为基准，把缺失的翻译键分批交给已配置的 LLM 翻译，
 * 写入 translations/messages.<locale>.yaml；生成后会自动被 LocaleCatalog 发现。
 * Uses messages.en.yaml as the source, translates missing keys in batches via the
 * configured LLM and writes translations/messages.<locale>.yaml, discovered by LocaleCatalog.
 */
class LanguagePackTranslator
{
    private const BATCH_MAX_KEYS = 45;
    private const BATCH_MAX_CHARS = 4500;

    public function __construct(
        private readonly LlmRouter $router,
        private readonly LoggerInterface $logger,
        #[Autowire('%kernel.project_dir%')]
        private readonly string $projectDir,
    ) {
    }

    /**
     * 确保某个语言存在完整语言包，缺失则调用 AI 翻译补齐
     * Ensure a complete language pack exists, translating missing keys with AI.
     *
     * @param callable(int, int): void|null $progress
     *
     * @return array{locale: string, status: string, keys: int, error: ?string}
     */
    public function ensurePack(string $locale, ?callable $progress = null): array
    {
        $locale = $this->normalizeLocaleCode($locale);
        if ('' === $locale) {
            return ['locale' => '', 'status' => 'invalid', 'keys' => 0, 'error' => null];
        }

        // 已有同语种语言包（如 en 覆盖 en_US、pt_BR 覆盖 pt_PT）时无需再生成；
        // 但目标 locale 自身已有文件时仍要检查是否缺键并补齐。
        // Skip generation when the same base language already has a pack (en covers en_US, etc.),
        // but still fill missing keys when the exact locale file exists.
        $existingLocales = $this->existingPackLocales();
        if (!\in_array($locale, $existingLocales, true) && $this->isCoveredByBaseLanguage($locale, $existingLocales)) {
            return ['locale' => $locale, 'status' => 'exists', 'keys' => 0, 'error' => null];
        }

        $base = $this->baseMessages();
        if ([] === $base) {
            return ['locale' => $locale, 'status' => 'failed', 'keys' => 0, 'error' => 'empty source catalog'];
        }

        $existing = $this->loadFlattened('messages.'.$locale.'.yaml');
        $missing = array_diff_key($base, $existing);
        if ([] === $missing) {
            return ['locale' => $locale, 'status' => 'exists', 'keys' => count($existing), 'error' => null];
        }

        try {
            $translated = $this->translateMissing($locale, $missing, $progress);
        } catch (\Throwable $e) {
            $this->logger->warning('Language pack translation failed', [
                'locale' => $locale,
                'error' => $e->getMessage(),
            ]);

            return ['locale' => $locale, 'status' => 'failed', 'keys' => count($existing), 'error' => $e->getMessage()];
        }

        $merged = $existing + $translated;
        $ordered = [];
        foreach ($base as $key => $sourceValue) {
            $ordered[$key] = $merged[$key] ?? $sourceValue;
        }
        foreach ($existing as $key => $value) {
            if (!\array_key_exists($key, $ordered)) {
                $ordered[$key] = $value;
            }
        }

        $this->writePack($locale, $ordered);

        return ['locale' => $locale, 'status' => 'generated', 'keys' => \count($ordered), 'error' => null];
    }

    public function packPath(string $locale): string
    {
        return rtrim($this->projectDir, '/').'/translations/messages.'.$locale.'.yaml';
    }

    /**
     * @param array<string, string> $missing
     * @param callable(int, int): void|null $progress
     *
     * @return array<string, string>
     */
    private function translateMissing(string $locale, array $missing, ?callable $progress): array
    {
        $total = \count($missing);
        $done = 0;
        $result = [];

        foreach ($this->buildBatches($missing) as $batch) {
            $decoded = $this->requestTranslations($locale, $batch);
            if (null === $decoded) {
                throw new \RuntimeException('AI translation service unavailable.');
            }

            $retry = [];
            foreach ($batch as $key => $source) {
                $candidate = $decoded[$key] ?? null;
                if (\is_string($candidate) && '' !== trim($candidate) && $this->tokensMatch($source, $candidate)) {
                    $result[$key] = $candidate;
                } else {
                    $retry[$key] = $source;
                }
            }

            if ([] !== $retry) {
                foreach (array_chunk($retry, 10, true) as $chunk) {
                    $retryDecoded = $this->requestTranslations($locale, $chunk);
                    foreach ($chunk as $key => $source) {
                        $candidate = $retryDecoded[$key] ?? null;
                        if (\is_string($candidate) && '' !== trim($candidate) && $this->tokensMatch($source, $candidate)) {
                            $result[$key] = $candidate;
                        } else {
                            // 保底使用英文原文，保证语言包完整、不回落成中文
                            // Fall back to the English source so the pack stays complete.
                            $result[$key] = $source;
                        }
                    }
                }
            }

            $done += \count($batch);
            if (null !== $progress) {
                $progress($done, $total);
            }
        }

        return $result;
    }

    /**
     * @param array<string, string> $batch
     *
     * @return array<string, mixed>|null
     */
    private function requestTranslations(string $locale, array $batch): ?array
    {
        $language = $locale;
        try {
            $language = (string) Locales::getName($locale, 'en') ?: $locale;
        } catch (\Throwable) {
        }

        $system = 'You are a professional software localization translator. '
            .'Translate the values of the input JSON object into '.$language.' (locale '.$locale.'). '
            .'The input values may be English or Chinese UI strings; translate every value into '.$language.'. '
            .'Return ONLY a valid JSON object with exactly the same keys as the input object. '
            .'Do not translate or modify the keys. Preserve placeholders such as %count%, {name}, {{ name }}, '
            .'HTML tags, punctuation, newlines and Symfony plural segments separated by |. '
            .'Do not wrap the JSON in markdown fences and do not add explanations.';

        $messages = [
            ['role' => 'system', 'content' => $system],
            ['role' => 'user', 'content' => (string) json_encode($batch, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)],
        ];

        $lastError = null;
        foreach (['lightweight', 'general'] as $roleCode) {
            try {
                $response = $this->router->chatByRole($roleCode, $messages, [
                    'temperature' => 0.1,
                    'maxTokens' => 4096,
                    'timeout' => 120,
                    'retry' => 1,
                ]);
                $decoded = $this->extractJson($response->content);
                if (\is_array($decoded)) {
                    return $decoded;
                }
                $lastError = 'response is not valid JSON';
            } catch (\Throwable $e) {
                $lastError = $e->getMessage();
            }
        }

        $this->logger->warning('Language pack batch translation failed', [
            'locale' => $locale,
            'keys' => \count($batch),
            'error' => $lastError,
        ]);

        return null;
    }

    /**
     * @param array<string, string> $messages
     *
     * @return array<int, array<string, string>>
     */
    private function buildBatches(array $messages): array
    {
        $batches = [];
        $current = [];
        $chars = 0;

        foreach ($messages as $key => $value) {
            $size = \strlen($key) + \strlen($value) + 10;
            if ([] !== $current && (\count($current) >= self::BATCH_MAX_KEYS || $chars + $size > self::BATCH_MAX_CHARS)) {
                $batches[] = $current;
                $current = [];
                $chars = 0;
            }
            $current[$key] = $value;
            $chars += $size;
        }
        if ([] !== $current) {
            $batches[] = $current;
        }

        return $batches;
    }

    /**
     * @return array<string, string>
     */
    private function baseMessages(): array
    {
        $en = $this->loadFlattened('messages.en.yaml');
        $zh = $this->loadFlattened('messages.zh_CN.yaml');

        // 英文为源；仅在中文文件中存在的键也补进来 / English source, plus zh-only keys
        foreach ($zh as $key => $value) {
            if (!\array_key_exists($key, $en)) {
                $en[$key] = $value;
            }
        }

        return $en;
    }

    /**
     * @return array<string, string>
     */
    private function loadFlattened(string $filename): array
    {
        $path = rtrim($this->projectDir, '/').'/translations/'.$filename;
        if (!is_file($path)) {
            return [];
        }
        try {
            $parsed = Yaml::parseFile($path);
        } catch (\Throwable $e) {
            $this->logger->warning('Failed to parse translation file', ['file' => $path, 'error' => $e->getMessage()]);

            return [];
        }

        return \is_array($parsed) ? $this->flatten($parsed) : [];
    }

    /**
     * @param array<string, mixed> $data
     *
     * @return array<string, string>
     */
    private function flatten(array $data, string $prefix = ''): array
    {
        $out = [];
        foreach ($data as $key => $value) {
            $full = '' === $prefix ? (string) $key : $prefix.'.'.$key;
            if (\is_array($value)) {
                $out += $this->flatten($value, $full);
            } else {
                $out[$full] = (string) $value;
            }
        }

        return $out;
    }

    /**
     * @return string[]
     */
    private function existingPackLocales(): array
    {
        $locales = [];
        foreach (glob($this->projectDir.'/translations/messages.*.yaml') ?: [] as $file) {
            if (preg_match('/^messages\.([A-Za-z]{2,3}(?:_[A-Za-z0-9]+)?)\.yaml$/', basename($file), $matches)) {
                $locales[] = $matches[1];
            }
        }

        return $locales;
    }

    /** @param string[] $existingLocales */
    private function isCoveredByBaseLanguage(string $locale, array $existingLocales): bool
    {
        $base = strtolower(explode('_', $locale)[0]);
        foreach ($existingLocales as $existing) {
            if ($existing === $locale) {
                return true;
            }
            if (strtolower(explode('_', $existing)[0]) === $base) {
                return true;
            }
        }

        return false;
    }

    /**
     * 校验占位符是否保留 / ensure placeholders survive translation.
     */
    private function tokensMatch(string $source, string $target): bool
    {
        $extract = static function (string $text): array {
            preg_match_all('/%[A-Za-z0-9_]+%|\{\{[^}]+\}\}|\{[A-Za-z0-9_]+\}/', $text, $matches);
            $tokens = $matches[0] ?? [];
            sort($tokens);

            return $tokens;
        };

        return $extract($source) === $extract($target);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function extractJson(string $text): ?array
    {
        $text = trim($text);
        $text = (string) preg_replace('/^```(?:json)?\s*/i', '', $text);
        $text = (string) preg_replace('/\s*```$/', '', $text);
        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if (false === $start || false === $end || $end <= $start) {
            return null;
        }
        $decoded = json_decode(substr($text, $start, $end - $start + 1), true);

        return \is_array($decoded) ? $decoded : null;
    }

    private function normalizeLocaleCode(string $locale): string
    {
        $locale = trim(str_replace('-', '_', $locale));
        if ('' === $locale || \strlen($locale) > 20 || !preg_match('/^[A-Za-z]{2,3}(?:_[A-Za-z0-9]+)?$/', $locale)) {
            return '';
        }
        $parts = explode('_', $locale);
        $parts[0] = strtolower($parts[0]);
        for ($i = 1, $count = \count($parts); $i < $count; $i++) {
            if (preg_match('/^[A-Za-z]{2}$/', $parts[$i])) {
                $parts[$i] = strtoupper($parts[$i]);
            } else {
                $parts[$i] = ucfirst(strtolower($parts[$i]));
            }
        }

        return implode('_', $parts);
    }

    /**
     * @param array<string, string> $messages
     */
    private function writePack(string $locale, array $messages): void
    {
        $dir = rtrim($this->projectDir, '/').'/translations';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $yaml = Yaml::dump($messages, 4, 2, Yaml::DUMP_MULTI_LINE_LITERAL_BLOCK);
        $content = "# Auto-translated language pack ({$locale})\n".$yaml;
        file_put_contents($this->packPath($locale), $content, LOCK_EX);
    }
}
