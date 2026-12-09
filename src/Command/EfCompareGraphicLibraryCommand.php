<?php

namespace App\Command;

use App\Service\Platform\Llm\LlmException;
use App\Service\Platform\Llm\LlmRouter;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * 用 vision 角色对比图形库改进前后 / Compare graphic-library before/after with the vision role.
 *
 * 一次性开发工具：用 rsvg-convert 渲染前后两张 PNG，再让 vision 角色评分并判断哪个更好。
 * 结果写入 var/graphic-improvements/comparisons.json。
 */
#[AsCommand(
    name: 'ef:graphic:compare',
    description: 'Compare original and improved graphic presets with the vision role',
)]
class EfCompareGraphicLibraryCommand extends Command
{
    public function __construct(
        private readonly LlmRouter $router,
        #[Autowire('%kernel.project_dir%')] private readonly string $projectDir,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('only', null, InputOption::VALUE_REQUIRED, '只对比指定 id（逗号分隔）')
            ->addOption('limit', null, InputOption::VALUE_REQUIRED, '最多对比多少个')
            ->addOption('force', null, InputOption::VALUE_NONE, '覆盖已有结果');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $base = $this->projectDir . '/var/graphic-improvements';
        $renderDir = $base . '/render';
        if (!is_dir($renderDir)) {
            mkdir($renderDir, 0775, true);
        }
        $comparisonFile = $base . '/comparisons.json';
        $comparisons = is_file($comparisonFile) ? json_decode((string) file_get_contents($comparisonFile), true) : [];
        if (!\is_array($comparisons)) {
            $comparisons = [];
        }

        $only = trim((string) $input->getOption('only'));
        $onlyIds = '' !== $only ? array_flip(array_map('trim', explode(',', $only))) : null;
        $limit = (int) $input->getOption('limit');
        $force = (bool) $input->getOption('force');
        $processed = 0;
        $betterAfter = [];

        foreach (glob($base . '/*.json') as $file) {
            $id = basename($file, '.json');
            if (\in_array($id, ['comparisons', 'graphic-library'], true)) {
                continue;
            }
            if (null !== $onlyIds && !isset($onlyIds[$id])) {
                continue;
            }
            if ($limit > 0 && $processed >= $limit) {
                break;
            }
            if (!$force && isset($comparisons[$id])) {
                $io->writeln("skip {$id} (compared)");
                continue;
            }

            $res = json_decode((string) file_get_contents($file), true);
            if (!\is_array($res) || empty($res['candidate']) || empty($res['original'])) {
                continue;
            }

            $beforePng = $this->render($renderDir, $id . '-before', (string) $res['original']);
            $afterPng = $this->render($renderDir, $id . '-after', (string) $res['candidate']);
            if (null === $beforePng || null === $afterPng) {
                $io->warning("{$id}: render failed");
                continue;
            }

            ++$processed;
            $io->writeln("compare {$id} …");

            $prompt = 'You are comparing two versions of a decorative graphic for a form badge/tag/seal. '
                .'The editable text is overlaid by the app, so ignore missing text. '
                .'Image 1 is the current preset; image 2 is the proposed revision. '
                .'Judge which one looks more like a real physical badge/tag/seal, with a clearer silhouette, '
                .'better symmetry/centring, richer border/ring/depth, and better readability at small sizes. '
                .'Return ONLY a JSON object: {"before": 0-100, "after": 0-100, "better": "before"|"after"|"tie", "reasons": ["short concrete reason"]}.';

            try {
                $response = $this->router->chatByRole('vision', [
                    ['role' => 'user', 'content' => [
                        ['type' => 'text', 'text' => $prompt],
                        ['type' => 'image_url', 'image_url' => ['url' => 'data:image/png;base64,' . base64_encode((string) file_get_contents($beforePng))]],
                        ['type' => 'image_url', 'image_url' => ['url' => 'data:image/png;base64,' . base64_encode((string) file_get_contents($afterPng))]],
                    ]],
                ], ['maxTokens' => 600, 'temperature' => 0.1]);
            } catch (LlmException $e) {
                $io->warning("{$id}: " . $e->getMessage());
                continue;
            } catch (\Throwable $e) {
                $io->warning("{$id}: " . $e->getMessage());
                continue;
            }

            $parsed = $this->extractJsonObject(trim((string) $response->content));
            if ([] === $parsed) {
                $io->warning("{$id}: non-JSON vision response");
                continue;
            }
            $comparisons[$id] = $parsed;
            file_put_contents($comparisonFile, json_encode($comparisons, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

            $better = (string) ($parsed['better'] ?? '');
            $io->writeln(sprintf('  before %s / after %s / %s', $parsed['before'] ?? '?', $parsed['after'] ?? '?', $better));
            if ('after' === $better) {
                $betterAfter[] = $id;
            }
            usleep(300000);
        }

        $io->success(sprintf('compared %d; after better: %d (%s)', $processed, \count($betterAfter), implode(', ', $betterAfter)));

        return Command::SUCCESS;
    }

    private function render(string $dir, string $name, string $svg): ?string
    {
        $svg = preg_replace('/<svg\b/', '<svg color="#334155"', $svg, 1) ?? $svg;
        $svgFile = $dir . '/' . $name . '.svg';
        $pngFile = $dir . '/' . $name . '.png';
        file_put_contents($svgFile, $svg);

        $cmd = 'rsvg-convert -w 360 --background-color=' . escapeshellarg('#eef2f7') . ' '
            . escapeshellarg($svgFile) . ' -o ' . escapeshellarg($pngFile) . ' 2>&1';
        exec($cmd, $out, $code);

        return 0 === $code && is_file($pngFile) && filesize($pngFile) > 0 ? $pngFile : null;
    }

    /** @return array<string, mixed> */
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
