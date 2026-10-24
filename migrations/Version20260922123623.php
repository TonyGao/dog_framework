<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260922123623 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE platform_app_template (id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, code VARCHAR(64) NOT NULL, name VARCHAR(64) NOT NULL, category VARCHAR(64) DEFAULT NULL, spec JSON NOT NULL, is_public BOOLEAN DEFAULT false NOT NULL, install_count INT DEFAULT 0 NOT NULL, owner_employee_id UUID DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_D71DEE6377153098 ON platform_app_template (code)');
        $this->addSql('CREATE INDEX IDX_D71DEE63F617CBEC ON platform_app_template (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_D71DEE63C5F18393 ON platform_app_template (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_app_template.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_template.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_template.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_template.owner_employee_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_connector (id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, name VARCHAR(64) NOT NULL, type VARCHAR(20) NOT NULL, config JSON DEFAULT NULL, secrets_encrypted TEXT DEFAULT NULL, enabled BOOLEAN DEFAULT true NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_E7B04426F617CBEC ON platform_connector (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_E7B04426C5F18393 ON platform_connector (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_connector.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_connector.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_connector.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_workbench (id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, name VARCHAR(64) NOT NULL, scope_type VARCHAR(20) DEFAULT \'global\' NOT NULL, scope_value VARCHAR(64) DEFAULT NULL, layout JSON DEFAULT NULL, is_default BOOLEAN DEFAULT false NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_3102234EF617CBEC ON platform_workbench (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_3102234EC5F18393 ON platform_workbench (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_workbench.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workbench.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workbench.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_workbench_element (id UUID NOT NULL, workbench_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, kind VARCHAR(30) NOT NULL, title VARCHAR(64) DEFAULT NULL, config JSON DEFAULT NULL, sort_order INT DEFAULT NULL, col_span INT DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_26C37CA741FE2CB ON platform_workbench_element (workbench_id)');
        $this->addSql('CREATE INDEX IDX_26C37CA7F617CBEC ON platform_workbench_element (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_26C37CA7C5F18393 ON platform_workbench_element (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_workbench_element.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workbench_element.workbench_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workbench_element.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workbench_element.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_app_template ADD CONSTRAINT FK_D71DEE63F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_template ADD CONSTRAINT FK_D71DEE63C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_connector ADD CONSTRAINT FK_E7B04426F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_connector ADD CONSTRAINT FK_E7B04426C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workbench ADD CONSTRAINT FK_3102234EF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workbench ADD CONSTRAINT FK_3102234EC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workbench_element ADD CONSTRAINT FK_26C37CA741FE2CB FOREIGN KEY (workbench_id) REFERENCES platform_workbench (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workbench_element ADD CONSTRAINT FK_26C37CA7F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workbench_element ADD CONSTRAINT FK_26C37CA7C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('ALTER TABLE platform_app_template DROP CONSTRAINT FK_D71DEE63F617CBEC');
        $this->addSql('ALTER TABLE platform_app_template DROP CONSTRAINT FK_D71DEE63C5F18393');
        $this->addSql('ALTER TABLE platform_connector DROP CONSTRAINT FK_E7B04426F617CBEC');
        $this->addSql('ALTER TABLE platform_connector DROP CONSTRAINT FK_E7B04426C5F18393');
        $this->addSql('ALTER TABLE platform_workbench DROP CONSTRAINT FK_3102234EF617CBEC');
        $this->addSql('ALTER TABLE platform_workbench DROP CONSTRAINT FK_3102234EC5F18393');
        $this->addSql('ALTER TABLE platform_workbench_element DROP CONSTRAINT FK_26C37CA741FE2CB');
        $this->addSql('ALTER TABLE platform_workbench_element DROP CONSTRAINT FK_26C37CA7F617CBEC');
        $this->addSql('ALTER TABLE platform_workbench_element DROP CONSTRAINT FK_26C37CA7C5F18393');
        $this->addSql('DROP TABLE platform_app_template');
        $this->addSql('DROP TABLE platform_connector');
        $this->addSql('DROP TABLE platform_workbench');
        $this->addSql('DROP TABLE platform_workbench_element');
    }
}
