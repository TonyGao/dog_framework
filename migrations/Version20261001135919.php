<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261001135919 extends AbstractMigration
{
    public function getDescription(): string
    {
        return '';
    }

    public function up(Schema $schema): void
    {
        // this up() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE platform_workflow_instance ADD workflow_version INT DEFAULT NULL');
        $this->addSql('ALTER TABLE platform_workflow_instance ADD current_route_key VARCHAR(64) DEFAULT NULL');
        $this->addSql('ALTER TABLE platform_workflow_node ADD routes JSON DEFAULT NULL');
        $this->addSql('ALTER TABLE platform_workflow_node ADD fallback JSON DEFAULT NULL');
        $this->addSql('ALTER TABLE platform_workflow_node ADD exits JSON DEFAULT NULL');
        $this->addSql('ALTER TABLE platform_workflow_task ADD route_key VARCHAR(64) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('CREATE SCHEMA public');
        $this->addSql('ALTER TABLE platform_workflow_task DROP route_key');
        $this->addSql('ALTER TABLE platform_workflow_instance DROP workflow_version');
        $this->addSql('ALTER TABLE platform_workflow_instance DROP current_route_key');
        $this->addSql('ALTER TABLE platform_workflow_node DROP routes');
        $this->addSql('ALTER TABLE platform_workflow_node DROP fallback');
        $this->addSql('ALTER TABLE platform_workflow_node DROP exits');
    }
}
