<?php

namespace App\Repository\Platform;

use App\Entity\Platform\App;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * 应用仓储 / App repository.
 *
 * @extends ServiceEntityRepository<App>
 */
class AppRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, App::class);
    }

    /**
     * 关键字检索应用 / Search apps by keyword.
     *
     * @return App[]
     */
    public function search(?string $keyword = null, int $limit = 200): array
    {
        $qb = $this->createQueryBuilder('a')
            ->orderBy('a.orderNum', 'ASC')
            ->addOrderBy('a.name', 'ASC')
            ->setMaxResults($limit);

        if ($keyword !== null && trim($keyword) !== '') {
            $qb->andWhere('a.name LIKE :kw OR a.code LIKE :kw')
                ->setParameter('kw', '%'.trim($keyword).'%');
        }

        return $qb->getQuery()->getResult();
    }

    public function findOneByCode(string $code): ?App
    {
        return $this->findOneBy(['code' => $code]);
    }
}
