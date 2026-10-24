<?php

namespace App\Controller\Api\Admin\App;

use App\Controller\Api\ApiResponse;
use App\Controller\BaseController;
use App\Entity\Platform\Connector;
use App\Service\App\ConnectorService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/**
 * 连接器 API / Connector API.
 */
#[IsGranted('ROLE_ADMIN')]
#[Route('/api/admin/connector')]
class ConnectorApiController extends BaseController
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly ConnectorService $service,
    ) {}

    #[Route('', name: 'api_connector_list', methods: ['GET'])]
    public function list(): ApiResponse
    {
        $connectors = $this->em->getRepository(Connector::class)->findBy([], ['orderNum' => 'ASC']);

        return ApiResponse::success(json_encode(array_map(static fn (Connector $c) => [
            'id' => (string) $c->getId(),
            'name' => $c->getName(),
            'type' => $c->getType(),
            'enabled' => $c->isEnabled(),
        ], $connectors)));
    }

    #[Route('', name: 'api_connector_create', methods: ['POST'])]
    public function create(Request $request): ApiResponse
    {
        $data = $request->toArray();
        $connector = new Connector();
        $connector->setName((string) ($data['name'] ?? ''))
            ->setType((string) ($data['type'] ?? 'http'))
            ->setConfig((array) ($data['config'] ?? []))
            ->setEnabled((bool) ($data['enabled'] ?? true));
        // 凭据加密存储 / store secrets encrypted
        if (!empty($data['secrets'])) {
            $connector->setSecretsEncrypted($this->encrypt((string) json_encode($data['secrets'])));
        }
        $this->em->persist($connector);
        $this->em->flush();

        return ApiResponse::success(json_encode(['id' => (string) $connector->getId()]), 200, 'app.connector.msg.created');
    }

    #[Route('/{id}/call', name: 'api_connector_call', methods: ['POST'])]
    public function call(string $id, Request $request): ApiResponse
    {
        $connector = $this->em->getRepository(Connector::class)->find($id);
        if ($connector === null) {
            return ApiResponse::error('', 'app.connector.error.not_found');
        }

        try {
            $result = $this->service->call($connector, (array) $request->toArray());
        } catch (\Throwable $e) {
            return ApiResponse::error('', $e->getMessage());
        }

        return ApiResponse::success(json_encode($result));
    }

    private function encrypt(string $plain): string
    {
        $key = (string) ($_ENV['DB_CRYPT_KEY'] ?? $_SERVER['DB_CRYPT_KEY'] ?? '');
        if ($key === '') {
            return $plain; // 无密钥时退化为明文（与既有 DatabaseConnection 行为一致）/
        }
        $iv = substr(hash('sha256', $key), 0, 16);

        return base64_encode(openssl_encrypt($plain, 'AES-256-CBC', $key, 0, $iv));
    }
}
