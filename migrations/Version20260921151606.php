<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260921151606 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Sync pre-existing schema drift (uuid comments on ai tables; platform_llm_role NOT NULL/FK/index)';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER session_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.session_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_ai_operation_log ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_operation_log ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_operation_log ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_ai_operation_log.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_ai_operation_log.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_ai_operation_log.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_llm_role ALTER provider_id TYPE UUID');
        // 回填历史 NULL 时间戳，再收紧为 NOT NULL / backfill legacy NULL timestamps before SET NOT NULL
        $this->addSql('UPDATE platform_llm_role SET created_at = NOW() WHERE created_at IS NULL');
        $this->addSql('UPDATE platform_llm_role SET updated_at = NOW() WHERE updated_at IS NULL');
        $this->addSql('ALTER TABLE platform_llm_role ALTER created_at SET NOT NULL');
        $this->addSql('ALTER TABLE platform_llm_role ALTER updated_at SET NOT NULL');
        $this->addSql('ALTER TABLE platform_llm_role ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_llm_role ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_llm_role.provider_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_llm_role.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_llm_role.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_llm_role ADD CONSTRAINT FK_53045DF6A53A8AA FOREIGN KEY (provider_id) REFERENCES platform_llm_provider (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_llm_role ADD CONSTRAINT FK_53045DF6F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_llm_role ADD CONSTRAINT FK_53045DF6C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('CREATE INDEX IDX_53045DF6A53A8AA ON platform_llm_role (provider_id)');
        $this->addSql('CREATE INDEX IDX_53045DF6F617CBEC ON platform_llm_role (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_53045DF6C5F18393 ON platform_llm_role (owner_company_id)');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE platform_llm_role DROP CONSTRAINT FK_53045DF6A53A8AA');
        $this->addSql('ALTER TABLE platform_llm_role DROP CONSTRAINT FK_53045DF6F617CBEC');
        $this->addSql('ALTER TABLE platform_llm_role DROP CONSTRAINT FK_53045DF6C5F18393');
        $this->addSql('DROP INDEX IDX_53045DF6A53A8AA');
        $this->addSql('DROP INDEX IDX_53045DF6F617CBEC');
        $this->addSql('DROP INDEX IDX_53045DF6C5F18393');
        $this->addSql('ALTER TABLE platform_llm_role ALTER provider_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_llm_role ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_llm_role ALTER owner_company_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_llm_role ALTER created_at DROP NOT NULL');
        $this->addSql('ALTER TABLE platform_llm_role ALTER updated_at DROP NOT NULL');
        $this->addSql('COMMENT ON COLUMN platform_llm_role.provider_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_llm_role.owner_corporation_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_llm_role.owner_company_id IS NULL');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER session_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_chat_message ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.session_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.owner_corporation_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_ai_chat_message.owner_company_id IS NULL');
        $this->addSql('ALTER TABLE platform_ai_operation_log ALTER id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_operation_log ALTER owner_corporation_id TYPE UUID');
        $this->addSql('ALTER TABLE platform_ai_operation_log ALTER owner_company_id TYPE UUID');
        $this->addSql('COMMENT ON COLUMN platform_ai_operation_log.id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_ai_operation_log.owner_corporation_id IS NULL');
        $this->addSql('COMMENT ON COLUMN platform_ai_operation_log.owner_company_id IS NULL');
    }
}
