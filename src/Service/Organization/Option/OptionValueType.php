<?php

namespace App\Service\Organization\Option;

/**
 * 选项值类型 / Option value types.
 */
class OptionValueType
{
    public const STRING = 'string';
    public const INTEGER = 'integer';
    public const DECIMAL = 'decimal';
    public const BOOLEAN = 'boolean';
    public const DATE = 'date';
    public const DATETIME = 'datetime';
    public const TIME = 'time';
    public const JSON = 'json';
    public const REFERENCE = 'reference';

    /** @return string[] */
    public static function all(): array
    {
        return [
            self::STRING,
            self::INTEGER,
            self::DECIMAL,
            self::BOOLEAN,
            self::DATE,
            self::DATETIME,
            self::TIME,
            self::JSON,
            self::REFERENCE,
        ];
    }

    public static function isValid(string $type): bool
    {
        return in_array($type, self::all(), true);
    }
}
