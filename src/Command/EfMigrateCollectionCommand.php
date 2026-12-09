<?php

namespace App\Command;

use App\Entity\Platform\View;
use App\Service\Form\CollectionDataMigrator;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 明细表 JSON → 子表迁移 / migrate legacy JSON detail data into the child table.
 *
 * 默认 dry-run，只统计来源与条数；--apply 才写入子表并删除已迁移的独立值。
 * Dry-run by default; --apply writes child rows and removes migrated standalone values.
 */
#[AsCommand(name: 'ef:form:migrate-collection', description: 'Migrate legacy JSON detail data into a child table')]
class EfMigrateCollectionCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly CollectionDataMigrator $migrator,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addArgument('view', InputArgument::REQUIRED, '视图 ID / view id')
            ->addArgument('field', InputArgument::REQUIRED, '明细表字段名 / collection field name')
            ->addOption('apply', null, InputOption::VALUE_NONE, '实际写入子表 / apply the migration')
            ->addOption('force', null, InputOption::VALUE_NONE, '已有子行也追加 / append even when child rows exist');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);

        $view = $this->em->getRepository(View::class)->find((string) $input->getArgument('view'));
        if (!$view) {
            $io->error('view not found');

            return Command::FAILURE;
        }

        $field = (string) $input->getArgument('field');
        $apply = (bool) $input->getOption('apply');

        $result = $this->migrator->migrate($view, $field, $apply, (bool) $input->getOption('force'));

        $io->definitionList(
            ['sources' => [] === $result['sources'] ? '-' : implode(', ', $result['sources'])],
            ['parents' => $result['parents']],
            ['entries' => $result['entries']],
            ['skipped (already has rows)' => $result['skipped']],
            ['applied' => $apply ? 'yes' : 'no'],
        );

        foreach ($result['warnings'] as $warning) {
            $io->warning($warning);
        }

        if (!$apply) {
            $io->success('dry-run: no rows written (use --apply to migrate)');

            return Command::SUCCESS;
        }

        $io->success('migration finished');

        return Command::SUCCESS;
    }
}
