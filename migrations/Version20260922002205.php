<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20260922002205 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE TABLE platform_workflow (id UUID NOT NULL, form_view_id UUID DEFAULT NULL, entity_id UUID DEFAULT NULL, app_id UUID DEFAULT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, name VARCHAR(64) NOT NULL, spec JSON NOT NULL, version INT DEFAULT 1 NOT NULL, enabled BOOLEAN DEFAULT true NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_E0B59804327978FC ON platform_workflow (form_view_id)');
        $this->addSql('CREATE INDEX IDX_E0B5980481257D5D ON platform_workflow (entity_id)');
        $this->addSql('CREATE INDEX IDX_E0B598047987212D ON platform_workflow (app_id)');
        $this->addSql('CREATE INDEX IDX_E0B59804F617CBEC ON platform_workflow (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_E0B59804C5F18393 ON platform_workflow (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_workflow.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow.form_view_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow.entity_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow.app_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_workflow_instance (id UUID NOT NULL, workflow_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, business_entity VARCHAR(100) DEFAULT NULL, business_id VARCHAR(64) DEFAULT NULL, current_node_key VARCHAR(64) DEFAULT NULL, status VARCHAR(20) DEFAULT \'draft\' NOT NULL, data JSON DEFAULT NULL, started_by UUID DEFAULT NULL, started_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, finished_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_A97071732C7C2CBA ON platform_workflow_instance (workflow_id)');
        $this->addSql('CREATE INDEX IDX_A9707173F617CBEC ON platform_workflow_instance (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_A9707173C5F18393 ON platform_workflow_instance (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_workflow_instance.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_instance.workflow_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_instance.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_instance.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_instance.started_by IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_workflow_node (id UUID NOT NULL, workflow_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, node_key VARCHAR(64) NOT NULL, type VARCHAR(20) NOT NULL, name VARCHAR(64) DEFAULT NULL, assignee JSON DEFAULT NULL, condition_expr TEXT DEFAULT NULL, field_perm JSON DEFAULT NULL, timeout_hours INT DEFAULT NULL, sort_order INT DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_C8C538C22C7C2CBA ON platform_workflow_node (workflow_id)');
        $this->addSql('CREATE INDEX IDX_C8C538C2F617CBEC ON platform_workflow_node (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_C8C538C2C5F18393 ON platform_workflow_node (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX workflow_node_unique ON platform_workflow_node (workflow_id, node_key)');
        $this->addSql('COMMENT ON COLUMN platform_workflow_node.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_node.workflow_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_node.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_node.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('CREATE TABLE platform_workflow_task (id UUID NOT NULL, instance_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, node_key VARCHAR(64) NOT NULL, assignee_type VARCHAR(20) DEFAULT NULL, assignee_id VARCHAR(64) DEFAULT NULL, action VARCHAR(20) DEFAULT \'pending\' NOT NULL, comment TEXT DEFAULT NULL, acted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, status VARCHAR(20) DEFAULT \'pending\' NOT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_1FC40BA23A51721D ON platform_workflow_task (instance_id)');
        $this->addSql('CREATE INDEX IDX_1FC40BA2F617CBEC ON platform_workflow_task (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_1FC40BA2C5F18393 ON platform_workflow_task (owner_company_id)');
        $this->addSql('CREATE INDEX workflow_task_assignee_idx ON platform_workflow_task (assignee_id, status)');
        $this->addSql('COMMENT ON COLUMN platform_workflow_task.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_task.instance_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_task.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_workflow_task.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('ALTER TABLE platform_workflow ADD CONSTRAINT FK_E0B59804327978FC FOREIGN KEY (form_view_id) REFERENCES platform_view (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow ADD CONSTRAINT FK_E0B5980481257D5D FOREIGN KEY (entity_id) REFERENCES platform_entity (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow ADD CONSTRAINT FK_E0B598047987212D FOREIGN KEY (app_id) REFERENCES platform_app (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow ADD CONSTRAINT FK_E0B59804F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow ADD CONSTRAINT FK_E0B59804C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_instance ADD CONSTRAINT FK_A97071732C7C2CBA FOREIGN KEY (workflow_id) REFERENCES platform_workflow (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_instance ADD CONSTRAINT FK_A9707173F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_instance ADD CONSTRAINT FK_A9707173C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_node ADD CONSTRAINT FK_C8C538C22C7C2CBA FOREIGN KEY (workflow_id) REFERENCES platform_workflow (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_node ADD CONSTRAINT FK_C8C538C2F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_node ADD CONSTRAINT FK_C8C538C2C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_task ADD CONSTRAINT FK_1FC40BA23A51721D FOREIGN KEY (instance_id) REFERENCES platform_workflow_instance (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_task ADD CONSTRAINT FK_1FC40BA2F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_workflow_task ADD CONSTRAINT FK_1FC40BA2C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('ALTER TABLE platform_workflow DROP CONSTRAINT FK_E0B59804327978FC');
        $this->addSql('ALTER TABLE platform_workflow DROP CONSTRAINT FK_E0B5980481257D5D');
        $this->addSql('ALTER TABLE platform_workflow DROP CONSTRAINT FK_E0B598047987212D');
        $this->addSql('ALTER TABLE platform_workflow DROP CONSTRAINT FK_E0B59804F617CBEC');
        $this->addSql('ALTER TABLE platform_workflow DROP CONSTRAINT FK_E0B59804C5F18393');
        $this->addSql('ALTER TABLE platform_workflow_instance DROP CONSTRAINT FK_A97071732C7C2CBA');
        $this->addSql('ALTER TABLE platform_workflow_instance DROP CONSTRAINT FK_A9707173F617CBEC');
        $this->addSql('ALTER TABLE platform_workflow_instance DROP CONSTRAINT FK_A9707173C5F18393');
        $this->addSql('ALTER TABLE platform_workflow_node DROP CONSTRAINT FK_C8C538C22C7C2CBA');
        $this->addSql('ALTER TABLE platform_workflow_node DROP CONSTRAINT FK_C8C538C2F617CBEC');
        $this->addSql('ALTER TABLE platform_workflow_node DROP CONSTRAINT FK_C8C538C2C5F18393');
        $this->addSql('ALTER TABLE platform_workflow_task DROP CONSTRAINT FK_1FC40BA23A51721D');
        $this->addSql('ALTER TABLE platform_workflow_task DROP CONSTRAINT FK_1FC40BA2F617CBEC');
        $this->addSql('ALTER TABLE platform_workflow_task DROP CONSTRAINT FK_1FC40BA2C5F18393');
        $this->addSql('DROP TABLE platform_workflow');
        $this->addSql('DROP TABLE platform_workflow_instance');
        $this->addSql('DROP TABLE platform_workflow_node');
        $this->addSql('DROP TABLE platform_workflow_task');
    }
}
