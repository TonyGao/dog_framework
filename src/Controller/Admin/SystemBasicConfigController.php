<?php

namespace App\Controller\Admin;

use App\Service\Form\CityDataImporter;
use App\Service\Form\CountryRegionOptions;
use App\Service\System\SystemBasicConfigService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Intl\Countries;
use Symfony\Component\Intl\Currencies;
use Symfony\Component\Intl\Locales;
use Symfony\Component\Intl\Timezones;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 系统基础配置 / System basic configuration.
 */
#[Route('/admin/system/basic')]
#[IsGranted('ROLE_SYS_ADMIN')]
class SystemBasicConfigController extends AbstractController
{
    #[Route('', name: 'admin_system_basic', methods: ['GET'])]
    public function index(SystemBasicConfigService $configService): Response
    {
        $config = $configService->getConfig();
        $locale = (string) ($config['default_locale'] ?? \Locale::getDefault());

        $supportedCodes = $configService->supportedCountryCodes();
        $supported = [];
        $supportedMap = [];
        foreach ($supportedCodes as $code) {
            $supportedMap[$code] = true;
            $supported[] = [
                'code' => $code,
                'label' => (string) Countries::getName($code, $locale),
                'hasCityData' => CountryRegionOptions::hasCityData($code),
                'source' => CountryRegionOptions::citySource($code),
            ];
        }
        usort($supported, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        $allCountries = $this->options(Countries::getNames($locale));
        $addableCountries = array_values(array_filter($allCountries, static fn (array $item): bool => !isset($supportedMap[$item['value']])));

        return $this->render('admin/system/basic.html.twig', [
            'config' => $config,
            'countries' => $allCountries,
            'locales' => $this->options(Locales::getNames($locale)),
            'timezones' => $this->options(Timezones::getNames($locale)),
            'currencies' => $this->options(Currencies::getNames($locale)),
            'supportedCountries' => $supported,
            'addableCountries' => $addableCountries,
            'citySummary' => CountryRegionOptions::cityDataSummary($locale),
        ]);
    }

    #[Route('/save', name: 'admin_system_basic_save', methods: ['POST'])]
    public function save(Request $request, SystemBasicConfigService $configService, CityDataImporter $importer): Response
    {
        if (!$this->isCsrfTokenValid('system_basic_config', (string) $request->request->get('_token'))) {
            $this->addFlash('error', 'basicConfig.invalidToken');

            return $this->redirectToRoute('admin_system_basic');
        }

        $user = $this->getUser()?->getUserIdentifier();
        $supported = $configService->supportedCountryCodes();

        // 支持国家操作 / supported-country actions
        $syncCountry = strtoupper(trim((string) $request->request->get('sync_country', '')));
        if ('' !== $syncCountry) {
            if (!preg_match('/^[A-Z]{2}$/', $syncCountry)) {
                $this->addFlash('error', 'basicConfig.invalidCountry');

                return $this->redirectToRoute('admin_system_basic');
            }
            try {
                $result = $importer->import($syncCountry);
                $this->addFlash('success', 'basicConfig.citySynced');
            } catch (\Throwable $e) {
                $this->addFlash('warning', 'basicConfig.citySyncFailed');
            }

            return $this->redirectToRoute('admin_system_basic');
        }

        $removeCountry = strtoupper(trim((string) $request->request->get('remove_country', '')));
        if ('' !== $removeCountry) {
            $supported = array_values(array_filter($supported, static fn (string $code): bool => $code !== $removeCountry));
            $configService->saveSupportedCountries($supported, $user);
            $this->addFlash('success', 'basicConfig.countryRemoved');

            return $this->redirectToRoute('admin_system_basic');
        }

        $addCountry = $request->request->has('add_country');
        if ($addCountry) {
            $newCountry = strtoupper(trim((string) $request->request->get('new_country', '')));
            if (!preg_match('/^[A-Z]{2}$/', $newCountry)) {
                $this->addFlash('error', 'basicConfig.invalidCountry');

                return $this->redirectToRoute('admin_system_basic');
            }
            if (!\in_array($newCountry, $supported, true)) {
                $supported[] = $newCountry;
                $configService->saveSupportedCountries($supported, $user);
            }
            if (!CountryRegionOptions::hasCityData($newCountry)) {
                try {
                    $importer->import($newCountry);
                    $this->addFlash('success', 'basicConfig.countryAddedWithCities');
                } catch (\Throwable $e) {
                    $this->addFlash('warning', 'basicConfig.countryAddedImportFailed');
                }
            } else {
                $this->addFlash('success', 'basicConfig.countryAdded');
            }

            return $this->redirectToRoute('admin_system_basic');
        }

        $current = $configService->getConfig();
        $locale = (string) ($current['default_locale'] ?? \Locale::getDefault());

        $systemName = trim((string) $request->request->get('system_name', ''));
        if ('' === $systemName) {
            $this->addFlash('error', 'basicConfig.systemNameRequired');

            return $this->redirectToRoute('admin_system_basic');
        }

        $supportEmail = trim((string) $request->request->get('support_email', ''));
        if ('' !== $supportEmail && false === filter_var($supportEmail, FILTER_VALIDATE_EMAIL)) {
            $this->addFlash('error', 'basicConfig.invalidEmail');

            return $this->redirectToRoute('admin_system_basic');
        }

        $country = strtoupper((string) $request->request->get('default_country', ''));
        $validCountries = array_column($this->options(Countries::getNames($locale)), 'value');
        if (!\in_array($country, $validCountries, true)) {
            $country = (string) ($current['default_country'] ?? 'CN');
        }

        $defaultLocale = (string) $request->request->get('default_locale', '');
        $validLocales = array_column($this->options(Locales::getNames($locale)), 'value');
        if (!\in_array($defaultLocale, $validLocales, true)) {
            $defaultLocale = (string) ($current['default_locale'] ?? 'zh_CN');
        }

        $timezone = (string) $request->request->get('default_timezone', '');
        $validTimezones = array_column($this->options(Timezones::getNames($locale)), 'value');
        if (!\in_array($timezone, $validTimezones, true)) {
            $timezone = (string) ($current['default_timezone'] ?? 'Asia/Shanghai');
        }

        $currency = strtoupper((string) $request->request->get('default_currency', ''));
        $validCurrencies = array_column($this->options(Currencies::getNames($locale)), 'value');
        if (!\in_array($currency, $validCurrencies, true)) {
            $currency = (string) ($current['default_currency'] ?? 'CNY');
        }

        $pageSize = (int) $request->request->get('default_page_size', 20);
        $pageSize = max(5, min(200, $pageSize));

        $configService->save([
            'system_name' => $systemName,
            'system_short_name' => trim((string) $request->request->get('system_short_name', '')),
            'copyright' => trim((string) $request->request->get('copyright', '')),
            'support_email' => $supportEmail,
            'support_phone' => trim((string) $request->request->get('support_phone', '')),
            'maintenance_mode' => '1' === (string) $request->request->get('maintenance_mode', '0'),
            'default_page_size' => $pageSize,
            'default_country' => $country,
            'default_locale' => $defaultLocale,
            'default_timezone' => $timezone,
            'default_currency' => $currency,
        ], $user);

        $this->addFlash('success', 'basicConfig.saved');

        return $this->redirectToRoute('admin_system_basic');
    }

    /**
     * @param array<string, string> $names
     *
     * @return array<int, array{value:string,label:string}>
     */
    private function options(array $names): array
    {
        $out = [];
        foreach ($names as $value => $label) {
            $out[] = ['value' => (string) $value, 'label' => (string) $label];
        }
        usort($out, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        return $out;
    }
}
