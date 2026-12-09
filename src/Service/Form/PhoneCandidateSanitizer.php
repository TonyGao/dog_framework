<?php

namespace App\Service\Form;

/**
 * 电话候选规则清洗 / phone candidate rule sanitizer.
 *
 * 面板会把 AI 生成的候选规则以 JSON 存在 `data-phone-candidates`，保存时统一过滤：
 * 只保留可编译的正则，去重并按最新优先截断到 5 条。
 * Filters the candidates stored on the canvas: only compilable regexes, deduplicated,
 * newest first, capped at five.
 */
class PhoneCandidateSanitizer
{
    public function __construct(private readonly PhoneRuleSanitizer $regexSanitizer) {}

    /**
     * @return array<int, array{regex: string, explanation?: string, prompt?: string, createdAt?: string}>
     */
    public function normalize(?string $json): array
    {
        if (null === $json || '' === trim($json)) {
            return [];
        }

        $items = json_decode($json, true);

        return \is_array($items) ? $this->fromArray($items) : [];
    }

    /**
     * @param array<int|string, mixed> $items
     * @return array<int, array{regex: string, explanation?: string, prompt?: string, createdAt?: string}>
     */
    public function fromArray(array $items): array
    {
        $result = [];
        $seen = [];

        foreach ($items as $item) {
            if (!\is_array($item)) {
                continue;
            }
            $regex = $this->regexSanitizer->normalize((string) ($item['regex'] ?? ''));
            if (null === $regex || isset($seen[$regex])) {
                continue;
            }
            $seen[$regex] = true;

            $candidate = ['regex' => $regex];
            $explanation = trim((string) ($item['explanation'] ?? ''));
            if ('' !== $explanation) {
                $candidate['explanation'] = mb_substr($explanation, 0, 300);
            }
            $prompt = trim((string) ($item['prompt'] ?? ''));
            if ('' !== $prompt) {
                $candidate['prompt'] = mb_substr($prompt, 0, 500);
            }
            $createdAt = trim((string) ($item['createdAt'] ?? ''));
            if ('' !== $createdAt) {
                $candidate['createdAt'] = mb_substr($createdAt, 0, 32);
            }

            $result[] = $candidate;
            if (\count($result) >= 5) {
                break;
            }
        }

        return $result;
    }
}
