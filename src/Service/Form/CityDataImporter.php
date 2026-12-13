<?php

namespace App\Service\Form;

use Symfony\Contracts\HttpClient\Exception\TransportExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * 城市数据按需导入 / Import city data for a country on demand.
 *
 * 数据来自 countries-states-cities-database 的 contributions/cities/{ISO2}.json；
 * 只保留人口 >= 20000 且有州/省代码的城市，写入 var/i18n/cities/{ISO2}.json。
 * Source: countries-states-cities-database contributions; keep cities with population >= 20k
 * and a state code, cached under var/i18n/cities/{ISO2}.json.
 */
class CityDataImporter
{
    private const SOURCE = 'https://raw.githubusercontent.com/dr5hn/countries-states-cities-database/master/contributions/cities/%s.json';
    private const MIN_POPULATION = 20000;

    public function __construct(private HttpClientInterface $httpClient)
    {
    }

    /**
     * @return array{country:string,regions:int,cities:int}
     */
    public function import(string $country): array
    {
        $country = strtoupper($country);
        if (!preg_match('/^[A-Z]{2}$/', $country)) {
            throw new \InvalidArgumentException('i18n.err.invalid_country');
        }

        try {
            $response = $this->httpClient->request('GET', sprintf(self::SOURCE, $country), [
                'timeout' => 180,
                'max_duration' => 300,
            ]);
            $status = $response->getStatusCode();
            $content = $response->getContent(false);
        } catch (TransportExceptionInterface $e) {
            throw new \RuntimeException('i18n.err.city_import_network', 0, $e);
        }

        if ($status >= 400) {
            throw new \RuntimeException('i18n.err.city_import_network');
        }

        $rows = json_decode($content, true);
        if (!\is_array($rows)) {
            throw new \RuntimeException('i18n.err.city_import_invalid');
        }

        $grouped = [];
        foreach ($rows as $row) {
            if (!\is_array($row)) {
                continue;
            }
            $population = (int) ($row['population'] ?? 0);
            $state = strtoupper(trim((string) ($row['state_code'] ?? '')));
            $name = trim((string) ($row['name'] ?? ''));
            if ($population < self::MIN_POPULATION || '' === $state || '' === $name) {
                continue;
            }
            if (!preg_match('/^[A-Z0-9]{1,3}$/', $state)) {
                continue;
            }
            $zh = trim((string) (($row['translations'] ?? [])['zh-CN'] ?? ''));
            $item = ['value' => $name, 'label' => $name];
            if ('' !== $zh && $zh !== $name) {
                $item['zh'] = $zh;
            }
            $grouped[$state][$name] = $item;
        }

        $out = [];
        foreach ($grouped as $state => $items) {
            $out[$state] = array_values($items);
            usort($out[$state], static fn (array $a, array $b): int => strcmp($a['label'], $b['label']));
        }

        $dir = CountryRegionOptions::importedCitiesDir();
        if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
            throw new \RuntimeException('i18n.err.city_import_write');
        }
        $file = $dir . '/' . $country . '.json';
        $json = json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if (false === $json || false === file_put_contents($file, $json, LOCK_EX)) {
            throw new \RuntimeException('i18n.err.city_import_write');
        }

        return [
            'country' => $country,
            'regions' => \count($out),
            'cities' => array_sum(array_map('count', $out)),
        ];
    }
}
