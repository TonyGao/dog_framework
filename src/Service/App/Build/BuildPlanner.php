<?php

namespace App\Service\App\Build;

use App\Service\AI\Runtime\AiAssistant;

/**
 * 构建方案规划器 / Build plan planner.
 *
 * 调用大模型，把「应用上下文 + 用户需求」转换为结构化 BuildPlan（JSON）。
 * Turns "app context + user request" into a structured BuildPlan (JSON) via the LLM.
 */
final class BuildPlanner
{
    private string $promptPath;

    public function __construct(
        private readonly AiAssistant $ai,
    ) {
        $this->promptPath = __DIR__.'/../../AI/Runtime/app_build_plan_prompt.md';
    }

    /**
     * @throws \RuntimeException 模型返回无法解析 / when the model output cannot be parsed
     */
    public function plan(array $appContext, string $message, string $roleCode = 'general'): array
    {
        $system = (string) file_get_contents($this->promptPath);
        $system .= "\n\n## 应用上下文（JSON）\n".json_encode($appContext, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

        $result = $this->ai->chat($roleCode, $system, [], $message);

        return $this->parse((string) ($result['reply'] ?? ''));
    }

    public function parse(string $reply): array
    {
        $plan = json_decode($this->extractJson($reply), true);
        if (!\is_array($plan)) {
            throw new \RuntimeException('app.build.error.plan_parse_failed');
        }

        return $plan;
    }

    private function extractJson(string $text): string
    {
        $text = trim($text);

        if (preg_match('/```(?:json)?\s*(.+?)\s*```/s', $text, $m) === 1) {
            return $m[1];
        }

        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if ($start !== false && $end !== false && $end > $start) {
            return substr($text, $start, $end - $start + 1);
        }

        return $text;
    }
}
