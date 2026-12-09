<?php

namespace App\Command;

use App\Entity\Organization\Position;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 清理重复岗位名称 / Remove duplicate position names.
 *
 * 同名岗位只保留一个（优先保留关联员工最多的那个），把员工与下级岗位改挂到保留项后删除其余记录。
 * Keeps one position per name (preferring the one with most employees), re-points employees and
 * child positions, then deletes the rest. Dry-run by default; pass --force to apply.
 */
#[AsCommand(name: 'ef:org:dedupe-positions', description: 'Remove duplicate position names and re-point employees')]
class EfDedupePositionsCommand extends Command
{
    public function __construct(private readonly EntityManagerInterface $em, private readonly string $projectDir)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('force', null, InputOption::VALUE_NONE, '实际删除重复岗位（默认只预览）/ apply the changes')
            ->addOption('backup', null, InputOption::VALUE_OPTIONAL, '备份文件路径 / backup file path', null);
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $conn = $this->em->getConnection();

        $rows = $conn->fetchAllAssociative(
            'SELECT id, name, department_id, level_id, parent_id, created_at
             FROM org_position ORDER BY created_at ASC NULLS LAST, id ASC'
        );
        $counts = [];
        foreach ($conn->fetchAllAssociative(
            'SELECT position_id, COUNT(*) AS c FROM org_employee WHERE position_id IS NOT NULL GROUP BY position_id'
        ) as $row) {
            $counts[(string) $row['position_id']] = (int) $row['c'];
        }

        $groups = [];
        foreach ($rows as $row) {
            $name = trim((string) $row['name']);
            if ($name === '') {
                continue;
            }
            $groups[$name][] = $row;
        }

        $duplicates = [];
        foreach ($groups as $name => $group) {
            if (\count($group) < 2) {
                continue;
            }
            usort($group, static function (array $a, array $b) use ($counts): int {
                $ca = $counts[(string) $a['id']] ?? 0;
                $cb = $counts[(string) $b['id']] ?? 0;
                if ($ca !== $cb) {
                    return $cb <=> $ca;
                }

                return strcmp((string) $a['created_at'], (string) $b['created_at']);
            });
            $keep = array_shift($group);
            $duplicates[$name] = ['keep' => $keep, 'drop' => $group];
        }

        if ($duplicates === []) {
            $io->success('没有重复岗位名称 / no duplicate position names');

            return Command::SUCCESS;
        }

        $totalDrop = 0;
        foreach ($duplicates as $name => $info) {
            $dropIds = array_column($info['drop'], 'id');
            $totalDrop += \count($dropIds);
            $io->writeln(sprintf(
                '<info>%s</info>：保留 %s（%d 人），删除 %d 条：%s',
                $name,
                $info['keep']['id'],
                $counts[(string) $info['keep']['id']] ?? 0,
                \count($dropIds),
                implode(', ', array_map(static fn (array $r) => $r['id'], $info['drop']))
            ));
        }

        $io->note(sprintf('共 %d 组、删除 %d 条重复岗位 / %d groups, %d positions to delete', \count($duplicates), $totalDrop, \count($duplicates), $totalDrop));

        if (!$input->getOption('force')) {
            $io->warning('这是预览；加 --force 才会执行 / dry run, pass --force to apply');

            return Command::SUCCESS;
        }

        $backupFile = (string) ($input->getOption('backup') ?: ($this->projectDir.'/var/data/position_dedupe_backup_'.date('Ymd_His').'.json'));
        $dir = \dirname($backupFile);
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        file_put_contents($backupFile, json_encode([
            'positions' => $rows,
            'employee_counts' => $counts,
            'duplicates' => array_map(static fn (array $i) => [
                'keep' => $i['keep']['id'],
                'drop' => array_column($i['drop'], 'id'),
            ], $duplicates),
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $io->writeln('备份 / backup: '.$backupFile);

        $conn->beginTransaction();
        try {
            foreach ($duplicates as $info) {
                $keepId = (string) $info['keep']['id'];
                $dropIds = array_column($info['drop'], 'id');
                if ($dropIds === []) {
                    continue;
                }

                // 员工与下级岗位改挂保留项 / re-point employees and child positions
                $conn->executeStatement(
                    'UPDATE org_employee SET position_id = :keep WHERE position_id IN (:ids)',
                    ['keep' => $keepId, 'ids' => $dropIds],
                    ['ids' => \Doctrine\DBAL\ArrayParameterType::STRING]
                );
                $conn->executeStatement(
                    'UPDATE org_position SET parent_id = :keep WHERE parent_id IN (:ids)',
                    ['keep' => $keepId, 'ids' => $dropIds],
                    ['ids' => \Doctrine\DBAL\ArrayParameterType::STRING]
                );
                // 保留项自身的上级若是被删记录，置空避免悬挂 / clear a parent that is about to be deleted
                $conn->executeStatement(
                    'UPDATE org_position SET parent_id = NULL WHERE id = :keep AND parent_id IN (:ids)',
                    ['keep' => $keepId, 'ids' => $dropIds],
                    ['ids' => \Doctrine\DBAL\ArrayParameterType::STRING]
                );
                $conn->executeStatement(
                    'DELETE FROM org_position WHERE id IN (:ids)',
                    ['ids' => $dropIds],
                    ['ids' => \Doctrine\DBAL\ArrayParameterType::STRING]
                );
            }
            $conn->commit();
        } catch (\Throwable $e) {
            $conn->rollBack();
            $io->error('清理失败，已回滚 / failed and rolled back: '.$e->getMessage());

            return Command::FAILURE;
        }

        $io->success(sprintf('已删除 %d 条重复岗位 / removed %d duplicate positions', $totalDrop, $totalDrop));

        return Command::SUCCESS;
    }
}
