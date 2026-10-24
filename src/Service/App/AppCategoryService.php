<?php

namespace App\Service\App;

use App\Entity\Platform\App;
use App\Entity\Platform\AppCategory;
use Doctrine\ORM\EntityManagerInterface;

/**
 * 应用分类服务 / Application category service.
 */
final class AppCategoryService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {}

    /**
     * @return AppCategory[]
     */
    public function list(): array
    {
        return $this->em->getRepository(AppCategory::class)->findBy([], ['orderNum' => 'ASC', 'name' => 'ASC']);
    }

    public function create(string $name): AppCategory
    {
        $name = trim($name);
        if ($name === '') {
            throw new \InvalidArgumentException('app.category.error.name_required');
        }
        if ($this->em->getRepository(AppCategory::class)->findOneBy(['name' => $name]) !== null) {
            throw new \InvalidArgumentException('app.category.error.exists');
        }

        $category = new AppCategory();
        $category->setName($name);
        $this->em->persist($category);
        $this->em->flush();

        return $category;
    }

    public function rename(string $id, string $name): AppCategory
    {
        $name = trim($name);
        if ($name === '') {
            throw new \InvalidArgumentException('app.category.error.name_required');
        }
        $category = $this->require($id);
        $old = $category->getName();
        if ($old === $name) {
            return $category;
        }
        $duplicate = $this->em->getRepository(AppCategory::class)->findOneBy(['name' => $name]);
        if ($duplicate !== null && $duplicate->getId() !== $category->getId()) {
            throw new \InvalidArgumentException('app.category.error.exists');
        }

        $category->setName($name);
        $this->em->persist($category);

        // 同步已使用该分类的应用 / update apps using the old category name
        foreach ($this->em->getRepository(App::class)->findBy(['category' => $old]) as $app) {
            $app->setCategory($name);
            $this->em->persist($app);
        }

        $this->em->flush();

        return $category;
    }

    /**
     * 按给定 id 顺序重排分类 / Reorder categories by the given id sequence.
     *
     * @param string[] $ids
     */
    public function reorder(array $ids): void
    {
        $repo = $this->em->getRepository(AppCategory::class);
        $order = 1;
        foreach ($ids as $id) {
            $category = $repo->find((string) $id);
            if ($category !== null) {
                $category->setOrderNum($order++);
                $this->em->persist($category);
            }
        }
        $this->em->flush();
    }

    public function delete(string $id): void
    {
        $category = $this->require($id);

        // 解除应用对该分类的引用 / detach apps from this category
        foreach ($this->em->getRepository(App::class)->findBy(['category' => $category->getName()]) as $app) {
            $app->setCategory(null);
            $this->em->persist($app);
        }

        $this->em->remove($category);
        $this->em->flush();
    }

    private function require(string $id): AppCategory
    {
        $category = $this->em->getRepository(AppCategory::class)->find($id);
        if ($category === null) {
            throw new \InvalidArgumentException('app.category.error.not_found');
        }

        return $category;
    }
}
