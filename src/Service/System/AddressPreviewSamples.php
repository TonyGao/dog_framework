<?php

namespace App\Service\System;

use Symfony\Component\Intl\Countries;

/**
 * 地址显示格式预览示例 / Address format preview samples.
 *
 * 按国家与语言提供示例省/市/区/详细地址，避免预览里混用无关国家的地名。
 * Provides sample region/city/district/detail per country and language so the
 * preview never mixes place names from an unrelated country.
 */
final class AddressPreviewSamples
{
    /** @var array<string, array<string, array{region: string, city: string, district: string, detail: string}>> */
    private const SAMPLES = [
        'CN' => [
            'zh_CN' => ['region' => '浙江省', 'city' => '杭州市', 'district' => '西湖区', 'detail' => '文三路 100 号'],
            'en' => ['region' => 'Zhejiang', 'city' => 'Hangzhou', 'district' => 'Xihu District', 'detail' => '100 Wensan Road'],
        ],
        'US' => [
            'zh_CN' => ['region' => '加利福尼亚州', 'city' => '旧金山', 'district' => '市中心', 'detail' => '主街 123 号'],
            'en' => ['region' => 'California', 'city' => 'San Francisco', 'district' => 'Downtown', 'detail' => '123 Main Street'],
        ],
        'CA' => [
            'zh_CN' => ['region' => '安大略省', 'city' => '多伦多', 'district' => '市中心', 'detail' => '国王西街 123 号'],
            'en' => ['region' => 'Ontario', 'city' => 'Toronto', 'district' => 'Downtown', 'detail' => '123 King Street West'],
        ],
        'GB' => [
            'zh_CN' => ['region' => '英格兰', 'city' => '伦敦', 'district' => '威斯敏斯特', 'detail' => '唐宁街 10 号'],
            'en' => ['region' => 'England', 'city' => 'London', 'district' => 'Westminster', 'detail' => '10 Downing Street'],
        ],
        'DE' => [
            'zh_CN' => ['region' => '巴伐利亚州', 'city' => '慕尼黑', 'district' => '老城区', 'detail' => '圣母广场 1 号'],
            'en' => ['region' => 'Bavaria', 'city' => 'Munich', 'district' => 'Altstadt', 'detail' => 'Marienplatz 1'],
        ],
        'FR' => [
            'zh_CN' => ['region' => '法兰西岛', 'city' => '巴黎', 'district' => '第一区', 'detail' => '和平街 1 号'],
            'en' => ['region' => 'Île-de-France', 'city' => 'Paris', 'district' => '1st Arrondissement', 'detail' => '1 Rue de la Paix'],
        ],
        'IT' => [
            'zh_CN' => ['region' => '拉齐奥', 'city' => '罗马', 'district' => '历史中心', 'detail' => '民族街 1 号'],
            'en' => ['region' => 'Lazio', 'city' => 'Rome', 'district' => 'Centro Storico', 'detail' => 'Via Nazionale 1'],
        ],
        'ES' => [
            'zh_CN' => ['region' => '马德里自治区', 'city' => '马德里', 'district' => '市中心', 'detail' => '格兰大道 1 号'],
            'en' => ['region' => 'Community of Madrid', 'city' => 'Madrid', 'district' => 'Centro', 'detail' => 'Gran Vía 1'],
        ],
        'NL' => [
            'zh_CN' => ['region' => '北荷兰省', 'city' => '阿姆斯特丹', 'district' => '市中心', 'detail' => '水坝广场 1 号'],
            'en' => ['region' => 'North Holland', 'city' => 'Amsterdam', 'district' => 'Centrum', 'detail' => 'Dam Square 1'],
        ],
        'BE' => [
            'zh_CN' => ['region' => '布鲁塞尔首都大区', 'city' => '布鲁塞尔', 'district' => '市中心', 'detail' => '大广场 1 号'],
            'en' => ['region' => 'Brussels-Capital Region', 'city' => 'Brussels', 'district' => 'City Centre', 'detail' => 'Grand Place 1'],
        ],
        'AT' => [
            'zh_CN' => ['region' => '维也纳州', 'city' => '维也纳', 'district' => '内城区', 'detail' => '史蒂芬广场 1 号'],
            'en' => ['region' => 'Vienna', 'city' => 'Vienna', 'district' => 'Innere Stadt', 'detail' => 'Stephansplatz 1'],
        ],
        'CH' => [
            'zh_CN' => ['region' => '苏黎世州', 'city' => '苏黎世', 'district' => '老城区', 'detail' => '班霍夫大街 1 号'],
            'en' => ['region' => 'Zurich', 'city' => 'Zurich', 'district' => 'Altstadt', 'detail' => 'Bahnhofstrasse 1'],
        ],
        'SE' => [
            'zh_CN' => ['region' => '斯德哥尔摩省', 'city' => '斯德哥尔摩', 'district' => '市中心', 'detail' => '国王街 1 号'],
            'en' => ['region' => 'Stockholm County', 'city' => 'Stockholm', 'district' => 'Norrmalm', 'detail' => 'Kungsgatan 1'],
        ],
        'NO' => [
            'zh_CN' => ['region' => '奥斯陆郡', 'city' => '奥斯陆', 'district' => '市中心', 'detail' => '卡尔约翰大道 1 号'],
            'en' => ['region' => 'Oslo', 'city' => 'Oslo', 'district' => 'Sentrum', 'detail' => 'Karl Johans gate 1'],
        ],
        'DK' => [
            'zh_CN' => ['region' => '首都大区', 'city' => '哥本哈根', 'district' => '市中心', 'detail' => '步行街 1 号'],
            'en' => ['region' => 'Capital Region', 'city' => 'Copenhagen', 'district' => 'Indre By', 'detail' => 'Strøget 1'],
        ],
        'FI' => [
            'zh_CN' => ['region' => '新地区', 'city' => '赫尔辛基', 'district' => '市中心', 'detail' => '曼纳海姆大道 1 号'],
            'en' => ['region' => 'Uusimaa', 'city' => 'Helsinki', 'district' => 'Kluuvi', 'detail' => 'Mannerheimintie 1'],
        ],
        'IE' => [
            'zh_CN' => ['region' => '伦斯特省', 'city' => '都柏林', 'district' => '市中心', 'detail' => '奥康奈尔街 1 号'],
            'en' => ['region' => 'Leinster', 'city' => 'Dublin', 'district' => 'City Centre', 'detail' => "1 O'Connell Street"],
        ],
        'PT' => [
            'zh_CN' => ['region' => '里斯本区', 'city' => '里斯本', 'district' => '市中心', 'detail' => '自由大道 1 号'],
            'en' => ['region' => 'Lisbon District', 'city' => 'Lisbon', 'district' => 'Baixa', 'detail' => 'Avenida da Liberdade 1'],
        ],
        'PL' => [
            'zh_CN' => ['region' => '马佐夫舍省', 'city' => '华沙', 'district' => '市中心', 'detail' => '克拉科夫郊区街 1 号'],
            'en' => ['region' => 'Masovian Voivodeship', 'city' => 'Warsaw', 'district' => 'Śródmieście', 'detail' => 'Krakowskie Przedmieście 1'],
        ],
        'CZ' => [
            'zh_CN' => ['region' => '布拉格', 'city' => '布拉格', 'district' => '老城区', 'detail' => '瓦茨拉夫广场 1 号'],
            'en' => ['region' => 'Prague', 'city' => 'Prague', 'district' => 'Old Town', 'detail' => 'Wenceslas Square 1'],
        ],
        'AU' => [
            'zh_CN' => ['region' => '新南威尔士州', 'city' => '悉尼', 'district' => '市中心', 'detail' => '乔治街 123 号'],
            'en' => ['region' => 'New South Wales', 'city' => 'Sydney', 'district' => 'Sydney CBD', 'detail' => '123 George Street'],
        ],
        'NZ' => [
            'zh_CN' => ['region' => '奥克兰大区', 'city' => '奥克兰', 'district' => '市中心', 'detail' => '皇后街 123 号'],
            'en' => ['region' => 'Auckland Region', 'city' => 'Auckland', 'district' => 'Auckland CBD', 'detail' => '123 Queen Street'],
        ],
        'JP' => [
            'zh_CN' => ['region' => '东京都', 'city' => '东京', 'district' => '涩谷区', 'detail' => '道玄坂 1-1'],
            'en' => ['region' => 'Tokyo', 'city' => 'Tokyo', 'district' => 'Shibuya Ward', 'detail' => '1-1 Dogenzaka'],
        ],
        'KR' => [
            'zh_CN' => ['region' => '首尔特别市', 'city' => '首尔', 'district' => '江南区', 'detail' => '德黑兰路 1 号'],
            'en' => ['region' => 'Seoul', 'city' => 'Seoul', 'district' => 'Gangnam District', 'detail' => '1 Teheran-ro'],
        ],
        'SG' => [
            'zh_CN' => ['region' => '中区', 'city' => '新加坡', 'district' => '市中心', 'detail' => '滨海大道 1 号'],
            'en' => ['region' => 'Central Region', 'city' => 'Singapore', 'district' => 'Downtown Core', 'detail' => '1 Marina Boulevard'],
        ],
        'BR' => [
            'zh_CN' => ['region' => '圣保罗州', 'city' => '圣保罗', 'district' => '贝拉维斯塔区', 'detail' => '保利斯塔大道 1000 号'],
            'en' => ['region' => 'São Paulo', 'city' => 'São Paulo', 'district' => 'Bela Vista', 'detail' => '1000 Avenida Paulista'],
            'pt_BR' => ['region' => 'São Paulo', 'city' => 'São Paulo', 'district' => 'Bela Vista', 'detail' => 'Avenida Paulista, 1000'],
        ],
    ];

    /** @var array<string, array{region: string, city: string, district: string, detail: string}> */
    private const GENERIC = [
        'zh_CN' => ['region' => '示例省', 'city' => '示例市', 'district' => '示例区', 'detail' => '示例路 1 号'],
        'en' => ['region' => 'Example State', 'city' => 'Example City', 'district' => 'Example District', 'detail' => '1 Example Street'],
        'pt_BR' => ['region' => 'Estado de Exemplo', 'city' => 'Cidade de Exemplo', 'district' => 'Bairro de Exemplo', 'detail' => 'Rua Exemplo, 1'],
    ];

    /** 归一化到预览支持的语言键 / normalize to the preview language keys. */
    public static function localeKey(?string $locale): string
    {
        $locale = strtolower(trim((string) $locale));
        if (str_starts_with($locale, 'zh')) {
            return 'zh_CN';
        }
        if (str_starts_with($locale, 'pt')) {
            return 'pt_BR';
        }

        return 'en';
    }

    /**
     * 按国家与语言返回示例地址 / sample address for a country and locale.
     *
     * @return array{region: string, city: string, district: string, detail: string}
     */
    public static function sample(string $country, ?string $locale): array
    {
        $country = strtoupper(trim($country));
        $lang = self::localeKey($locale);

        return self::SAMPLES[$country][$lang] ?? self::GENERIC[$lang];
    }

    /** @return string[] */
    public static function countries(): array
    {
        return array_keys(self::SAMPLES);
    }

    /**
     * @return array{region: string, city: string, district: string, detail: string}
     */
    public static function generic(?string $locale): array
    {
        return self::GENERIC[self::localeKey($locale)];
    }

    /**
     * 按地址格式模板渲染示例地址 / render the sample address with the configured format.
     */
    public static function render(string $format, string $country, ?string $locale): string
    {
        $country = strtoupper(trim($country));
        $lang = self::localeKey($locale);
        $sample = self::sample($country, $locale);

        $countryName = '';
        if (2 === \strlen($country) && ctype_alpha($country)) {
            try {
                $countryName = (string) Countries::getName($country, $lang);
            } catch (\Throwable) {
                $countryName = $country;
            }
        }

        $text = strtr($format, [
            '{country}' => $countryName,
            '{region}' => $sample['region'],
            '{city}' => $sample['city'],
            '{district}' => $sample['district'],
            '{detail}' => $sample['detail'],
        ]);

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }
}
