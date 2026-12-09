<?php

namespace App\Command;

use App\Entity\Platform\View;
use App\Service\Entity\FormModelPublisher;
use App\Service\Platform\View\ViewPathResolver;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 发布表单模型 / Publish a form's model.
 *
 * 把视图版本内的字段声明编译为模型（实体类 + 表 + EntityProperty + 迁移），
 * 默认 dry-run，加 --apply 才真正落库与执行迁移。P3.1 只支持新增列。
 * Compiles a view version's fields into a model. Dry-run by default; --apply writes
 * the class, metadata and migration. Additive changes only in P3.1.
 */
#[AsCommand(name: 'ef:form:publish-model', description: 'Publish a form view model (dry-run by default)')]
class EfPublishFormModelCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly FormModelPublisher $publisher,
        private readonly ViewPathResolver $pathResolver,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('view', InputArgument::REQUIRED, '视图 ID / view id')
            ->addOption('view-version', null, InputOption::VALUE_OPTIONAL, '视图版本（默认当前版本）/ view version', null)
            ->addOption('rename', null, InputOption::VALUE_REQUIRED | InputOption::VALUE_IS_ARRAY, '字段改名 old:new（可多次）/ field rename, e.g. --rename=f_old_1:f_new_1', [])
            ->addOption('no-migrate-json', null, InputOption::VALUE_NONE, '不自动迁移历史明细 JSON / skip legacy detail JSON migration')
            ->addOption('apply', null, InputOption::VALUE_NONE, '实际发布并执行迁移 / apply the changes');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);

        $view = $this->em->getRepository(View::class)->find((string) $input->getArgument('view'));
        if (!$view) {
            $io->error('view not found');

            return Command::FAILURE;
        }

        $version = (string) ($input->getOption('view-version') ?: $this->pathResolver->currentVersion($view));
        $apply = (bool) $input->getOption('apply');

        $renames = [];
        foreach ((array) $input->getOption('rename') as $pair) {
            $parts = explode(':', (string) $pair, 2);
            if (2 === \count($parts) && '' !== trim($parts[0]) && '' !== trim($parts[1])) {
                $renames[trim($parts[0])] = trim($parts[1]);
            }
        }

        $result = $this->publisher->publish($view, $version, $apply, [
            'renames' => $renames,
            'migrateJson' => !$input->getOption('no-migrate-json'),
        ]);

        $io->section(sprintf('%s · version %s · %s', $view->getName(), $version, $result['action']));
        $io->definitionList(
            ['class' => $result['class']],
            ['fqn' => $result['fqn']],
            ['table' => $result['table']],
            ['existing model' => $result['existing'] ? 'yes' : 'no'],
            ['applied' => !empty($result['applied']) ? 'yes' : 'no'],
        );

        if ($result['adds']) {
            $io->listing(array_map(static fn ($n) => '+ '.$n, $result['adds']));
        }
        if (!empty($result['evolves'])) {
            $io->note('safe changes applied:');
            foreach ($result['evolves'] as $name => $detail) {
                $io->text('  ~ '.$name.': '.$detail);
            }
        }
        if (!empty($result['retires'])) {
            $io->note('fields retired (column kept): '.implode(', ', $result['retires']));
        }
        if (!empty($result['renames'])) {
            $io->note('renames: '.implode(', ', array_map(
                static fn ($from, $to) => $from.' → '.$to,
                array_keys($result['renames']),
                $result['renames']
            )));
        }
        if (!empty($result['collections'])) {
            foreach ($result['collections'] as $field => $child) {
                $io->text(sprintf('  · %s → %s (%s)', $field, $child['class'], $child['table']));
                if (!empty($child['adds'])) {
                    $io->text('    + '.implode(', ', $child['adds']));
                }
                if (!empty($child['evolves'])) {
                    $io->text('    ~ '.implode(', ', array_keys($child['evolves'])));
                }
                if (!empty($child['retires'])) {
                    $io->text('    - retired: '.implode(', ', $child['retires']));
                }
                if (!empty($child['changes'])) {
                    $io->warning(sprintf('  child %s has unsupported changes: %s', $field, implode(', ', array_keys($child['changes']))));
                }
                if (!empty($child['unsupported'])) {
                    $io->warning(sprintf('  child %s has unsupported fields: %s', $field, implode(', ', array_keys($child['unsupported']))));
                }
            }
        }

        if ($result['changes']) {
            $io->warning('unsupported type/length changes:');
            foreach ($result['changes'] as $name => $detail) {
                $io->text('  ~ '.$name.': '.$detail);
            }
        }
        if ($result['unsupported']) {
            $io->warning('unsupported fields:');
            foreach ($result['unsupported'] as $name => $reason) {
                $io->text('  ! '.$name.': '.$reason);
            }
        }

        if (!$result['ok']) {
            $io->error('plan is blocked; nothing was written');
            $io->note('Re-run with a supported change set (additive fields only).');

            return Command::FAILURE;
        }

        if (!$apply) {
            $io->success('dry-run: no changes applied (use --apply to publish)');

            return Command::SUCCESS;
        }

        if (!empty($result['migrated'])) {
            $io->note('legacy detail JSON migrated automatically:');
            foreach ($result['migrated'] as $field => $report) {
                $io->text(sprintf(
                    '  %s: %d entries from %d parent(s), %d skipped',
                    $field,
                    $report['entries'] ?? 0,
                    $report['parents'] ?? 0,
                    $report['skipped'] ?? 0
                ));
                foreach (($report['warnings'] ?? []) as $warning) {
                    $io->text('    ! '.$warning);
                }
            }
        }

        if (!empty($result['renameWarnings'])) {
            $io->warning('renamed columns copied with warnings:');
            foreach ($result['renameWarnings'] as $warning) {
                $io->text('  ! '.$warning);
            }
        }

        $io->success('model published');

        return Command::SUCCESS;
    }
}
