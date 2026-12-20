<?php

namespace App\Controller\Admin;

use App\Entity\Organization\Employee;
use App\Service\Form\CityDataImporter;
use App\Service\Form\CountryRegionOptions;
use App\Repository\System\AuditLogRepository;
use App\Service\System\AddressPreviewSamples;
use App\Service\System\AuditService;
use App\Service\System\CountryNameOverrides;
use App\Service\System\CountryProfileDefaults;
use App\Service\System\CountryProfileEnricher;
use App\Service\System\SystemBasicConfigService;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\UploadedFile;
use Symfony\Component\Intl\Countries;
use Symfony\Component\Intl\Currencies;
use Symfony\Component\Intl\Locales;
use Symfony\Component\Intl\Timezones;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;
use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * 系统基础配置 / System basic configuration.
 */
#[Route('/admin/system/basic')]
#[IsGranted('ROLE_SYS_ADMIN')]
class SystemBasicConfigController extends AbstractController
{
    #[Route('', name: 'admin_system_basic', methods: ['GET'])]
    public function index(Request $request, SystemBasicConfigService $configService, AuditLogRepository $auditLogRepository, EntityManagerInterface $em): Response
    {
        $config = $configService->getConfig();
        $locale = (string) ($config['default_locale'] ?? \Locale::getDefault());

        $supportedCodes = $configService->supportedCountryCodes();
        $profiles = $configService->countryProfiles();

        // 默认国家联动用的档案（语言/时区/货币）/ profile defaults used when changing the default country
        $profileDefaults = [];
        foreach (CountryProfileDefaults::countries() as $code) {
            $profileDefaults[$code] = array_intersect_key(
                CountryProfileDefaults::for($code, $config),
                array_flip(['locale', 'timezone', 'currency'])
            );
        }
        foreach ($profiles as $code => $profile) {
            $profileDefaults[strtoupper((string) $code)] = array_intersect_key(
                $profile,
                array_flip(['locale', 'timezone', 'currency'])
            );
        }

        $supported = [];
        $supportedMap = [];
        foreach ($supportedCodes as $code) {
            $supportedMap[$code] = true;
            $profile = $profiles[$code] ?? CountryProfileDefaults::for($code, $config);
            $supported[] = [
                'code' => $code,
                'label' => CountryNameOverrides::name($code, $locale),
                'hasCityData' => CountryRegionOptions::hasCityData($code),
                'source' => CountryRegionOptions::citySource($code),
                'profile' => $profile,
            ];
        }
        usort($supported, static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));

        $editingCountry = strtoupper(trim((string) $request->query->get('country', '')));
        $editingProfile = null;
        $editingCountryLabel = null;
        if ('' !== $editingCountry && isset($supportedMap[$editingCountry])) {
            $editingProfile = $profiles[$editingCountry] ?? CountryProfileDefaults::for($editingCountry, $config);
            $editingCountryLabel = CountryNameOverrides::name($editingCountry, $locale);
        }

        $allCountries = $this->options(CountryNameOverrides::names($locale));
        $addableCountries = array_values(array_filter($allCountries, static fn (array $item): bool => !isset($supportedMap[$item['value']])));

        // 地址预览示例（按默认国家与默认语言匹配）/ address preview samples by default country & language
        $addressPreviewSamples = [];
        foreach (AddressPreviewSamples::countries() as $code) {
            $addressPreviewSamples[$code] = [
                'zh_CN' => AddressPreviewSamples::sample($code, 'zh_CN'),
                'en' => AddressPreviewSamples::sample($code, 'en'),
                'pt_BR' => AddressPreviewSamples::sample($code, 'pt_BR'),
            ];
        }
        $addressPreviewData = [
            'samples' => $addressPreviewSamples,
            'generic' => [
                'zh_CN' => AddressPreviewSamples::generic('zh_CN'),
                'en' => AddressPreviewSamples::generic('en'),
                'pt_BR' => AddressPreviewSamples::generic('pt_BR'),
            ],
        ];
        $addressPreview = AddressPreviewSamples::render(
            (string) ($config['address_format'] ?? ''),
            (string) ($config['default_country'] ?? ''),
            (string) ($config['default_locale'] ?? '')
        );

        $recentAudit = $auditLogRepository->findBy(['target' => 'SystemBasicConfig'], ['createdAt' => 'DESC'], 6);
        $operatorNames = [];
        $operatorIds = [];
        foreach ($recentAudit as $log) {
            $opId = (string) ($log->getOperatorId() ?? '');
            if (preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $opId)) {
                $operatorIds[$opId] = true;
            }
        }
        if ($operatorIds !== []) {
            try {
                $employees = $em->getRepository(Employee::class)->findBy(['id' => array_keys($operatorIds)]);
                foreach ($employees as $employee) {
                    $operatorNames[(string) $employee->getId()] = $employee->getName()
                        ?: $employee->getEnglishName()
                        ?: $employee->getUsername()
                        ?: (string) $employee->getId();
                }
            } catch (\Throwable) {
                // 操作人查询失败不影响页面 / operator lookup must not break the page
            }
        }

        return $this->render('admin/system/basic.html.twig', [
            'config' => $config,
            'countries' => $allCountries,
            'countryProfileDefaults' => $profileDefaults,
            'addressPreview' => $addressPreview,
            'addressPreviewData' => $addressPreviewData,
            'locales' => $this->options(Locales::getNames($locale)),
            'timezones' => $this->options(Timezones::getNames($locale)),
            'currencies' => $this->options(Currencies::getNames($locale)),
            'supportedCountries' => $supported,
            'addableCountries' => $addableCountries,
            'editingCountry' => $editingProfile ? $editingCountry : null,
            'editingCountryLabel' => $editingCountryLabel,
            'editingProfile' => $editingProfile,
            'citySummary' => CountryRegionOptions::cityDataSummary($locale),
            'recentAudit' => $recentAudit,
            'auditOperators' => $operatorNames,
        ]);
    }

    #[Route('/export', name: 'admin_system_basic_export', methods: ['GET'])]
    public function export(SystemBasicConfigService $configService): Response
    {
        $payload = json_encode($configService->exportConfig(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        return new Response(false !== $payload ? $payload : '{}', 200, [
            'Content-Type' => 'application/json; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="system-basic-config.json"',
        ]);
    }

    #[Route('/save', name: 'admin_system_basic_save', methods: ['POST'])]
    public function save(Request $request, SystemBasicConfigService $configService, CityDataImporter $importer, AuditService $audit, CountryProfileEnricher $enricher, TranslatorInterface $translator): Response
    {
        if (!$this->isCsrfTokenValid('system_basic_config', (string) $request->request->get('_token'))) {
            $this->addFlash('error', 'basicConfig.invalidToken');

            return $this->redirectToRoute('admin_system_basic');
        }

        $user = $this->getUser()?->getUserIdentifier();
        $current = $configService->getConfig();
        $previousDefaultLocale = (string) ($current['default_locale'] ?? 'zh_CN');
        $supported = $configService->supportedCountryCodes();

        // 导入配置 / configuration import
        if ($request->request->has('import_config')) {
            /** @var UploadedFile|null $file */
            $file = $request->files->get('config_file');
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                $this->addFlash('error', 'basicConfig.importNoFile');

                return $this->redirectToRoute('admin_system_basic');
            }
            if ($file->getSize() > 1024 * 1024) {
                $this->addFlash('error', 'basicConfig.importTooLarge');

                return $this->redirectToRoute('admin_system_basic');
            }

            $data = json_decode((string) file_get_contents($file->getPathname()), true);
            if (!\is_array($data)) {
                $this->addFlash('error', 'basicConfig.importInvalid');
                $audit->log('import_config', 'SystemBasicConfig', ['result' => 'invalid']);

                return $this->redirectToRoute('admin_system_basic');
            }

            if (isset($data['supported_countries']) && \is_array($data['supported_countries'])) {
                $known = Countries::getNames('en');
                $data['supported_countries'] = array_values(array_filter(
                    array_map(static fn ($code): string => strtoupper((string) $code), $data['supported_countries']),
                    static fn (string $code): bool => isset($known[$code])
                ));
            }

            $configService->importConfig($data, $user);
            $audit->log('import_config', 'SystemBasicConfig', ['keys' => \count($data)]);
            $this->addFlash('success', 'basicConfig.imported');

            return $this->redirectToRoute('admin_system_basic');
        }

        // 支持国家操作 / supported-country actions
        $syncCountry = strtoupper(trim((string) $request->request->get('sync_country', '')));
        if ('' !== $syncCountry) {
            if (!preg_match('/^[A-Z]{2}$/', $syncCountry)) {
                $this->addFlash('error', 'basicConfig.invalidCountry');

                return $this->redirectToRoute('admin_system_basic');
            }
            try {
                $result = $importer->import($syncCountry);
                $audit->log('import_cities', 'SystemBasicConfig', ['country' => $syncCountry, 'imported' => $result]);
                $this->addFlash('success', 'basicConfig.citySynced');
            } catch (\Throwable $e) {
                $this->addFlash('warning', 'basicConfig.citySyncFailed');
            }

            return $this->redirectToRoute('admin_system_basic');
        }

        $removeCountry = strtoupper(trim((string) $request->request->get('remove_country', '')));
        if ('' !== $removeCountry) {
            $configService->removeSupportedCountry($removeCountry, $user);
            $audit->log('delete_country', 'SystemBasicConfig', ['country' => $removeCountry]);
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
            $enriched = $enricher->enrich($newCountry, $current);
            $configService->addSupportedCountry($newCountry, $enriched['profile'], $user);
            $supported = $configService->supportedCountryCodes();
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
            $audit->log('create_country', 'SystemBasicConfig', [
                'country' => $newCountry,
                'profile_source' => $enriched['source'],
                'language_pack' => $enriched['language_pack']['status'] ?? null,
                'language_locale' => $enriched['language_pack']['locale'] ?? null,
                'region_pack' => $enriched['region_pack']['status'] ?? null,
            ]);
            $this->flashLanguagePackStatus($enriched['language_pack'] ?? [], $enriched['region_pack'] ?? []);

            return $this->redirectToRoute('admin_system_basic');
        }

        $enrichCountry = strtoupper(trim((string) $request->request->get('enrich_country', '')));
        if ('' !== $enrichCountry) {
            if (!preg_match('/^[A-Z]{2}$/', $enrichCountry) || !\in_array($enrichCountry, $supported, true)) {
                $this->addFlash('error', 'basicConfig.invalidCountry');

                return $this->redirectToRoute('admin_system_basic');
            }
            $enriched = $enricher->enrich($enrichCountry, $current);
            $configService->saveCountryProfile($enrichCountry, $enriched['profile'], $user);
            $audit->log('enrich_country_profile', 'SystemBasicConfig', [
                'country' => $enrichCountry,
                'profile_source' => $enriched['source'],
                'language_pack' => $enriched['language_pack']['status'] ?? null,
                'language_locale' => $enriched['language_pack']['locale'] ?? null,
                'region_pack' => $enriched['region_pack']['status'] ?? null,
            ]);
            $this->addFlash(
                'ai' === $enriched['source'] ? 'success' : 'warning',
                'ai' === $enriched['source'] ? 'basicConfig.countryProfileEnrichedAi' : 'basicConfig.countryProfileEnrichedDefaults'
            );
            $this->flashLanguagePackStatus($enriched['language_pack'] ?? [], $enriched['region_pack'] ?? []);

            return $this->redirectToRoute('admin_system_basic', ['country' => $enrichCountry]);
        }

        $locale = (string) ($current['default_locale'] ?? \Locale::getDefault());

        $profileCountry = strtoupper(trim((string) $request->request->get('profile_country', '')));
        if ('' !== $profileCountry && \in_array($profileCountry, $supported, true)) {
            $validLocalesForProfile = array_column($this->options(Locales::getNames($locale)), 'value');
            $validCurrenciesForProfile = array_column($this->options(Currencies::getNames($locale)), 'value');
            $validTimezonesForProfile = array_column($this->options(Timezones::getNames($locale)), 'value');
            $profileLocale = (string) $request->request->get('profile_locale', '');
            $profileCurrency = strtoupper((string) $request->request->get('profile_currency', ''));
            $profileTimezone = (string) $request->request->get('profile_timezone', '');
            $currentProfile = $configService->countryProfiles()[$profileCountry] ?? CountryProfileDefaults::for($profileCountry, $current);
            $newProfile = [
                'locale' => \in_array($profileLocale, $validLocalesForProfile, true) ? $profileLocale : (string) ($current['default_locale'] ?? 'zh_CN'),
                'currency' => \in_array($profileCurrency, $validCurrenciesForProfile, true) ? $profileCurrency : (string) ($current['default_currency'] ?? 'CNY'),
                'timezone' => \in_array($profileTimezone, $validTimezonesForProfile, true) ? $profileTimezone : (string) ($current['default_timezone'] ?? 'Asia/Shanghai'),
                'phone_code' => trim((string) $request->request->get('profile_phone_code', '')),
                'state_required' => $request->request->has('profile_state_required'),
                'city_required' => $request->request->has('profile_city_required'),
                'postal_required' => $request->request->has('profile_postal_required'),
                'postal_pattern' => trim((string) $request->request->get('profile_postal_pattern', '')),
            ];
            $profileChanges = $this->diffConfigValues($currentProfile, $newProfile, $request->getLocale(), $translator);
            $configService->saveCountryProfile($profileCountry, $newProfile, $user);
            if ($profileChanges !== []) {
                $audit->log('update_country_profile', 'SystemBasicConfig', ['country' => $profileCountry, 'changes' => $profileChanges]);
            }
            $this->addFlash('success', 'basicConfig.profileSaved');
        }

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
        $validCountries = array_column($this->options(CountryNameOverrides::names($locale)), 'value');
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

        $dateFormat = (string) $request->request->get('date_format', 'Y-m-d');
        if (!\in_array($dateFormat, ['Y-m-d', 'd/m/Y', 'm/d/Y', 'd.m.Y', 'Y年n月j日'], true)) {
            $dateFormat = (string) ($current['date_format'] ?? 'Y-m-d');
        }
        $timeFormat = (string) $request->request->get('time_format', 'H:i');
        if (!\in_array($timeFormat, ['H:i', 'H:i:s', 'h:i A'], true)) {
            $timeFormat = (string) ($current['time_format'] ?? 'H:i');
        }
        $decimalSeparator = (string) $request->request->get('number_decimal_separator', '.');
        if (!\in_array($decimalSeparator, ['.', ','], true)) {
            $decimalSeparator = (string) ($current['number_decimal_separator'] ?? '.');
        }
        $thousandsSeparator = (string) $request->request->get('number_thousands_separator', ',');
        if (!\in_array($thousandsSeparator, [',', '.', ' ', ''], true)) {
            $thousandsSeparator = (string) ($current['number_thousands_separator'] ?? ',');
        }
        $firstDay = (int) $request->request->get('first_day_of_week', 1);
        if (!\in_array($firstDay, [0, 1, 6], true)) {
            $firstDay = (int) ($current['first_day_of_week'] ?? 1);
        }
        $measurement = (string) $request->request->get('measurement_system', 'metric');
        if (!\in_array($measurement, ['metric', 'imperial'], true)) {
            $measurement = (string) ($current['measurement_system'] ?? 'metric');
        }
        $nameOrder = (string) $request->request->get('name_order', 'given_first');
        if (!\in_array($nameOrder, ['given_first', 'family_first'], true)) {
            $nameOrder = (string) ($current['name_order'] ?? 'given_first');
        }
        $addressFormat = trim((string) $request->request->get('address_format', ''));
        if ('' === $addressFormat) {
            $addressFormat = (string) ($current['address_format'] ?? '{country} {region} {city} {detail}');
        }
        $addressDetailPlaceholder = trim((string) $request->request->get('address_detail_placeholder', ''));
        if ('' === $addressDetailPlaceholder) {
            $addressDetailPlaceholder = (string) ($current['address_detail_placeholder'] ?? '请输入详细地址');
        }
        $defaultPhoneRule = (string) $request->request->get('default_phone_rule', 'both');
        if (!\in_array($defaultPhoneRule, ['mobile', 'landline', 'both', 'international'], true)) {
            $defaultPhoneRule = (string) ($current['default_phone_rule'] ?? 'both');
        }

        $newConfig = [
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
            'date_format' => $dateFormat,
            'time_format' => $timeFormat,
            'number_decimal_separator' => $decimalSeparator,
            'number_thousands_separator' => $thousandsSeparator,
            'first_day_of_week' => $firstDay,
            'measurement_system' => $measurement,
            'name_order' => $nameOrder,
            'address_format' => $addressFormat,
            'address_detail_placeholder' => $addressDetailPlaceholder,
            'default_phone_rule' => $defaultPhoneRule,
            'default_postal_required' => '1' === (string) $request->request->get('default_postal_required', '0'),
        ];
        $changes = $this->diffConfigValues($current, $newConfig, $request->getLocale(), $translator);
        $configService->save($newConfig, $user);
        if ($changes !== []) {
            $audit->log('update', 'SystemBasicConfig', ['section' => 'basic', 'changes' => $changes]);
        }

        // 默认语言变化时同步当前会话，保存后立即按新语言展示
        // Apply a changed default locale to the current session so the UI switches immediately.
        if ($defaultLocale !== $previousDefaultLocale) {
            try {
                if ($request->hasSession()) {
                    $request->getSession()->set('_locale', $defaultLocale);
                }
            } catch (\Throwable) {
            }
        }

        $this->addFlash('success', 'basicConfig.saved');

        return $this->redirectToRoute('admin_system_basic');
    }

    /**
     * 语言包 AI 生成结果提示 / flash the AI language pack generation result.
     *
     * @param array{locale?: string, status?: string} $languagePack
     */
    private function flashLanguagePackStatus(array $languagePack, array $regionPack = []): void
    {
        $statuses = [(string) ($languagePack['status'] ?? ''), (string) ($regionPack['status'] ?? '')];
        if (\in_array('generated', $statuses, true)) {
            $this->addFlash('success', 'basicConfig.languagePackGenerated');
        } elseif (\in_array('failed', $statuses, true)) {
            $this->addFlash('warning', 'basicConfig.languagePackFailed');
        }
    }

    /**
     * 计算配置差异（供审计日志展示具体变更内容）
     * Compute changed fields (old/new) for the audit log.
     *
     * @param array<string, mixed> $old
     * @param array<string, mixed> $new
     *
     * @return array<int, array{field: string, old: mixed, new: mixed}>
     */
    private function diffConfigValues(array $old, array $new, string $locale, TranslatorInterface $translator): array
    {
        $changes = [];
        foreach ($new as $field => $newRaw) {
            $oldRaw = $old[$field] ?? null;
            if (\is_bool($newRaw) || \is_bool($oldRaw)) {
                $changed = (bool) $oldRaw !== (bool) $newRaw;
            } else {
                $changed = (string) ($oldRaw ?? '') !== (string) ($newRaw ?? '');
            }
            if (!$changed) {
                continue;
            }
            $changes[] = [
                'field' => (string) $field,
                'old' => $this->formatAuditValue((string) $field, $oldRaw, $locale, $translator),
                'new' => $this->formatAuditValue((string) $field, $newRaw, $locale, $translator),
            ];
        }

        return $changes;
    }

    /**
     * 把配置值格式化为审计记录可读文本 / format a config value for audit display.
     */
    private function formatAuditValue(string $field, mixed $value, string $locale, TranslatorInterface $translator): mixed
    {
        if (\is_bool($value)) {
            return $value;
        }
        if (null === $value) {
            return '';
        }
        $raw = (string) $value;

        $optionKeys = [
            'date_format' => [
                'Y-m-d' => 'basicConfig.dateFormat.ymd',
                'd/m/Y' => 'basicConfig.dateFormat.dmy',
                'm/d/Y' => 'basicConfig.dateFormat.mdy',
                'd.m.Y' => 'basicConfig.dateFormat.dmyDot',
                'Y年n月j日' => 'basicConfig.dateFormat.ymdCn',
            ],
            'time_format' => [
                'H:i' => 'basicConfig.timeFormat.hm',
                'H:i:s' => 'basicConfig.timeFormat.hms',
                'h:i A' => 'basicConfig.timeFormat.hma',
            ],
            'first_day_of_week' => [
                '1' => 'basicConfig.weekStart.monday',
                '0' => 'basicConfig.weekStart.sunday',
                '6' => 'basicConfig.weekStart.saturday',
            ],
            'measurement_system' => [
                'metric' => 'basicConfig.measurement.metric',
                'imperial' => 'basicConfig.measurement.imperial',
            ],
            'name_order' => [
                'given_first' => 'basicConfig.nameOrder.givenFirst',
                'family_first' => 'basicConfig.nameOrder.familyFirst',
            ],
            'default_phone_rule' => [
                'mobile' => 'basicConfig.phoneRule.mobile',
                'landline' => 'basicConfig.phoneRule.landline',
                'both' => 'basicConfig.phoneRule.both',
                'international' => 'basicConfig.phoneRule.international',
            ],
            'number_thousands_separator' => [
                ' ' => 'basicConfig.thousands.space',
                '' => 'basicConfig.thousands.none',
            ],
        ];
        if (isset($optionKeys[$field][$raw])) {
            return (string) $translator->trans($optionKeys[$field][$raw]);
        }
        if ('' === $raw) {
            return '';
        }

        try {
            switch ($field) {
                case 'default_country':
                    return CountryNameOverrides::name(strtoupper($raw), $locale);
                case 'default_locale':
                case 'locale':
                    return (string) Locales::getName($raw, $locale);
                case 'default_currency':
                case 'currency':
                    return (string) Currencies::getName(strtoupper($raw), $locale);
                case 'default_timezone':
                case 'timezone':
                    return (string) Timezones::getName($raw, $locale);
            }
        } catch (\Throwable) {
            // 保留原值 / keep raw value
        }

        return $raw;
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
