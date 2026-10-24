<?php

namespace App\Service\App;

use App\Entity\Platform\Connector;
use App\Service\Platform\DatabaseConnectionManager;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * 连接器服务 / Connector service.
 *
 * 支持 http/webhook（HttpClient）与 sql（DatabaseConnectionManager）。
 * Supports http/webhook via HttpClient and sql via a configured database connection.
 */
final class ConnectorService
{
    public function __construct(
        private readonly HttpClientInterface $httpClient,
        private readonly DatabaseConnectionManager $dbManager,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function call(Connector $connector, array $input = []): array
    {
        if (!$connector->isEnabled()) {
            throw new \RuntimeException('app.connector.error.disabled');
        }

        return match ($connector->getType()) {
            'http', 'webhook' => $this->http($connector, $input),
            'sql' => $this->sql($connector, $input),
            default => throw new \RuntimeException('app.connector.error.type_unsupported:'.$connector->getType()),
        };
    }

    private function http(Connector $connector, array $input): array
    {
        $config = $connector->getConfig() ?? [];
        $url = (string) ($config['url'] ?? '');
        if ($url === '') {
            throw new \RuntimeException('app.connector.error.url_required');
        }

        $parts = parse_url($url);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if (!\in_array($scheme, ['http', 'https'], true)) {
            throw new \RuntimeException('app.connector.error.url_invalid');
        }
        if (\in_array($host, ['localhost', '127.0.0.1', '::1'], true) || str_ends_with($host, '.local')) {
            throw new \RuntimeException('app.connector.error.host_blocked');
        }

        $method = strtoupper((string) ($config['method'] ?? 'POST'));
        $options = ['headers' => $config['headers'] ?? [], 'timeout' => 15];
        if ($input !== []) {
            $options[\in_array($method, ['GET', 'DELETE'], true) ? 'query' : 'json'] = $input;
        }

        $response = $this->httpClient->request($method, $url, $options);
        $content = $response->getContent(false);
        $decoded = json_decode($content, true);

        return ['status' => $response->getStatusCode(), 'body' => $decoded ?? $content];
    }

    private function sql(Connector $connector, array $input): array
    {
        $config = $connector->getConfig() ?? [];
        $connectionId = (string) ($config['connectionId'] ?? '');
        $query = (string) ($config['query'] ?? '');
        if ($connectionId === '' || $query === '') {
            throw new \RuntimeException('app.connector.error.sql_config_required');
        }

        $connection = $this->dbManager->getConnectionById($connectionId);
        $result = $connection->executeQuery($query, $input);

        return ['rows' => $result->fetchAllAssociative()];
    }
}
