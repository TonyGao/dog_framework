<?php

namespace App\Service\System;

use Symfony\Component\Intl\Languages;

/**
 * 语言名称统一输出 / Unified language display names.
 *
 * symfony/intl 的 zh_CN 数据缺少部分稀有语言的中文名称（回落为英文），
 * 这里对简体中文界面补齐这些缺失项；已有的中文名称和其他语言保持 CLDR 原样。
 * symfony/intl zh_CN lacks Chinese names for some rare languages (falls back to English);
 * fill those gaps for Simplified Chinese locales while keeping other CLDR names intact.
 */
final class LanguageNames
{
    /** @var array<string, string> */
    private const ZH_HANS_OVERRIDES = [
        'akz' => '阿拉巴马文',
        'arq' => '阿尔及利亚阿拉伯文',
        'ase' => '美国手语',
        'njo' => '阿沃那加文',
        'aro' => '阿拉奥纳文',
        'frp' => '法兰克-普罗旺斯文',
        'bfq' => '巴达加文',
        'bqi' => '巴赫蒂亚里文',
        'bjn' => '班亚尔文',
        'bbc' => '巴塔克托巴文',
        'bar' => '巴伐利亚文',
        'bew' => '贝塔维文',
        'bpy' => '比什奴普莱利亚文',
        'brh' => '布拉维文',
        'cps' => '卡皮兹文',
        'dtp' => '中部杜顺文',
        'esu' => '中尤皮克文',
        'cic' => '契卡索文',
        'qug' => '钦博拉索海兰盖丘亚文',
        'arz' => '埃及阿拉伯文',
        'egl' => '埃米利安文',
        'ext' => '埃斯特雷马杜拉文',
        'hif' => '斐济印地文',
        'gur' => '弗拉弗拉文',
        'aln' => '盖格阿尔巴尼亚文',
        'glk' => '吉拉基文',
        'hnj' => '赫蒙语（Njua）',
        'izh' => '英格里亚文',
        'jam' => '牙买加克里奥尔英文',
        'jut' => '日德兰文',
        'ken' => '肯扬文',
        'khw' => '科瓦文',
        'sjd' => '基尔丁萨米语',
        'krj' => '基那来阿文',
        'kiu' => '北扎扎其文',
        'avk' => '科塔瓦文',
        'kri' => '塞拉利昂克里奥尔文',
        'lld' => '拉定文',
        'ltg' => '拉特加莱文',
        'lzz' => '拉兹文',
        'lfn' => '新共同语言',
        'lzh' => '文言文',
        'liv' => '利伏尼亚文',
        'sli' => '下西利西亚文',
        'vmf' => '美茵-法兰克尼亚文',
        'mid' => '曼达语',
        'mwv' => '明打威文',
        'xmf' => '明格列尔文',
        'ary' => '摩洛哥阿拉伯文',
        'ttt' => '穆斯林塔特文',
        'nov' => '诺维亚文',
        'pfl' => '普法尔茨德文',
        'pdc' => '宾夕法尼亚德文',
        'pcd' => '庇卡底文',
        'sje' => '皮特萨米语',
        'pdt' => '门诺低地德文',
        'pnt' => '旁狄希腊文',
        'rej' => '雷让语',
        'rgn' => '罗马格诺里文',
        'rtm' => '罗图马岛文',
        'rug' => '罗维阿纳文',
        'rue' => '卢森尼亚文',
        'sgs' => '萨莫吉希亚文',
        'sdc' => '萨丁尼亚-萨萨里文',
        'stq' => '沙特菲士兰文',
        'sly' => '塞拉亚文',
        'sei' => '瑟里文',
        'saz' => '索拉什特拉文',
        'blt' => '黑傣语',
        'tly' => '塔里什文',
        'fit' => '托尔讷芬兰文',
        'tkr' => '查库尔文',
        'tsd' => '特萨克尼恩文',
        'tcy' => '图卢文',
        'aeb' => '突尼斯阿拉伯文',
        'tru' => '图罗尤文',
        'sju' => '于默萨米语',
        'nnp' => '万乔语',
        'guc' => '瓦尤文',
        'vls' => '西佛兰德文',
        'apw' => '西阿帕奇语',
        'mrj' => '西马里文',
        'zea' => '西兰文',
        'gbz' => '索罗亚斯德教达里文',
    ];

    public static function isSimplifiedChinese(?string $locale): bool
    {
        $locale = strtolower(str_replace('-', '_', trim((string) $locale)));
        if ('' === $locale) {
            return false;
        }
        if (\in_array($locale, ['zh', 'zh_cn', 'zh_sg'], true) || str_starts_with($locale, 'zh_hans')) {
            return true;
        }
        if (str_starts_with($locale, 'zh_hant')
            || \in_array($locale, ['zh_tw', 'zh_hk', 'zh_mo'], true)
            || str_starts_with($locale, 'zh_tw_')
            || str_starts_with($locale, 'zh_hk_')
            || str_starts_with($locale, 'zh_mo_')) {
            return false;
        }

        return str_starts_with($locale, 'zh_');
    }

    /**
     * @return array<string, string>
     */
    public static function names(?string $locale = null): array
    {
        try {
            $names = Languages::getNames($locale);
        } catch (\Throwable) {
            try {
                $names = Languages::getNames('en');
            } catch (\Throwable) {
                return [];
            }
        }

        if (self::isSimplifiedChinese($locale)) {
            foreach (self::ZH_HANS_OVERRIDES as $code => $label) {
                if (isset($names[$code]) && 1 === preg_match('/^[\x20-\x7E]+$/', (string) $names[$code])) {
                    $names[$code] = $label;
                }
            }
        }

        return $names;
    }

    public static function name(string $code, ?string $locale = null): string
    {
        $names = self::names($locale);
        $code = strtolower(str_replace('-', '_', trim($code)));

        return (string) ($names[$code] ?? $code);
    }
}
