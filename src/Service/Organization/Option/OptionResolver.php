<?php

namespace App\Service\Organization\Option;

use App\Entity\Organization\Employee;
use App\Entity\Platform\OptionItem;
use App\Entity\Platform\OptionSet;
use App\Entity\Platform\OptionSetVersion;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Bundle\SecurityBundle\Security;

/**
 * 选项运行时解析器 / Runtime option resolver.
 *
 * 按 code 解析启用项，支持版本（latest / pinned）、语言、级联子级与整链、缓存与多租户可见性。
 * Resolves enabled items by code, honoring version (latest/pinned), locale, cascade,
 * caching and (optional) multi-tenant visibility.
 */
class OptionResolver
{
    public function __construct(
        private EntityManagerInterface $em,
        private OptionConfig $config,
        private CacheItemPoolInterface $cache,
        private Security $security
    ) {
    }

    public function resolve(string $code, array $opts = []): array
    {
        $key = $this->cacheKey($code, $opts);
        $item = $this->cache->getItem($key);
        if ($item->isHit()) {
            return $item->get();
        }

        $set = $this->em->getRepository(OptionSet::class)->findOneBy(['code' => $code]);
        if (!$set || !$set->isState() || !$this->visibleInScope($set)) {
            $item->set([])->expiresAfter(300);
            $this->cache->save($item);

            return [];
        }

        $tree = $this->treeFor($set, $opts['version'] ?? 'latest');

        if (!empty($opts['parentValue'])) {
            $tree = $this->childrenOf($tree, (string) $opts['parentValue']);
        }
        if (!empty($opts['flatten'])) {
            $tree = $this->flattenTree($tree);
        }

        $result = $this->localize($tree, $opts['locale'] ?? null);
        $item->set($result)->expiresAfter(3600);
        $this->cache->save($item);

        return $result;
    }

    public function label(string $code, string $value, ?string $locale = null, string|int|null $version = 'latest'): ?string
    {
        $flat = $this->flattenTree($this->resolve($code, ['version' => $version, 'flatten' => true, 'locale' => $locale]));
        foreach ($flat as $node) {
            if ((string) $node['value'] === (string) $value) {
                return (string) $node['label'];
            }
        }

        return null;
    }

    public function path(string $code, string $value, bool $withLabels = false, string|int|null $version = 'latest', ?string $locale = null): array
    {
        $tree = $this->resolve($code, ['version' => $version, 'locale' => $locale]);
        $chain = [];
        $walk = function (array $nodes, array $acc) use (&$walk, &$chain, $value, $withLabels): bool {
            foreach ($nodes as $node) {
                $next = array_merge($acc, [$withLabels ? (string) $node['label'] : (string) $node['value']]);
                if ((string) $node['value'] === (string) $value) {
                    $chain = $next;

                    return true;
                }
                if (!empty($node['children']) && $walk($node['children'], $next)) {
                    return true;
                }
            }

            return false;
        };
        $walk($tree, []);

        return $chain;
    }

    public function resolveAtVersion(string $code, int $version, string $value, ?string $locale = null): ?string
    {
        return $this->label($code, $value, $locale, $version);
    }

    /* -------------------- internals -------------------- */

    private function cacheKey(string $code, array $opts): string
    {
        $sig = $code.'|'.($opts['version'] ?? 'latest').'|'.($opts['locale'] ?? '').'|'
            .($opts['parentValue'] ?? '').'|'.(!empty($opts['flatten']) ? '1' : '0');

        return 'option.'.$this->config->epoch().'.'.$this->scopeKey().'.'.md5($sig);
    }

    private function scopeKey(): string
    {
        if (!$this->config->isMultiTenant()) {
            return 'shared';
        }
        $user = $this->security->getUser();
        if ($user instanceof Employee && $user->getCompany()) {
            return 'c'.(string) $user->getCompany()->getId();
        }

        return 'anon';
    }

    private function visibleInScope(OptionSet $set): bool
    {
        if (!$this->config->isMultiTenant() || 'system' === $set->getScope()) {
            return true;
        }
        $user = $this->security->getUser();
        if (!$user instanceof Employee) {
            return false;
        }
        if ('company' === $set->getScope()) {
            return null !== $set->getOwnerCompany()?->getId()
                && null !== $user->getCompany()?->getId()
                && (string) $set->getOwnerCompany()->getId() === (string) $user->getCompany()->getId();
        }
        if ('corporation' === $set->getScope()) {
            return false;
        }

        return true;
    }

    private function treeFor(OptionSet $set, string|int|null $version): array
    {
        if ($version !== 'latest' && $version !== null && $version !== '') {
            $v = $this->em->getRepository(OptionSetVersion::class)
                ->findOneBy(['set' => $set, 'version' => (int) $version]);
            if ($v) {
                return $v->getSnapshot();
            }
        }
        $cv = $set->getCurrentVersion();
        if ($cv !== null) {
            $v = $this->em->getRepository(OptionSetVersion::class)
                ->findOneBy(['set' => $set, 'version' => $cv]);
            if ($v) {
                return $v->getSnapshot();
            }
        }

        return $this->draftTree($set);
    }

    private function draftTree(OptionSet $set): array
    {
        $byParent = [];
        foreach ($set->getItems() as $item) {
            if (!$item->isState()) {
                continue;
            }
            $pid = $item->getParent() ? (string) $item->getParent()->getId() : '';
            $byParent[$pid][] = $item;
        }
        $build = function (string $pid) use (&$build, $byParent): array {
            $out = [];
            foreach ($byParent[$pid] ?? [] as $item) {
                $out[] = [
                    'value' => $item->getValue(),
                    'label' => $item->getLabel(),
                    'labels' => $item->getLabels(),
                    'color' => $item->getColor(),
                    'icon' => $item->getIcon(),
                    'children' => $build((string) $item->getId()),
                ];
            }

            return $out;
        };

        return $build('');
    }

    private function childrenOf(array $tree, string $parentValue): array
    {
        foreach ($tree as $node) {
            if ((string) $node['value'] === $parentValue) {
                return $node['children'] ?? [];
            }
            if (!empty($node['children'])) {
                $found = $this->childrenOf($node['children'], $parentValue);
                if ($found) {
                    return $found;
                }
            }
        }

        return [];
    }

    private function flattenTree(array $tree): array
    {
        $out = [];
        $walk = function (array $nodes, string $parentValue = '', int $level = 0) use (&$walk, &$out): void {
            foreach ($nodes as $node) {
                $children = $node['children'] ?? [];
                unset($node['children']);
                $node['parent'] = $parentValue;
                $node['level'] = $level;
                $out[] = $node;
                if ($children) {
                    $walk($children, (string) $node['value'], $level + 1);
                }
            }
        };
        $walk($tree);

        return $out;
    }

    private function localize(array $tree, ?string $locale): array
    {
        $out = [];
        foreach ($tree as $node) {
            $labels = $node['labels'] ?? null;
            $label = $node['label'] ?? '';
            if ($locale && is_array($labels) && isset($labels[$locale])) {
                $label = $labels[$locale];
            }
            $children = $node['children'] ?? [];
            $out[] = [
                'value' => $node['value'],
                'label' => $label,
                'color' => $node['color'] ?? null,
                'icon' => $node['icon'] ?? null,
                'parent' => $node['parent'] ?? null,
                'level' => $node['level'] ?? 0,
                'children' => $children ? $this->localize($children, $locale) : [],
            ];
        }

        return $out;
    }
}
