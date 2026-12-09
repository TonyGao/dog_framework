<?php

namespace App\Service\Form;

/**
 * 电话正则清洗 / phone regex sanitizer.
 *
 * 把 AI 输出规范成可安全用于 PHP `preg_match` 的正则主体（不含分隔符/锚点），
 * 拒绝递归、超大表达式等危险或无效输入。
 * Normalizes AI output into a PCRE body safe for preg_match, rejecting recursion,
 * oversized expressions and invalid patterns.
 */
class PhoneRuleSanitizer
{
    private const MAX_LENGTH = 200;

    public function normalize(string $regex): ?string
    {
        $regex = trim($regex);
        if ('' === $regex) {
            return null;
        }

        // 去掉整段分隔符（如 /.../u、~...~）/ strip delimiters when the model returns a full pattern
        if (preg_match('#^([/~\#%!])(.+)\1[a-z]*$#s', $regex, $m)) {
            $regex = $m[2];
        }

        // 去掉锚点，运行时统一包 ~^(?:...)?$ / strip anchors
        if (str_starts_with($regex, '^')) {
            $regex = substr($regex, 1);
        }
        if (str_ends_with($regex, '$') && !str_ends_with($regex, '\\$')) {
            $regex = substr($regex, 0, -1);
        }
        $regex = trim($regex);

        if ('' === $regex || \strlen($regex) > self::MAX_LENGTH) {
            return null;
        }
        if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $regex)) {
            return null;
        }

        // 明确拒绝递归/子例程/调出表达式 / reject recursion, subroutines and verbs
        foreach (['(?R', '(?0', '(?1', '(?&', '(?P>', '\\g<', '(*'] as $token) {
            if (str_contains($regex, $token)) {
                return null;
            }
        }

        $compiled = '~^(?:'.str_replace('~', '\\~', $regex).')?$~';
        if (false === @preg_match($compiled, '') || false === @preg_match($compiled, '123456')) {
            return null;
        }

        return $regex;
    }

    /**
     * 用清洗后的规则判断示例是否有效 / whether an example matches the rule.
     */
    public function matches(string $regex, string $value): bool
    {
        $compiled = '~^(?:'.str_replace('~', '\\~', $regex).')?$~';

        return 1 === @preg_match($compiled, $value);
    }
}
