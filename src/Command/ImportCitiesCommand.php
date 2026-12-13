<?php

namespace App\Command;

use App\Service\Form\CityDataImporter;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 后台导入国家城市数据 / Import city data for countries from the CLI.
 */
#[AsCommand(
    name: 'ef:i18n:import-cities',
    description: 'Import city data for one or more ISO country codes (e.g. TH VN)',
)]
class ImportCitiesCommand extends Command
{
    public function __construct(private CityDataImporter $importer)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('countries', InputArgument::IS_ARRAY | InputArgument::REQUIRED, 'ISO 3166-1 alpha-2 country codes');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $countries = (array) $input->getArgument('countries');
        $failed = 0;

        foreach ($countries as $country) {
            $country = strtoupper((string) $country);
            try {
                $result = $this->importer->import($country);
                $io->success(sprintf('%s: %d regions, %d cities', $result['country'], $result['regions'], $result['cities']));
            } catch (\Throwable $e) {
                ++$failed;
                $io->error(sprintf('%s: %s', $country, $e->getMessage()));
            }
        }

        return $failed > 0 ? Command::FAILURE : Command::SUCCESS;
    }
}
