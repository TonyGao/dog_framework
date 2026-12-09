<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261205122813 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add option-set folders and set.folder_id';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE platform_option_folder (id UUID NOT NULL, parent_id UUID DEFAULT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, namespace VARCHAR(32) NOT NULL, name VARCHAR(128) NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_A7D7CBA6727ACA70 ON platform_option_folder (parent_id)');
        $this->addSql('CREATE INDEX IDX_A7D7CBA6F617CBEC ON platform_option_folder (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_A7D7CBA6C5F18393 ON platform_option_folder (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_option_folder.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_folder.parent_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_folder.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_option_folder.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_option_folder ADD CONSTRAINT FK_A7D7CBA6727ACA70 FOREIGN KEY (parent_id) REFERENCES platform_option_folder (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_folder ADD CONSTRAINT FK_A7D7CBA6F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_folder ADD CONSTRAINT FK_A7D7CBA6C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_option_set ADD folder_id UUID DEFAULT NULL');
        $this->addSql('COMMENT ON COLUMN platform_option_set.folder_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_option_set ADD CONSTRAINT FK_289E0038162CB942 FOREIGN KEY (folder_id) REFERENCES platform_option_folder (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('CREATE INDEX IDX_289E0038162CB942 ON platform_option_set (folder_id)');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE platform_option_set DROP CONSTRAINT FK_289E0038162CB942');
        $this->addSql('ALTER TABLE platform_option_folder DROP CONSTRAINT FK_A7D7CBA6727ACA70');
        $this->addSql('ALTER TABLE platform_option_folder DROP CONSTRAINT FK_A7D7CBA6F617CBEC');
        $this->addSql('ALTER TABLE platform_option_folder DROP CONSTRAINT FK_A7D7CBA6C5F18393');
        $this->addSql('DROP TABLE platform_option_folder');
        $this->addSql('DROP INDEX IDX_289E0038162CB942');
        $this->addSql('ALTER TABLE platform_option_set DROP folder_id');
    }
}
