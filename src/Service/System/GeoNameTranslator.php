<?php

namespace App\Service\System;

use App\Service\Platform\Llm\LlmRouter;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Intl\Locales;

/**
 * 一级行政区名称 AI 翻译 / AI translation of first-level administrative division names.
 *
 * 内置 country_regions.json 只有 CLDR 英文标签；按语言生成 translations/geo/regions.<locale>.json，
 * 供 CountryRegionOptions::regions() 按当前语言输出省/州名称。
 * The bundled country_regions.json only carries CLDR English labels; generates
 * translations/geo/regions.<locale>.json so regions render in the active language.
 */
class GeoNameTranslator
{
    private const BATCH_MAX_KEYS = 80;
    private const BATCH_MAX_CHARS = 4000;

    public function __construct(
        private readonly LlmRouter $router,
        private readonly LoggerInterface $logger,
        #[Autowire('%kernel.project_dir%')]
        private readonly string $projectDir,
    ) {
    }

    public static function sourcePath(string $projectDir): string
    {
        return rtrim($projectDir, '/').'/src/Service/Form/Data/country_regions.json';
    }

    public function regionPackPath(string $locale): string
    {
        return rtrim($this->projectDir, '/').'/translations/geo/regions.'.$locale.'.json';
    }

    /**
     * 确保目标语言的一级行政区翻译文件存在 / ensure translated region names exist for a locale.
     *
     * @param callable(int, int): void|null $progress
     *
     * @return array{locale: string, status: string, keys: int, error: ?string}
     */
    public function ensureRegionPack(string $locale, ?callable $progress = null): array
    {
        $locale = $this->normalizeLocaleCode($locale);
        if ('' === $locale) {
            return ['locale' => '', 'status' => 'invalid', 'keys' => 0, 'error' => null];
        }

        $baseLanguage = strtolower(explode('_', $locale)[0]);
        // 英文即内置原始标签 / English is the built-in source
        if ('en' === $baseLanguage) {
            return ['locale' => $locale, 'status' => 'exists', 'keys' => 0, 'error' => null];
        }

        $existingLocales = $this->existingPackLocales();
        if (!\in_array($locale, $existingLocales, true) && $this->coveredByBaseLanguage($locale, $existingLocales)) {
            return ['locale' => $locale, 'status' => 'exists', 'keys' => 0, 'error' => null];
        }

        $source = $this->loadSource();
        if ([] === $source) {
            return ['locale' => $locale, 'status' => 'failed', 'keys' => 0, 'error' => 'empty region source'];
        }

        $existing = $this->loadFlat($this->regionPackPath($locale));
        $missing = array_diff_key($source, $existing);
        if ([] === $missing) {
            return ['locale' => $locale, 'status' => 'exists', 'keys' => \count($existing), 'error' => null];
        }

        try {
            $translated = $this->translateMissing($locale, $missing, $progress);
        } catch (\Throwable $e) {
            $this->logger->warning('Region pack translation failed', [
                'locale' => $locale,
                'error' => $e->getMessage(),
            ]);

            return ['locale' => $locale, 'status' => 'failed', 'keys' => \count($existing), 'error' => $e->getMessage()];
        }

        $merged = $existing + $translated;
        $ordered = [];
        foreach ($source as $key => $sourceValue) {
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
                if (\is_string($candidate) && '' !== trim($candidate)) {
                    $result[$key] = trim($candidate);
                } else {
                    $retry[$key] = $source;
                }
            }

            if ([] !== $retry) {
                foreach (array_chunk($retry, 20, true) as $chunk) {
                    $retryDecoded = $this->requestTranslations($locale, $chunk);
                    foreach ($chunk as $key => $source) {
                        $candidate = $retryDecoded[$key] ?? null;
                        $result[$key] = \is_string($candidate) && '' !== trim($candidate) ? trim($candidate) : $source;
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

        $system = 'You are a professional geography localizer. '
            .'The input is a JSON object mapping "COUNTRY-REGIONCODE" keys to first-level administrative division names '
            .'(states, provinces, regions) in English/CLDR. Translate every value into '.$language.' (locale '.$locale.'). '
            .'Use the standard established '.$language.' name/exonym when one exists; otherwise keep the official local name. '
            .'Return ONLY a valid JSON object with exactly the same keys as the input object. '
            .'Do not change the keys and do not add markdown fences or explanations.';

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

        $this->logger->warning('Region pack batch translation failed', [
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
    private function loadSource(): array
    {
        $raw = @file_get_contents(self::sourcePath($this->projectDir));
        $data = $raw !== false ? json_decode($raw, true) : null;
        if (!\is_array($data)) {
            return [];
        }

        $flat = [];
        foreach ($data as $country => $regions) {
            if (!\is_array($regions)) {
                continue;
            }
            foreach ($regions as $code => $label) {
                $flat[strtoupper((string) $country).'-'.strtoupper((string) $code)] = (string) $label;
            }
        }

        return $flat;
    }

    /**
     * @return array<string, string>
     */
    private function loadFlat(string $path): array
    {
        if (!is_file($path)) {
            return [];
        }
        $raw = @file_get_contents($path);
        $data = $raw !== false ? json_decode($raw, true) : null;
        if (!\is_array($data)) {
            return [];
        }

        $out = [];
        foreach ($data as $key => $value) {
            if (\is_string($value) && '' !== $value) {
                $out[(string) $key] = $value;
            }
        }

        return $out;
    }

    /** @return string[] */
    private function existingPackLocales(): array
    {
        $locales = [];
        foreach (glob(rtrim($this->projectDir, '/').'/translations/geo/regions.*.json') ?: [] as $file) {
            if (preg_match('/^regions\.([A-Za-z]{2,3}(?:_[A-Za-z0-9]+)?)\.json$/', basename($file), $matches)) {
                $locales[] = $matches[1];
            }
        }

        return $locales;
    }

    /** @param string[] $existingLocales */
    private function coveredByBaseLanguage(string $locale, array $existingLocales): bool
    {
        $base = strtolower(explode('_', $locale)[0]);
        foreach ($existingLocales as $existing) {
            if ($existing === $locale || strtolower(explode('_', $existing)[0]) === $base) {
                return true;
            }
        }

        return false;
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
            $parts[$i] = preg_match('/^[A-Za-z]{2}$/', $parts[$i]) ? strtoupper($parts[$i]) : ucfirst(strtolower($parts[$i]));
        }

        return implode('_', $parts);
    }

    /**
     * @param array<string, string> $regions
     */
    private function writePack(string $locale, array $regions): void
    {
        $dir = rtrim($this->projectDir, '/').'/translations/geo';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $json = json_encode($regions, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
        if (false === $json) {
            throw new \RuntimeException('Failed to encode region pack JSON.');
        }
        file_put_contents($this->regionPackPath($locale), $json."\n", LOCK_EX);
    }
}
