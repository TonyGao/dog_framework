<?php

namespace App\Command;

use App\Service\System\LanguagePackTranslator;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'ef:i18n:translate',
    description: 'AI-translate the missing message keys into a language pack (translations/messages.<locale>.yaml)',
)]
class EfI18nTranslateCommand extends Command
{
    public function __construct(private readonly LanguagePackTranslator $translator)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('locale', InputArgument::REQUIRED, 'Target locale, e.g. pt_BR or ja_JP');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $locale = (string) $input->getArgument('locale');

        $result = $this->translator->ensurePack($locale, static function (int $done, int $total) use ($io): void {
            $io->writeln(sprintf('Translated %d / %d keys...', $done, $total));
        });

        if ('generated' === $result['status'] || 'exists' === $result['status']) {
            $io->success(sprintf('Language pack %s: %s (%d keys)', $result['locale'], $result['status'], $result['keys']));

            return Command::SUCCESS;
        }

        $io->error(sprintf('Language pack %s failed: %s', $result['locale'] ?: $locale, $result['error'] ?? $result['status']));

        return Command::FAILURE;
    }
}
