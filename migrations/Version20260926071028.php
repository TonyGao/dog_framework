<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260926071028 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE platform_option_item (id UUID NOT NULL, set_id UUID NOT NULL, parent_id UUID DEFAULT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, value VARCHAR(255) NOT NULL, value_type VARCHAR(20) NOT NULL, typed_value JSON DEFAULT NULL, label VARCHAR(128) NOT NULL, labels JSON DEFAULT NULL, level INT DEFAULT 0 NOT NULL, path VARCHAR(512) DEFAULT NULL, color VARCHAR(20) DEFAULT NULL, icon VARCHAR(64) DEFAULT NULL, sort_order INT DEFAULT 0 NOT NULL, state BOOLEAN DEFAULT true NOT NULL, extra JSON DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_B8B2895A10FB0D18 ON platform_option_item (set_id)');
        $this->addSql('CREATE INDEX IDX_B8B2895A727ACA70 ON platform_option_item (parent_id)');
        $this->addSql('CREATE INDEX IDX_B8B2895AF617CBEC ON platform_option_item (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_B8B2895AC5F18393 ON platform_option_item (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX uniq_option_item_value ON platform_option_item (set_id, value)');
        $this->addSql('COMMENT ON COLUMN platform_option_item.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_item.set_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_item.parent_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_item.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_item.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_option_set (id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, code VARCHAR(128) NOT NULL, name VARCHAR(128) NOT NULL, namespace VARCHAR(32) NOT NULL, scope VARCHAR(20) NOT NULL, is_system BOOLEAN DEFAULT false NOT NULL, cascade BOOLEAN DEFAULT false NOT NULL, value_type VARCHAR(20) NOT NULL, value_config JSON DEFAULT NULL, description TEXT DEFAULT NULL, state BOOLEAN DEFAULT true NOT NULL, extra JSON DEFAULT NULL, current_version INT DEFAULT NULL, draft_rev INT DEFAULT 0 NOT NULL, published_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, status VARCHAR(20) DEFAULT \'draft\' NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_289E0038F617CBEC ON platform_option_set (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_289E0038C5F18393 ON platform_option_set (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX uniq_option_set_code ON platform_option_set (code)');
        $this->addSql('COMMENT ON COLUMN platform_option_set.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_set.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_set.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_option_set_version (id UUID NOT NULL, set_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, version INT NOT NULL, value_type VARCHAR(20) NOT NULL, value_config JSON DEFAULT NULL, cascade BOOLEAN DEFAULT false NOT NULL, snapshot JSON NOT NULL, checksum VARCHAR(64) NOT NULL, status VARCHAR(20) DEFAULT \'published\' NOT NULL, note VARCHAR(255) DEFAULT NULL, published_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, published_by VARCHAR(64) DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_4BA1698010FB0D18 ON platform_option_set_version (set_id)');
        $this->addSql('CREATE INDEX IDX_4BA16980F617CBEC ON platform_option_set_version (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_4BA16980C5F18393 ON platform_option_set_version (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX uniq_option_set_version ON platform_option_set_version (set_id, version)');
        $this->addSql('COMMENT ON COLUMN platform_option_set_version.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_set_version.set_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_set_version.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_set_version.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_option_item ADD CONSTRAINT FK_B8B2895A10FB0D18 FOREIGN KEY (set_id) REFERENCES platform_option_set (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_item ADD CONSTRAINT FK_B8B2895A727ACA70 FOREIGN KEY (parent_id) REFERENCES platform_option_item (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_item ADD CONSTRAINT FK_B8B2895AF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_item ADD CONSTRAINT FK_B8B2895AC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_set ADD CONSTRAINT FK_289E0038F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_set ADD CONSTRAINT FK_289E0038C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_set_version ADD CONSTRAINT FK_4BA1698010FB0D18 FOREIGN KEY (set_id) REFERENCES platform_option_set (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_set_version ADD CONSTRAINT FK_4BA16980F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_set_version ADD CONSTRAINT FK_4BA16980C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('ALTER TABLE platform_option_item DROP CONSTRAINT FK_B8B2895A10FB0D18');
        $this->addSql('ALTER TABLE platform_option_item DROP CONSTRAINT FK_B8B2895A727ACA70');
        $this->addSql('ALTER TABLE platform_option_item DROP CONSTRAINT FK_B8B2895AF617CBEC');
        $this->addSql('ALTER TABLE platform_option_item DROP CONSTRAINT FK_B8B2895AC5F18393');
        $this->addSql('ALTER TABLE platform_option_set DROP CONSTRAINT FK_289E0038F617CBEC');
        $this->addSql('ALTER TABLE platform_option_set DROP CONSTRAINT FK_289E0038C5F18393');
        $this->addSql('ALTER TABLE platform_option_set_version DROP CONSTRAINT FK_4BA1698010FB0D18');
        $this->addSql('ALTER TABLE platform_option_set_version DROP CONSTRAINT FK_4BA16980F617CBEC');
        $this->addSql('ALTER TABLE platform_option_set_version DROP CONSTRAINT FK_4BA16980C5F18393');
        $this->addSql('DROP TABLE platform_option_item');
        $this->addSql('DROP TABLE platform_option_set');
        $this->addSql('DROP TABLE platform_option_set_version');
    }
}
