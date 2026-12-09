<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * 模型版本表 / Model version snapshots.
 *
 * 每次表单模型发布记录一份 schema 快照（§5.5）。
 */
final class Version20261125130000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add platform_model_version for published form model snapshots';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE platform_model_version (
            id UUID NOT NULL,
            entity_id UUID NOT NULL,
            model_key VARCHAR(191) NOT NULL,
            version VARCHAR(32) NOT NULL,
            schema JSON DEFAULT NULL,
            checksum VARCHAR(64) DEFAULT NULL,
            class_path VARCHAR(255) DEFAULT NULL,
            table_name VARCHAR(80) NOT NULL,
            release_id VARCHAR(64) DEFAULT NULL,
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
        $this->addSql('CREATE UNIQUE INDEX uniq_model_version ON platform_model_version (entity_id, version)');
        $this->addSql('CREATE INDEX idx_model_version_entity ON platform_model_version (entity_id)');
        $this->addSql('ALTER TABLE platform_model_version ADD CONSTRAINT fk_model_version_entity FOREIGN KEY (entity_id) REFERENCES platform_entity (id) ON DELETE CASCADE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE platform_model_version DROP CONSTRAINT fk_model_version_entity');
        $this->addSql('DROP TABLE platform_model_version');
    }
}
