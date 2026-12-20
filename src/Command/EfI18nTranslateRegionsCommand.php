<?php

namespace App\Command;

use App\Service\System\GeoNameTranslator;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'ef:i18n:translate-regions',
    description: 'AI-translate first-level region names into translations/geo/regions.<locale>.json',
)]
class EfI18nTranslateRegionsCommand extends Command
{
    public function __construct(private readonly GeoNameTranslator $translator)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('locale', InputArgument::REQUIRED, 'Target locale, e.g. pt_BR or zh_CN');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $locale = (string) $input->getArgument('locale');

        $result = $this->translator->ensureRegionPack($locale, static function (int $done, int $total) use ($io): void {
            $io->writeln(sprintf('Translated %d / %d region names...', $done, $total));
        });

        if ('generated' === $result['status'] || 'exists' === $result['status']) {
            $io->success(sprintf('Region pack %s: %s (%d names)', $result['locale'], $result['status'], $result['keys']));

            return Command::SUCCESS;
        }

        $io->error(sprintf('Region pack %s failed: %s', $result['locale'] ?: $locale, $result['error'] ?? $result['status']));

        return Command::FAILURE;
    }
}
