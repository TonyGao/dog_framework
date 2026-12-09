<?php

namespace App\Service\Form;

use App\Service\Platform\Llm\LlmRouter;

/**
 * 由自然语言生成电话校验规则 / generate a phone rule from a natural-language description.
 *
 * 只在设计期调用一次，结果以正则存入字段配置；运行期不依赖 AI。
 * Runs at design time only; the resulting regex is stored on the field and runtime
 * validation never calls the model.
 */
class PhoneRuleSuggester
{
    public function __construct(
        private readonly LlmRouter $router,
        private readonly PhoneRuleSanitizer $sanitizer,
    ) {}

    /**
     * @return array{regex: string, explanation: string, examples: array<int, array{value: string, valid: bool}>}
     *
     * @throws \RuntimeException 失败或正则非法 / failure or invalid regex
     */
    public function suggest(string $instruction, ?string $locale = null): array
    {
        $system = '你是表单电话校验规则生成器。根据用户描述（可能指定国家/地区、号码类型或格式）生成一个 PCRE 正则。'
            .'只返回一个 JSON 对象：{"regex":"<正则主体>","explanation":"<中文/英文简述>","examples":[{"value":"<示例>","valid":true}]}。'
            .'要求：regex 不含分隔符和 ^ $ 锚点，兼容 PHP preg_match；不使用递归、反向引用、子例程或 (*VERB)；'
            .'示例至少 3 条（2 条有效、1 条无效），只输出 JSON，不要解释文字。';

        $user = json_encode([
            'instruction' => $instruction,
            'locale' => $locale,
        ], JSON_UNESCAPED_UNICODE);

        $response = $this->router->chatByRole('lightweight', [
            ['role' => 'system', 'content' => $system],
            ['role' => 'user', 'content' => (string) $user],
        ], ['temperature' => 0.1]);

        $content = trim($response->content);
        $decoded = $this->extractJson($content);
        if (null === $decoded || !isset($decoded['regex'])) {
            throw new \RuntimeException('phoneAi.failed');
        }

        $regex = $this->sanitizer->normalize((string) $decoded['regex']);
        if (null === $regex) {
            throw new \RuntimeException('phoneAi.invalidRegex');
        }

        $examples = [];
        foreach (\array_slice((array) ($decoded['examples'] ?? []), 0, 6) as $example) {
            if (!\is_array($example)) {
                continue;
            }
            $value = trim((string) ($example['value'] ?? ''));
            if ('' === $value || \strlen($value) > 40) {
                continue;
            }
            $examples[] = ['value' => $value, 'valid' => $this->sanitizer->matches($regex, $value)];
        }

        return [
            'regex' => $regex,
            'explanation' => trim((string) ($decoded['explanation'] ?? '')),
            'examples' => $examples,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function extractJson(string $text): ?array
    {
        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if (false === $start || false === $end || $end <= $start) {
            return null;
        }

        $decoded = json_decode(substr($text, $start, $end - $start + 1), true);

        return \is_array($decoded) ? $decoded : null;
    }
}
