<?php

namespace App\Controller\Api\Admin\Platform;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Service\Platform\Llm\LlmException;
use App\Service\Platform\Llm\LlmRouter;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 表单 AI 智能填充 / Form AI fill.
 *
 * 依据设计器配置的指令与当前表单值，调用 lightweight 角色给出字段建议值。
 * Suggests field values via the `lightweight` LLM role, based on the configured
 * instruction and current form values.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/platform/form')]
class FormAiFillApiController extends BaseController
{
    #[Route('/ai-fill', name: 'api_form_ai_fill', methods: ['POST'])]
    public function fill(Request $request, LlmRouter $router): ApiResponse
    {
        $payload = json_decode((string) $request->getContent(), true);
        if (!\is_array($payload)) {
            return ApiResponse::error('', 500, 'aiFill.invalidPayload');
        }

        $role = trim((string) ($payload['role'] ?? 'lightweight'));
        if ('' === $role) {
            $role = 'lightweight';
        }
        $prompt = trim((string) ($payload['prompt'] ?? ''));
        $fields = \is_array($payload['fields'] ?? null) ? $payload['fields'] : [];

        $system = '你是表单智能填写助手。根据用户的填写指令和已知字段值，为相关字段给出建议值。'
            .'只返回一个 JSON 对象，键为字段名、值为建议内容；不要输出任何解释或多余文本。';
        $user = json_encode([
            'instruction' => $prompt,
            'fields' => $fields,
        ], JSON_UNESCAPED_UNICODE);

        try {
            $response = $router->chatByRole($role, [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => (string) $user],
            ], ['temperature' => 0.2]);
        } catch (LlmException $e) {
            return ApiResponse::error('', 500, 'aiFill.failed');
        } catch (\Throwable $e) {
            return ApiResponse::error('', 500, 'aiFill.failed');
        }

        $content = trim($response->content);
        $values = $this->extractJsonObject($content);

        return ApiResponse::success(json_encode([
            'values' => $values,
            'raw' => $content,
        ]));
    }

    /**
     * 提取首个 JSON 对象 / extract the first JSON object from the model output.
     *
     * @return array<string, mixed>
     */
    private function extractJsonObject(string $text): array
    {
        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if (false === $start || false === $end || $end <= $start) {
            return [];
        }
        $decoded = json_decode(substr($text, $start, $end - $start + 1), true);

        return \is_array($decoded) ? $decoded : [];
    }
}
