<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * 部门选择器全路径显示：为部门增加可空的 show_full_path 覆盖列。
 * Department display path: add nullable show_full_path override column.
 */
final class Version20260925120000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add org_department.show_full_path nullable override';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE org_department ADD show_full_path BOOLEAN DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE org_department DROP show_full_path');
    }
}
