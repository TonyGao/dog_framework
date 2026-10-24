<?php

namespace App\Command;

use App\Entity\Platform\WorkflowTask;
use App\Service\Workflow\WorkflowEngine;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 流程超时扫描 / Workflow timeout scan.
 *
 * 对超过节点 `timeoutHours` 的待办执行催办或自动处理（timeoutAction: remind|autoApprove|autoReject）。
 * Reminds or auto-acts on pending tasks past their node timeout.
 */
#[AsCommand(name: 'ef:workflow-scan-timeouts', description: 'Scan and act on timed-out workflow tasks')]
class EfWorkflowScanTimeoutsCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly WorkflowEngine $engine,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('dry-run', null, InputOption::VALUE_NONE, 'Only report, do not act');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $dryRun = (bool) $input->getOption('dry-run');

        $tasks = $this->em->getRepository(WorkflowTask::class)->findBy(['status' => 'pending']);
        $now = new \DateTime();
        $reminded = 0;
        $acted = 0;

        foreach ($tasks as $task) {
            $instance = $task->getInstance();
            $workflow = $instance?->getWorkflow();
            if ($workflow === null) {
                continue;
            }
            $node = $this->findNode($workflow->getSpec(), $task->getNodeKey());
            if ($node === null) {
                continue;
            }
            $hours = (int) ($node['timeoutHours'] ?? 0);
            if ($hours <= 0) {
                continue;
            }
            $createdAt = $task->getCreatedAt();
            if ($createdAt === null) {
                continue;
            }
            $deadline = (clone $createdAt)->modify('+'.$hours.' hours');
            if ($now < $deadline) {
                continue;
            }

            $action = (string) ($node['timeoutAction'] ?? 'remind');
            if ($dryRun) {
                $io->writeln('task '.$task->getId().' node '.$task->getNodeKey().' -> '.$action);
                continue;
            }

            if (\in_array($action, ['autoApprove', 'autoReject'], true)) {
                try {
                    $this->engine->complete((string) $task->getId(), $action === 'autoApprove' ? 'approve' : 'reject', 'timeout:auto');
                    ++$acted;
                } catch (\Throwable $e) {
                    $io->warning('failed to auto-act task '.$task->getId().': '.$e->getMessage());
                }
            } elseif ($task->getRemindedAt() === null) {
                $task->setRemindedAt($now);
                $this->em->persist($task);
                ++$reminded;
            }
        }

        if (!$dryRun) {
            $this->em->flush();
        }

        $io->success(sprintf('Scanned %d pending task(s): reminded %d, auto-acted %d', \count($tasks), $reminded, $acted));

        return Command::SUCCESS;
    }

    private function findNode(array $spec, string $nodeKey): ?array
    {
        foreach ($spec['nodes'] ?? [] as $node) {
            if (($node['key'] ?? null) === $nodeKey) {
                return $node;
            }
        }

        return null;
    }
}
