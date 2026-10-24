<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260927062335 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE platform_form_data (id UUID NOT NULL, view_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, owner_class VARCHAR(191) NOT NULL, owner_id VARCHAR(64) NOT NULL, field_name VARCHAR(191) NOT NULL, value JSON DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_CAEEF63C31518C7 ON platform_form_data (view_id)');
        $this->addSql('CREATE INDEX IDX_CAEEF63CF617CBEC ON platform_form_data (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_CAEEF63CC5F18393 ON platform_form_data (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX uniq_form_data_key ON platform_form_data (view_id, owner_class, owner_id, field_name)');
        $this->addSql('COMMENT ON COLUMN platform_form_data.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_form_data.view_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_form_data.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_form_data.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_form_data ADD CONSTRAINT FK_CAEEF63C31518C7 FOREIGN KEY (view_id) REFERENCES platform_view (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_form_data ADD CONSTRAINT FK_CAEEF63CF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_form_data ADD CONSTRAINT FK_CAEEF63CC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('ALTER TABLE platform_form_data DROP CONSTRAINT FK_CAEEF63C31518C7');
        $this->addSql('ALTER TABLE platform_form_data DROP CONSTRAINT FK_CAEEF63CF617CBEC');
        $this->addSql('ALTER TABLE platform_form_data DROP CONSTRAINT FK_CAEEF63CC5F18393');
        $this->addSql('DROP TABLE platform_form_data');
    }
}
