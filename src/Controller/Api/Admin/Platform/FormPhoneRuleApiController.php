<?php

namespace App\Controller\Api\Admin\Platform;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Service\Form\PhoneRuleSuggester;
use App\Service\Platform\Llm\LlmException;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 电话校验规则 AI 生成 / AI-generated phone validation rule.
 *
 * 设计期接口：把自然语言描述转成正则，由设计器保存到字段配置；
 * 运行期只使用保存后的正则，不再调用模型。
 * Design-time endpoint: turns an instruction into a regex stored on the field;
 * runtime validation uses only the stored regex.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/platform/form')]
class FormPhoneRuleApiController extends BaseController
{
    #[Route('/phone-rule', name: 'api_form_phone_rule', methods: ['POST'])]
    public function suggest(Request $request, PhoneRuleSuggester $suggester): ApiResponse
    {
        $payload = json_decode((string) $request->getContent(), true);
        if (!\is_array($payload)) {
            return ApiResponse::error('', 400, 'phoneAi.invalidPayload');
        }

        $instruction = trim((string) ($payload['instruction'] ?? ''));
        if ('' === $instruction) {
            return ApiResponse::error('', 400, 'phoneAi.promptRequired');
        }
        if (\strlen($instruction) > 500) {
            $instruction = substr($instruction, 0, 500);
        }
        $locale = mb_substr(trim((string) ($payload['locale'] ?? '')), 0, 20);

        try {
            $result = $suggester->suggest($instruction, '' !== $locale ? $locale : null);
        } catch (LlmException) {
            return ApiResponse::error('', 500, 'phoneAi.failed');
        } catch (\RuntimeException $e) {
            $key = str_starts_with($e->getMessage(), 'phoneAi.') ? $e->getMessage() : 'phoneAi.failed';

            return ApiResponse::error('', 500, $key);
        } catch (\Throwable) {
            return ApiResponse::error('', 500, 'phoneAi.failed');
        }

        return ApiResponse::success(json_encode($result));
    }
}
