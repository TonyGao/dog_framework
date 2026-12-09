<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261125132318 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE platform_model_version ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_model_version ALTER entity_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_model_version ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_model_version ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_model_version.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_model_version.entity_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_model_version.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_model_version.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_model_version ADD CONSTRAINT FK_D7AA7A8EF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_model_version ADD CONSTRAINT FK_D7AA7A8EC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('CREATE INDEX IDX_D7AA7A8EF617CBEC ON platform_model_version (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_D7AA7A8EC5F18393 ON platform_model_version (owner_company_id)');
        $this->addSql('ALTER INDEX idx_model_version_entity RENAME TO IDX_D7AA7A8E81257D5D');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER view_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.view_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_view_field_version ADD CONSTRAINT FK_16EF7BEEF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_view_field_version ADD CONSTRAINT FK_16EF7BEEC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('CREATE INDEX IDX_16EF7BEEF617CBEC ON platform_view_field_version (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_16EF7BEEC5F18393 ON platform_view_field_version (owner_company_id)');
        $this->addSql('ALTER INDEX idx_view_field_version_view RENAME TO IDX_16EF7BEE31518C7');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('ALTER TABLE platform_view_field_version DROP CONSTRAINT FK_16EF7BEEF617CBEC');
        $this->addSql('ALTER TABLE platform_view_field_version DROP CONSTRAINT FK_16EF7BEEC5F18393');
        $this->addSql('DROP INDEX IDX_16EF7BEEF617CBEC');
        $this->addSql('DROP INDEX IDX_16EF7BEEC5F18393');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER view_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_view_field_version ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.view_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.owner_corporation_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_view_field_version.owner_company_id IS NULL');
        $this->addSql('ALTER INDEX idx_16ef7bee31518c7 RENAME TO idx_view_field_version_view');
        $this->addSql('ALTER TABLE platform_model_version DROP CONSTRAINT FK_D7AA7A8EF617CBEC');
        $this->addSql('ALTER TABLE platform_model_version DROP CONSTRAINT FK_D7AA7A8EC5F18393');
        $this->addSql('DROP INDEX IDX_D7AA7A8EF617CBEC');
        $this->addSql('DROP INDEX IDX_D7AA7A8EC5F18393');
        $this->addSql('ALTER TABLE platform_model_version ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_model_version ALTER entity_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_model_version ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_model_version ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_model_version.id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_model_version.entity_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_model_version.owner_corporation_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_model_version.owner_company_id IS NULL');
        $this->addSql('ALTER INDEX idx_d7aa7a8e81257d5d RENAME TO idx_model_version_entity');
    }
}
