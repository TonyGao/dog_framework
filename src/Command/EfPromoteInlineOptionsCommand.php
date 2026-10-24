<?php

namespace App\Command;

use App\Entity\Platform\View;
use App\Service\Organization\Option\ViewOptionBindingService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 存量表单内联选项 → 选项集引用迁移 / Converge inline field options to option-set references.
 *
 * 默认仅列出候选；加 --apply 实际执行（为每个内联字段创建选项集并回填引用）。
 * Lists candidates by default; pass --apply to actually create sets and rebind.
 */
#[AsCommand(name: 'ef:option-promote-inline', description: '把表单内联选项批量提升为选项集（引用）')]
class EfPromoteInlineOptionsCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ViewOptionBindingService $binding
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('view', null, InputOption::VALUE_REQUIRED, '仅处理指定视图 ID')
            ->addOption('apply', null, InputOption::VALUE_NONE, '实际执行（默认仅列出候选）');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $apply = (bool) $input->getOption('apply');
        $viewId = $input->getOption('view');

        $repo = $this->em->getRepository(View::class);
        $views = $viewId ? array_filter([$repo->find($viewId)]) : $repo->findAll();

        $total = 0;
        foreach ($views as $view) {
            try {
                $fields = $this->binding->listFields((string) $view->getId());
            } catch (\Throwable) {
                continue;
            }
            foreach ($fields as $field) {
                if ('ref' === ($field['optionMode'] ?? 'inline') || empty($field['choiceCount'])) {
                    continue;
                }
                $label = $view->getName().'.'.$field['fieldName'];
                if ($apply) {
                    try {
                        $this->binding->promoteByFieldName((string) $view->getId(), (string) $field['fieldName']);
                        $io->writeln('  ✔ promoted '.$label);
                        ++$total;
                    } catch (\Throwable $e) {
                        $io->warning('  ✗ '.$label.' — '.$e->getMessage());
                    }
                } else {
                    $io->writeln('  · '.$label.' ('.$field['choiceCount'].' choices)');
                    ++$total;
                }
            }
        }

        $io->success(($apply ? '已提升 ' : '待提升 ').$total.' 个字段'.($apply ? '' : '（加 --apply 执行）'));

        return Command::SUCCESS;
    }
}
