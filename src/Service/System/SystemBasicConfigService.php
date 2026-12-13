<?php

namespace App\Service\System;

use App\Entity\System\SystemBasicConfig;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Contracts\Service\ResetInterface;

/**
 * 系统基础配置读写 / Read/write the system basic configuration.
 */
class SystemBasicConfigService implements ResetInterface
{
    /** @var array<string, mixed> */
    private const DEFAULTS = [
        'system_name' => '企业管理系统',
        'system_short_name' => 'EF',
        'copyright' => '',
        'support_email' => '',
        'support_phone' => '',
        'maintenance_mode' => false,
        'default_page_size' => 20,
        'default_country' => 'CN',
        'default_locale' => 'zh_CN',
        'default_timezone' => 'Asia/Shanghai',
        'default_currency' => 'CNY',
        'date_format' => 'Y-m-d',
        'time_format' => 'H:i',
        'number_decimal_separator' => '.',
        'number_thousands_separator' => ',',
        'first_day_of_week' => 1,
        'measurement_system' => 'metric',
        'name_order' => 'given_first',
        'address_format' => '{country} {region} {city} {detail}',
        'address_detail_placeholder' => '请输入详细地址',
        'default_phone_rule' => 'both',
        'default_postal_required' => true,
        'supported_countries' => [],
    ];

    /** @var array<string, mixed>|null */
    private ?array $cached = null;

    public function __construct(private EntityManagerInterface $em)
    {
    }

    /** 请求之间清空缓存（FrankenPHP worker 模式）/ clear the cache between requests. */
    public function reset(): void
    {
        $this->cached = null;
    }

    /** @return array<string, mixed> */
    public function getConfig(): array
    {
        if ($this->cached !== null) {
            return $this->cached;
        }

        $row = $this->em->getRepository(SystemBasicConfig::class)->findOneBy([], ['updatedAt' => 'DESC']);
        $this->cached = array_merge(self::DEFAULTS, $row?->getConfig() ?? []);

        return $this->cached;
    }

    /** @return string[] */
    public function supportedCountryCodes(): array
    {
        $codes = $this->getConfig()['supported_countries'] ?? [];
        if (!\is_array($codes)) {
            return [];
        }

        return array_values(array_filter(array_map(static fn ($code): string => strtoupper((string) $code), $codes)));
    }

    /** @param string[] $codes */
    public function saveSupportedCountries(array $codes, ?string $updatedBy = null): void
    {
        $codes = array_values(array_unique(array_filter(array_map(static fn ($code): string => strtoupper((string) $code), $codes))));
        $this->save(['supported_countries' => $codes], $updatedBy);
    }

    /**
     * 已配置的国家档案，未配置的按默认值补齐 / profiles with defaults filled in.
     *
     * @return array<string, array<string, mixed>>
     */
    public function countryProfiles(): array
    {
        $config = $this->getConfig();
        $profiles = $config['country_profiles'] ?? [];
        if (!\is_array($profiles)) {
            $profiles = [];
        }

        foreach ($this->supportedCountryCodes() as $code) {
            $profiles[$code] = array_merge(CountryProfileDefaults::for($code, $config), $profiles[$code] ?? []);
        }

        return $profiles;
    }

    /** @param array<string, mixed> $profile */
    public function saveCountryProfile(string $code, array $profile, ?string $updatedBy = null): void
    {
        $code = strtoupper($code);
        $profiles = $this->countryProfiles();
        $profiles[$code] = array_merge($profiles[$code] ?? CountryProfileDefaults::for($code, $this->getConfig()), $profile);
        $this->save(['country_profiles' => $profiles], $updatedBy);
    }

    /** @param array<string, mixed> $profile */
    public function addSupportedCountry(string $code, array $profile, ?string $updatedBy = null): void
    {
        $code = strtoupper($code);
        $codes = $this->supportedCountryCodes();
        if (!\in_array($code, $codes, true)) {
            $codes[] = $code;
        }
        $profiles = $this->countryProfiles();
        $profiles[$code] = array_merge(CountryProfileDefaults::for($code, $this->getConfig()), $profile);
        $this->save(['supported_countries' => $codes, 'country_profiles' => $profiles], $updatedBy);
    }

    public function removeSupportedCountry(string $code, ?string $updatedBy = null): void
    {
        $code = strtoupper($code);
        $codes = array_values(array_filter($this->supportedCountryCodes(), static fn (string $item): bool => $item !== $code));
        $profiles = $this->countryProfiles();
        unset($profiles[$code]);
        $this->save(['supported_countries' => $codes, 'country_profiles' => $profiles], $updatedBy);
    }

    /**
     * @param array<string, mixed> $values
     *
     * @return array<string, mixed>
     */
    public function save(array $values, ?string $updatedBy = null): array
    {
        $repository = $this->em->getRepository(SystemBasicConfig::class);
        $row = $repository->findOneBy([], ['updatedAt' => 'DESC']);
        if (!$row) {
            $row = new SystemBasicConfig();
            $this->em->persist($row);
        }

        $config = array_merge($row->getConfig(), $values);
        $row->setConfig($config);
        $row->setUpdatedAt(new \DateTimeImmutable());
        $row->setUpdatedBy($updatedBy);
        $this->em->flush();
        $this->cached = array_merge(self::DEFAULTS, $config);

        return $this->cached;
    }

    /**
     * 导出当前配置 / export the current configuration.
     *
     * @return array<string, mixed>
     */
    public function exportConfig(): array
    {
        $config = $this->getConfig();
        $config['country_profiles'] = $this->countryProfiles();

        return $config;
    }

    /**
     * 从导入数据合并配置，仅接受已知键 / merge imported data, known keys only.
     *
     * @param array<string, mixed> $data
     *
     * @return array<string, mixed>
     */
    public function importConfig(array $data, ?string $updatedBy = null): array
    {
        $allowed = array_keys(self::DEFAULTS);
        $allowed[] = 'country_profiles';

        $values = [];
        foreach ($allowed as $key) {
            if (!\array_key_exists($key, $data)) {
                continue;
            }
            $value = $data[$key];
            if (!\is_scalar($value) && null !== $value && !\is_array($value)) {
                continue;
            }
            $values[$key] = $value;
        }

        if (isset($values['supported_countries']) && \is_array($values['supported_countries'])) {
            $values['supported_countries'] = array_values(array_unique(array_filter(array_map(
                static fn ($code): string => strtoupper((string) $code),
                $values['supported_countries']
            ))));
        }

        if (isset($values['country_profiles'])) {
            $profiles = [];
            foreach ((array) $values['country_profiles'] as $code => $profile) {
                if (!\is_array($profile)) {
                    continue;
                }
                $clean = [];
                foreach ($profile as $field => $fieldValue) {
                    if (\is_scalar($fieldValue) || null === $fieldValue) {
                        $clean[$field] = $fieldValue;
                    }
                }
                $profiles[strtoupper((string) $code)] = $clean;
            }
            $values['country_profiles'] = $profiles;
        }

        return $this->save($values, $updatedBy);
    }
}
