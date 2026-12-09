<?php

namespace App\Command;

use App\Service\Platform\Llm\LlmException;
use App\Service\Platform\Llm\LlmRouter;
use App\Service\Utils\SvgAudit;
use App\Service\Utils\SvgSanitizer;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * 用 SVG Skill 逐条改进图形库 / Improve the graphic library presets with the SVG skill.
 *
 * 结果写入 var/graphic-improvements/<id>.json（原图、候选图、审计报告），
 * 不直接修改前端库，便于先对比再采用。
 */
#[AsCommand(
    name: 'ef:graphic:improve',
    description: 'Improve text-graphic library presets with the SVG design skill',
)]
class EfImproveGraphicLibraryCommand extends Command
{
    public function __construct(
        private readonly LlmRouter $router,
        private readonly SvgSanitizer $sanitizer,
        private readonly SvgAudit $audit,
        #[Autowire('%kernel.project_dir%')] private readonly string $projectDir,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('only', null, InputOption::VALUE_REQUIRED, '只处理指定 id（逗号分隔）')
            ->addOption('limit', null, InputOption::VALUE_REQUIRED, '最多处理多少个')
            ->addOption('force', null, InputOption::VALUE_NONE, '覆盖已有结果');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $libraryFile = $this->projectDir . '/var/graphic-library.json';
        if (!is_file($libraryFile)) {
            $io->error('Missing var/graphic-library.json');

            return Command::FAILURE;
        }
        $entries = json_decode((string) file_get_contents($libraryFile), true);
        if (!\is_array($entries)) {
            $io->error('Invalid var/graphic-library.json');

            return Command::FAILURE;
        }

        $only = trim((string) $input->getOption('only'));
        $onlyIds = '' !== $only ? array_flip(array_map('trim', explode(',', $only))) : null;
        $limit = (int) $input->getOption('limit');
        $force = (bool) $input->getOption('force');

        $outDir = $this->projectDir . '/var/graphic-improvements';
        if (!is_dir($outDir)) {
            mkdir($outDir, 0775, true);
        }

        $skill = $this->loadSkill();
        $system = "你是资深 SVG 图形设计师。请在保持图形身份的前提下改进现有预设。\n\n" . $skill
            . "\n\n## 本次任务\n"
            . "输入是图形库里一个已经存在的装饰图形。请改进它的造型、比例、层次和真实感，"
            . "但保持它的类型（徽章/绶带/吊牌/印章/图章/标签等）、viewBox 和整体轮廓。"
            . "使用 currentColor 作为主色，保留原有的白色纸面/细节策略；不要添加文字。"
            . "只返回一个 <svg>…</svg>，不要 Markdown、不要解释。";

        $processed = 0;
        $succeeded = 0;
        $improved = 0;

        foreach ($entries as $entry) {
            $id = (string) ($entry['id'] ?? '');
            if ('' === $id) {
                continue;
            }
            if (null !== $onlyIds && !isset($onlyIds[$id])) {
                continue;
            }
            if ($limit > 0 && $processed >= $limit) {
                break;
            }

            $resultFile = $outDir . '/' . $id . '.json';
            if (!$force && is_file($resultFile)) {
                $io->writeln("skip {$id} (exists)");
                continue;
            }

            ++$processed;
            $io->writeln("improve {$id} …");

            $original = (string) ($entry['svg'] ?? '');
            $originalReport = $this->audit->audit($this->sanitizer->sanitize($original) ?? $original);

            $prompt = json_encode([
                'id' => $id,
                'name' => (string) ($entry['nameKey'] ?? $id),
                'defaultText' => (string) ($entry['defaultText'] ?? ''),
                'currentSvg' => $original,
                'task' => 'Improve this preset; keep its identity, viewBox and silhouette. Return one SVG only.',
            ], JSON_UNESCAPED_UNICODE);

            $result = [
                'id' => $id,
                'no' => $entry['no'] ?? null,
                'original' => $original,
                'candidate' => null,
                'originalAudit' => $originalReport,
                'audit' => null,
                'rounds' => 0,
                'error' => null,
            ];

            try {
                $raw = $this->requestSvg($system, (string) $prompt);
                if (null === $raw) {
                    throw new \RuntimeException('no SVG returned');
                }
                $clean = $this->sanitizer->sanitize($raw);
                if (null === $clean) {
                    throw new \RuntimeException('candidate failed sanitization');
                }

                $report = $this->audit->audit($clean);
                $rounds = 0;

                while ($report['needsRepair'] && $rounds < 2) {
                    ++$rounds;
                    $repairPrompt = json_encode([
                        'id' => $id,
                        'currentSvg' => $clean,
                        'auditIssues' => $report['issues'],
                        'task' => 'Fix the audit issues. Keep the same subject, viewBox and silhouette. Return one SVG only.',
                    ], JSON_UNESCAPED_UNICODE);
                    $repaired = $this->requestSvg($system, (string) $repairPrompt);
                    if (null === $repaired) {
                        break;
                    }
                    $repairedClean = $this->sanitizer->sanitize($repaired);
                    if (null === $repairedClean) {
                        break;
                    }
                    $repairedReport = $this->audit->audit($repairedClean);
                    if ($repairedReport['score'] <= $report['score']) {
                        break;
                    }
                    $clean = $repairedClean;
                    $report = $repairedReport;
                    if ($report['score'] >= 90) {
                        break;
                    }
                }

                $result['candidate'] = $clean;
                $result['audit'] = $report;
                $result['rounds'] = $rounds;
                ++$succeeded;
                if ($report['score'] > $originalReport['score']) {
                    ++$improved;
                }
                $io->writeln(sprintf('  score %d → %d, rounds %d', $originalReport['score'], $report['score'], $rounds));
            } catch (LlmException $e) {
                $result['error'] = 'LLM: ' . $e->getMessage();
                $io->warning("{$id}: " . $result['error']);
            } catch (\Throwable $e) {
                $result['error'] = $e->getMessage();
                $io->warning("{$id}: " . $result['error']);
            }

            file_put_contents(
                $resultFile,
                json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            );
            usleep(300000);
        }

        $io->success(sprintf('processed %d, succeeded %d, score improved %d', $processed, $succeeded, $improved));

        return Command::SUCCESS;
    }

    private function loadSkill(): string
    {
        $file = $this->projectDir . '/config/ai/svg-graphic-skill.md';
        if (is_file($file)) {
            $content = file_get_contents($file);
            if (\is_string($content) && trim($content) !== '') {
                return $content;
            }
        }

        return 'Design a decorative inline SVG for a form badge/tag/seal/stamp. Use currentColor, keep it simple, return only one <svg>.';
    }

    private function requestSvg(string $system, string $user): ?string
    {
        $response = $this->router->chatByRole('lightweight', [
            ['role' => 'system', 'content' => $system],
            ['role' => 'user', 'content' => $user],
        ], ['temperature' => 0.35]);

        return $this->extractSvg(trim((string) $response->content));
    }

    private function extractSvg(string $text): ?string
    {
        if (preg_match('/```(?:svg|xml|html)?\s*(<svg[\s\S]*?<\/svg>)\s*```/i', $text, $m)) {
            return $m[1];
        }
        if (preg_match('/(<svg[\s\S]*?<\/svg>)/i', $text, $m)) {
            return $m[1];
        }

        return null;
    }
}
