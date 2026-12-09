<?php

namespace App\Controller\Api\Admin\Platform;

use App\Controller\Api\ApiResponse;
use App\Service\Platform\Llm\LlmException;
use App\Service\Platform\Llm\LlmRouter;
use App\Service\Utils\SvgAudit;
use App\Service\Utils\SvgSanitizer;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 表单设计器「文字图形」AI 接口 / AI endpoint for text-graphic controls.
 *
 * 根据用户描述生成或修改装饰用 SVG。文字由画布控件单独叠加，AI 只负责图形本身。
 * Generates or edits decorative SVG. The editable text is rendered by the widget,
 * so the model only returns the artwork.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/platform/view/graphic')]
class ViewGraphicApiController extends AbstractController
{
    #[Route('/ai', name: 'api_platform_view_graphic_ai', methods: ['POST'])]
    public function ai(Request $request, LlmRouter $router, SvgSanitizer $sanitizer, SvgAudit $audit): ApiResponse
    {
        $payload = json_decode((string) $request->getContent(), true);
        if (!\is_array($payload)) {
            return ApiResponse::error('', 400, 'formGraphic.aiFailed');
        }

        $prompt = trim((string) ($payload['prompt'] ?? ''));
        if ('' === $prompt) {
            return ApiResponse::error('', 400, 'formGraphic.aiPromptRequired');
        }
        if (\strlen($prompt) > 2000) {
            $prompt = substr($prompt, 0, 2000);
        }

        $kind = trim((string) ($payload['kind'] ?? 'custom'));
        $text = trim((string) ($payload['text'] ?? ''));
        $currentSvg = (string) ($payload['svg'] ?? '');
        if ('' !== $currentSvg) {
            $currentSvg = (string) $sanitizer->sanitize($currentSvg);
        }

        $system = "你是表单设计器里的 SVG 图形设计师。请严格遵循下面的图形设计规范。\n\n" . $this->loadSkill();

        $user = json_encode([
            'kind' => $kind,
            'instruction' => $prompt,
            'text' => $text,
            'currentSvg' => $currentSvg,
        ], JSON_UNESCAPED_UNICODE);

        $raw = $this->requestSvg($router, $system, (string) $user);
        if (null === $raw) {
            return ApiResponse::error('', 500, 'formGraphic.aiFailed');
        }

        $clean = $sanitizer->sanitize($raw);
        if (null === $clean) {
            return ApiResponse::error('', 500, 'formGraphic.aiInvalid');
        }

        $report = $audit->audit($clean);
        $repairs = 0;

        // 审计不合格时最多自动修复 2 轮，保留分数更高的结果。
        // Up to two automatic repair rounds; keep the highest-scoring result.
        while ($report['needsRepair'] && $repairs < 2) {
            ++$repairs;
            $repairUser = json_encode([
                'instruction' => $prompt,
                'kind' => $kind,
                'text' => $text,
                'currentSvg' => $clean,
                'auditIssues' => $report['issues'],
                'task' => 'Fix the audit issues in currentSvg. Return a corrected <svg> only, keep the requested subject and viewBox.',
            ], JSON_UNESCAPED_UNICODE);

            $repaired = $this->requestSvg($router, $system, (string) $repairUser);
            if (null === $repaired) {
                break;
            }
            $repairedClean = $sanitizer->sanitize($repaired);
            if (null === $repairedClean) {
                break;
            }
            $repairedReport = $audit->audit($repairedClean);
            if ($repairedReport['score'] <= $report['score']) {
                break;
            }
            $clean = $repairedClean;
            $report = $repairedReport;
            if ($report['score'] >= 90) {
                break;
            }
        }

        return ApiResponse::success(json_encode([
            'svg' => $clean,
            'audit' => $report,
            'repairs' => $repairs,
        ]));
    }

    #[Route('/refine', name: 'api_platform_view_graphic_refine', methods: ['POST'])]
    public function refine(Request $request, LlmRouter $router, SvgSanitizer $sanitizer, SvgAudit $audit): ApiResponse
    {
        $payload = json_decode((string) $request->getContent(), true);
        if (!\is_array($payload)) {
            return ApiResponse::error('', 400, 'formGraphic.aiFailed');
        }

        $prompt = trim((string) ($payload['prompt'] ?? ''));
        $svg = (string) ($payload['svg'] ?? '');
        $image = (string) ($payload['image'] ?? '');

        if ('' === $svg || '' === $image) {
            return ApiResponse::error('', 400, 'formGraphic.aiFailed');
        }
        if (\strlen($image) > 4500000 || !preg_match('#^data:image/(png|jpeg|webp);base64,#i', $image)) {
            return ApiResponse::error('', 400, 'formGraphic.aiFailed');
        }

        $clean = $sanitizer->sanitize($svg);
        if (null === $clean) {
            return ApiResponse::error('', 400, 'formGraphic.aiInvalid');
        }

        $critique = $this->visionCritique($router, $image, $prompt);
        if (null === $critique) {
            return ApiResponse::success(json_encode([
                'svg' => $clean,
                'critique' => null,
                'repaired' => false,
                'skipped' => 'vision_unavailable',
            ]));
        }

        $score = (int) ($critique['score'] ?? 100);
        $matches = (bool) ($critique['matches'] ?? true);
        $issues = \is_array($critique['issues'] ?? null) ? $critique['issues'] : [];
        if ($matches && $score >= 80 && [] === $issues) {
            return ApiResponse::success(json_encode([
                'svg' => $clean,
                'critique' => $critique,
                'repaired' => false,
            ]));
        }

        $system = "你是表单设计器里的 SVG 图形修复师。请根据视觉评审意见修正图形，并严格遵循下面的设计规范。\n\n" . $this->loadSkill();
        $repairUser = json_encode([
            'instruction' => $prompt,
            'currentSvg' => $clean,
            'visualCritique' => $critique,
            'task' => 'Fix only the visual issues in currentSvg. Keep the same subject and viewBox. Return one corrected <svg> only.',
        ], JSON_UNESCAPED_UNICODE);

        $repaired = $this->requestSvg($router, $system, (string) $repairUser);
        if (null === $repaired) {
            return ApiResponse::success(json_encode([
                'svg' => $clean,
                'critique' => $critique,
                'repaired' => false,
            ]));
        }

        $repairedClean = $sanitizer->sanitize($repaired);
        if (null === $repairedClean) {
            return ApiResponse::success(json_encode([
                'svg' => $clean,
                'critique' => $critique,
                'repaired' => false,
            ]));
        }

        $report = $audit->audit($repairedClean);

        return ApiResponse::success(json_encode([
            'svg' => $repairedClean,
            'critique' => $critique,
            'repaired' => true,
            'audit' => $report,
        ]));
    }

    /** 调用 vision 角色评审渲染图 / ask the vision role to review the rendered graphic. */
    private function visionCritique(LlmRouter $router, string $image, string $prompt): ?array
    {
        $text = '你是资深徽章/标签/印章设计师。请评审这张用于表单的装饰图形。'
            .'文字由系统单独叠加，评审时忽略缺少文字。'
            .'重点判断：是否像用户要求的物体、轮廓是否清晰、是否居中对称、边框/圆环层次、立体感、小尺寸下是否可辨认、是否只是平铺色块。'
            .'用户要求：' . ($prompt !== '' ? $prompt : '（未提供）')
            .'\n只返回一个 JSON 对象：{"matches": true|false, "score": 0-100, "issues": ["具体视觉问题"], "suggestions": ["修改建议"]}。不要输出其他内容。';

        try {
            $response = $router->chatByRole('vision', [
                ['role' => 'user', 'content' => [
                    ['type' => 'text', 'text' => $text],
                    ['type' => 'image_url', 'image_url' => ['url' => $image]],
                ]],
            ], ['maxTokens' => 800, 'temperature' => 0.2]);
        } catch (LlmException) {
            return null;
        } catch (\Throwable) {
            return null;
        }

        $parsed = $this->extractJsonObject(trim((string) $response->content));

        return [] === $parsed ? null : $parsed;
    }

    /**
     * 提取首个 JSON 对象 / extract the first JSON object.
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

    /** 读取本地 SVG 设计规范 / load the local SVG design skill. */
    private function loadSkill(): string
    {
        try {
            $projectDir = (string) $this->getParameter('kernel.project_dir');
        } catch (\Throwable) {
            $projectDir = '';
        }
        $file = $projectDir . '/config/ai/svg-graphic-skill.md';
        if ($projectDir !== '' && is_file($file)) {
            $content = file_get_contents($file);
            if (\is_string($content) && trim($content) !== '') {
                return $content;
            }
        }

        return 'Design a decorative inline SVG (no text) for a form badge/tag/seal/stamp. '
            . 'Use currentColor, a sensible viewBox, no scripts or external references, and keep it simple. '
            . 'Return only one <svg> element.';
    }

    /** 请求一次 SVG 生成 / one SVG generation request. */
    private function requestSvg(LlmRouter $router, string $system, string $user): ?string
    {
        try {
            $response = $router->chatByRole('lightweight', [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => $user],
            ], ['temperature' => 0.35]);
        } catch (LlmException) {
            return null;
        } catch (\Throwable) {
            return null;
        }

        return $this->extractSvg(trim((string) $response->content));
    }

    /** 从模型输出中提取 SVG / extract the SVG markup from the model output. */
    private function extractSvg(string $text): ?string
    {
        // 优先取代码块 / prefer a fenced code block
        if (preg_match('/```(?:svg|xml|html)?\s*(<svg[\s\S]*?<\/svg>)\s*```/i', $text, $m)) {
            return $m[1];
        }
        if (preg_match('/(<svg[\s\S]*?<\/svg>)/i', $text, $m)) {
            return $m[1];
        }

        return null;
    }
}
