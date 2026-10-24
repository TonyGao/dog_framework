<?php

namespace App\Service\Organization\Option;

/**
 * 选项值转换器 / Option value converter.
 *
 * 统一把输入解析为强类型，再输出**规范串**；库内只存规范串，因此类型只是语义元数据。
 * Parses inputs to a typed value and emits a canonical string; storage only holds the
 * canonical string, so the type is metadata — compatible type changes are lossless.
 */
class OptionValueConverter
{
    public function parse(string $raw, string $type, array $config = []): mixed
    {
        $raw = trim($raw);
        switch ($type) {
            case OptionValueType::INTEGER:
                if (!preg_match('/^-?\d+$/', $raw)) {
                    throw new \InvalidArgumentException('option.err.invalid_integer');
                }

                return (int) $raw;

            case OptionValueType::DECIMAL:
                if (!is_numeric($raw)) {
                    throw new \InvalidArgumentException('option.err.invalid_decimal');
                }

                return (float) $raw;

            case OptionValueType::BOOLEAN:
                $true = (string) ($config['trueValue'] ?? 'true');
                $false = (string) ($config['falseValue'] ?? 'false');
                $lower = mb_strtolower($raw);
                if (in_array($lower, ['true', '1', 'yes', 'y', '是', mb_strtolower($true)], true)) {
                    return true;
                }
                if (in_array($lower, ['false', '0', 'no', 'n', '否', mb_strtolower($false)], true)) {
                    return false;
                }
                throw new \InvalidArgumentException('option.err.invalid_boolean');

            case OptionValueType::DATE:
            case OptionValueType::DATETIME:
            case OptionValueType::TIME:
                $ts = strtotime($raw);
                if ($ts === false) {
                    throw new \InvalidArgumentException('option.err.invalid_date');
                }

                return $ts;

            case OptionValueType::JSON:
                $decoded = json_decode($raw, true);
                if (json_last_error() !== JSON_ERROR_NONE) {
                    throw new \InvalidArgumentException('option.err.invalid_json');
                }

                return $decoded;

            case OptionValueType::REFERENCE:
                return mb_strtolower(str_replace('-', '', $raw));

            case OptionValueType::STRING:
            default:
                return $raw;
        }
    }

    public function canonicalize(mixed $typed, string $type, array $config = []): string
    {
        switch ($type) {
            case OptionValueType::INTEGER:
                return (string) (int) $typed;

            case OptionValueType::DECIMAL:
                $scale = (int) ($config['scale'] ?? 2);

                return number_format((float) $typed, $scale, '.', '');

            case OptionValueType::BOOLEAN:
                return $typed ? 'true' : 'false';

            case OptionValueType::DATE:
                return date('Y-m-d', (int) $typed);

            case OptionValueType::DATETIME:
                return date('Y-m-d H:i:s', (int) $typed);

            case OptionValueType::TIME:
                return date('H:i:s', (int) $typed);

            case OptionValueType::JSON:
                return json_encode($typed, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            case OptionValueType::REFERENCE:
            case OptionValueType::STRING:
            default:
                return (string) $typed;
        }
    }

    public function toCanonical(string $raw, string $type, array $config = []): string
    {
        return $this->canonicalize($this->parse($raw, $type, $config), $type, $config);
    }

    public function display(string $canonical, string $type, array $config = []): string
    {
        return $canonical;
    }

    /** allowed | lossy | forbidden */
    public function compatibility(string $from, string $to): string
    {
        if ($from === $to) {
            return 'allowed';
        }
        $numeric = [OptionValueType::INTEGER, OptionValueType::DECIMAL];
        $dateLike = [OptionValueType::DATE, OptionValueType::DATETIME, OptionValueType::TIME];
        $scalar = [OptionValueType::STRING, OptionValueType::INTEGER, OptionValueType::DECIMAL, OptionValueType::BOOLEAN, OptionValueType::DATE, OptionValueType::DATETIME, OptionValueType::TIME, OptionValueType::REFERENCE];

        if ($from === OptionValueType::DATE && $to === OptionValueType::DATETIME) {
            return 'allowed';
        }
        if ($from === OptionValueType::DATETIME && $to === OptionValueType::DATE) {
            return 'lossy';
        }
        if ($from === OptionValueType::DECIMAL && $to === OptionValueType::INTEGER) {
            return 'lossy';
        }
        if ($from === OptionValueType::JSON && in_array($to, $scalar, true)) {
            return 'forbidden';
        }
        if ($from === OptionValueType::TIME && in_array($to, [OptionValueType::DATE, OptionValueType::DATETIME], true)) {
            return 'forbidden';
        }
        // 数值与日期互转语义不匹配 / numeric vs date are semantically incompatible
        if ((in_array($from, $numeric, true) && in_array($to, $dateLike, true))
            || (in_array($from, $dateLike, true) && in_array($to, $numeric, true))) {
            return 'forbidden';
        }

        return 'allowed';
    }

    /** @return array{ok:bool,value:?string,lossy:bool,error:?string} */
    public function convert(string $canonical, string $from, string $to, array $config = []): array
    {
        if ($this->compatibility($from, $to) === 'forbidden') {
            return ['ok' => false, 'value' => null, 'lossy' => false, 'error' => 'option.err.incompatible_type'];
        }
        try {
            $typed = $this->parse($canonical, $from);
            if (OptionValueType::BOOLEAN === $from) {
                $typed = $typed ? '1' : '0';
            }
            $value = $this->canonicalize($typed, $to);
            $lossy = $this->compatibility($from, $to) === 'lossy'
                || (OptionValueType::DECIMAL === $from && $canonical !== $value);

            return ['ok' => true, 'value' => $value, 'lossy' => $lossy, 'error' => null];
        } catch (\Throwable $e) {
            return ['ok' => false, 'value' => null, 'lossy' => false, 'error' => $e->getMessage()];
        }
    }
}
