<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260922130057 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE app_entity_generated_expense_claim (id UUID NOT NULL, applicant_id UUID DEFAULT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, title VARCHAR(255) DEFAULT NULL, amount NUMERIC(12, 2) DEFAULT NULL, category VARCHAR(191) DEFAULT NULL, remark TEXT DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_EE09C4FA97139001 ON app_entity_generated_expense_claim (applicant_id)');
        $this->addSql('CREATE INDEX IDX_EE09C4FAF617CBEC ON app_entity_generated_expense_claim (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_EE09C4FAC5F18393 ON app_entity_generated_expense_claim (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN app_entity_generated_expense_claim.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN app_entity_generated_expense_claim.applicant_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN app_entity_generated_expense_claim.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN app_entity_generated_expense_claim.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_app_category (id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, name VARCHAR(64) NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_4631E8215E237E06 ON platform_app_category (name)');
        $this->addSql('CREATE INDEX IDX_4631E821F617CBEC ON platform_app_category (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_4631E821C5F18393 ON platform_app_category (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_app_category.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_category.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_category.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE app_entity_generated_expense_claim ADD CONSTRAINT FK_EE09C4FA97139001 FOREIGN KEY (applicant_id) REFERENCES org_employee (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE app_entity_generated_expense_claim ADD CONSTRAINT FK_EE09C4FAF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE app_entity_generated_expense_claim ADD CONSTRAINT FK_EE09C4FAC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_category ADD CONSTRAINT FK_4631E821F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_category ADD CONSTRAINT FK_4631E821C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_template DROP CONSTRAINT fk_d71dee63c5f18393');
        $this->addSql('ALTER TABLE platform_app_template DROP CONSTRAINT fk_d71dee63f617cbec');
        $this->addSql('DROP TABLE platform_app_template');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('CREATE TABLE platform_app_template (id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, code VARCHAR(64) NOT NULL, name VARCHAR(64) NOT NULL, category VARCHAR(64) DEFAULT NULL, spec JSON NOT NULL, is_public BOOLEAN DEFAULT false NOT NULL, install_count INT DEFAULT 0 NOT NULL, owner_employee_id UUID DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX idx_d71dee63c5f18393 ON platform_app_template (owner_company_id)');
        $this->addSql('CREATE INDEX idx_d71dee63f617cbec ON platform_app_template (owner_corporation_id)');
        $this->addSql('CREATE UNIQUE INDEX uniq_d71dee6377153098 ON platform_app_template (code)');
        $this->addSql('COMMENT ON COLUMN platform_app_template.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_template.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_template.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_template.owner_employee_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_app_template ADD CONSTRAINT fk_d71dee63c5f18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_template ADD CONSTRAINT fk_d71dee63f617cbec FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE app_entity_generated_expense_claim DROP CONSTRAINT FK_EE09C4FA97139001');
        $this->addSql('ALTER TABLE app_entity_generated_expense_claim DROP CONSTRAINT FK_EE09C4FAF617CBEC');
        $this->addSql('ALTER TABLE app_entity_generated_expense_claim DROP CONSTRAINT FK_EE09C4FAC5F18393');
        $this->addSql('ALTER TABLE platform_app_category DROP CONSTRAINT FK_4631E821F617CBEC');
        $this->addSql('ALTER TABLE platform_app_category DROP CONSTRAINT FK_4631E821C5F18393');
        $this->addSql('DROP TABLE app_entity_generated_expense_claim');
        $this->addSql('DROP TABLE platform_app_category');
    }
}
