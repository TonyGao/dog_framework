<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * 视图字段版本快照表 / View field version snapshots.
 *
 * 每个视图版本一份不可变字段快照，供版本冻结与实例钉定使用（§10.8）。
 */
final class Version20261125090000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add platform_view_field_version for per-version field snapshots';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE platform_view_field_version (
            id UUID NOT NULL,
            view_id UUID NOT NULL,
            version VARCHAR(32) NOT NULL,
            snapshot JSON DEFAULT NULL,
            checksum VARCHAR(64) DEFAULT NULL,
            frozen BOOLEAN DEFAULT false NOT NULL,
            seeded BOOLEAN DEFAULT false NOT NULL,
            frozen_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL,
            owner_corporation_id UUID DEFAULT NULL,
            owner_company_id UUID DEFAULT NULL,
            order_num INT DEFAULT NULL,
            deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL,
            created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL,
            updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL,
            created_by VARCHAR(255) DEFAULT NULL,
            updated_by VARCHAR(255) DEFAULT NULL,
            PRIMARY KEY(id)
        )');
        $this->addSql('CREATE UNIQUE INDEX uniq_view_field_version ON platform_view_field_version (view_id, version)');
        $this->addSql('CREATE INDEX idx_view_field_version_view ON platform_view_field_version (view_id)');
        $this->addSql('ALTER TABLE platform_view_field_version ADD CONSTRAINT fk_view_field_version_view FOREIGN KEY (view_id) REFERENCES platform_view (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE platform_view_field_version DROP CONSTRAINT fk_view_field_version_view');
        $this->addSql('DROP TABLE platform_view_field_version');
    }
}
