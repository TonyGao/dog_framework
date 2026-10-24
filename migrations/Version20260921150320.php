<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * 应用构建器 M0：应用容器四表 / App builder M0: application container tables.
 *
 * platform_app / platform_app_resource / platform_app_release / platform_app_member
 */
final class Version20260921150320 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'App builder: create platform_app / app_resource / app_release / app_member tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE platform_app (id UUID NOT NULL, owner_employee_id UUID DEFAULT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, code VARCHAR(64) NOT NULL, name VARCHAR(64) NOT NULL, icon VARCHAR(64) DEFAULT NULL, category VARCHAR(64) DEFAULT NULL, description TEXT DEFAULT NULL, status VARCHAR(20) DEFAULT \'draft\' NOT NULL, current_release INT DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_7F4882DC77153098 ON platform_app (code)');
        $this->addSql('CREATE INDEX IDX_7F4882DC8AE72EDA ON platform_app (owner_employee_id)');
        $this->addSql('CREATE INDEX IDX_7F4882DCF617CBEC ON platform_app (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_7F4882DCC5F18393 ON platform_app (owner_company_id)');
        $this->addSql('COMMENT ON COLUMN platform_app.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app.owner_employee_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app.owner_company_id IS \'(DC2Type:uuid)\'');

        $this->addSql('CREATE TABLE platform_app_member (id UUID NOT NULL, app_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, subject_type VARCHAR(20) NOT NULL, subject_id VARCHAR(64) NOT NULL, role VARCHAR(20) NOT NULL, data_scope VARCHAR(24) DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_ED13625B7987212D ON platform_app_member (app_id)');
        $this->addSql('CREATE INDEX IDX_ED13625BF617CBEC ON platform_app_member (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_ED13625BC5F18393 ON platform_app_member (owner_company_id)');
        $this->addSql('CREATE INDEX app_member_subject_idx ON platform_app_member (subject_type, subject_id)');
        $this->addSql('COMMENT ON COLUMN platform_app_member.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_member.app_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_member.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_member.owner_company_id IS \'(DC2Type:uuid)\'');

        $this->addSql('CREATE TABLE platform_app_release (id UUID NOT NULL, app_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, version INT NOT NULL, resources JSON NOT NULL, menus JSON DEFAULT NULL, permissions JSON DEFAULT NULL, released_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, released_by UUID DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_3CBD85F77987212D ON platform_app_release (app_id)');
        $this->addSql('CREATE INDEX IDX_3CBD85F7F617CBEC ON platform_app_release (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_3CBD85F7C5F18393 ON platform_app_release (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX app_release_unique ON platform_app_release (app_id, version)');
        $this->addSql('COMMENT ON COLUMN platform_app_release.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_release.app_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_release.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_release.owner_company_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_release.released_by IS \'(DC2Type:uuid)\'');

        $this->addSql('CREATE TABLE platform_app_resource (id UUID NOT NULL, app_id UUID NOT NULL, owner_corporation_id UUID DEFAULT NULL, owner_company_id UUID DEFAULT NULL, asset_type VARCHAR(20) NOT NULL, asset_id VARCHAR(64) NOT NULL, role VARCHAR(20) DEFAULT NULL, sort_order INT DEFAULT NULL, order_num INT DEFAULT NULL, deleted_at TIMESTAMP(0) WITHOUT TIME ZONE DEFAULT NULL, created_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, created_by VARCHAR(255) DEFAULT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('CREATE INDEX IDX_FCEC05F67987212D ON platform_app_resource (app_id)');
        $this->addSql('CREATE INDEX IDX_FCEC05F6F617CBEC ON platform_app_resource (owner_corporation_id)');
        $this->addSql('CREATE INDEX IDX_FCEC05F6C5F18393 ON platform_app_resource (owner_company_id)');
        $this->addSql('CREATE UNIQUE INDEX app_resource_unique ON platform_app_resource (app_id, asset_type, asset_id)');
        $this->addSql('COMMENT ON COLUMN platform_app_resource.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_resource.app_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_resource.owner_corporation_id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN platform_app_resource.owner_company_id IS \'(DC2Type:uuid)\'');

        $this->addSql('ALTER TABLE platform_app ADD CONSTRAINT FK_7F4882DC8AE72EDA FOREIGN KEY (owner_employee_id) REFERENCES org_employee (id) ON DELETE SET NULL NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app ADD CONSTRAINT FK_7F4882DCF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app ADD CONSTRAINT FK_7F4882DCC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_member ADD CONSTRAINT FK_ED13625B7987212D FOREIGN KEY (app_id) REFERENCES platform_app (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_member ADD CONSTRAINT FK_ED13625BF617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_member ADD CONSTRAINT FK_ED13625BC5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_release ADD CONSTRAINT FK_3CBD85F77987212D FOREIGN KEY (app_id) REFERENCES platform_app (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_release ADD CONSTRAINT FK_3CBD85F7F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_release ADD CONSTRAINT FK_3CBD85F7C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_resource ADD CONSTRAINT FK_FCEC05F67987212D FOREIGN KEY (app_id) REFERENCES platform_app (id) ON DELETE CASCADE NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_resource ADD CONSTRAINT FK_FCEC05F6F617CBEC FOREIGN KEY (owner_corporation_id) REFERENCES org_corporation (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
        $this->addSql('ALTER TABLE platform_app_resource ADD CONSTRAINT FK_FCEC05F6C5F18393 FOREIGN KEY (owner_company_id) REFERENCES org_company (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE platform_app DROP CONSTRAINT FK_7F4882DC8AE72EDA');
        $this->addSql('ALTER TABLE platform_app DROP CONSTRAINT FK_7F4882DCF617CBEC');
        $this->addSql('ALTER TABLE platform_app DROP CONSTRAINT FK_7F4882DCC5F18393');
        $this->addSql('ALTER TABLE platform_app_member DROP CONSTRAINT FK_ED13625B7987212D');
        $this->addSql('ALTER TABLE platform_app_member DROP CONSTRAINT FK_ED13625BF617CBEC');
        $this->addSql('ALTER TABLE platform_app_member DROP CONSTRAINT FK_ED13625BC5F18393');
        $this->addSql('ALTER TABLE platform_app_release DROP CONSTRAINT FK_3CBD85F77987212D');
        $this->addSql('ALTER TABLE platform_app_release DROP CONSTRAINT FK_3CBD85F7F617CBEC');
        $this->addSql('ALTER TABLE platform_app_release DROP CONSTRAINT FK_3CBD85F7C5F18393');
        $this->addSql('ALTER TABLE platform_app_resource DROP CONSTRAINT FK_FCEC05F67987212D');
        $this->addSql('ALTER TABLE platform_app_resource DROP CONSTRAINT FK_FCEC05F6F617CBEC');
        $this->addSql('ALTER TABLE platform_app_resource DROP CONSTRAINT FK_FCEC05F6C5F18393');
        $this->addSql('DROP TABLE platform_app');
        $this->addSql('DROP TABLE platform_app_member');
        $this->addSql('DROP TABLE platform_app_release');
        $this->addSql('DROP TABLE platform_app_resource');
    }
}
