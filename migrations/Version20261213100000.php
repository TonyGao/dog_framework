<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261213100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create sys_basic_config table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE sys_basic_config (id UUID NOT NULL, config JSON NOT NULL, updated_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, updated_by VARCHAR(255) DEFAULT NULL, PRIMARY KEY(id))');
        $this->addSql('COMMENT ON COLUMN sys_basic_config.id IS \'(DC2Type:uuid)\'');
        $this->addSql('COMMENT ON COLUMN sys_basic_config.updated_at IS \'(DC2Type:datetime_immutable)\'');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE sys_basic_config');
    }
}
