<?php

namespace App\Command;

use App\Entity\Organization\Company;
use App\Entity\Organization\Department;
use App\Repository\Organization\DepartmentRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * 以“真实公司”(org_company) 为准重建部门树里的公司节点，并重新归属部门。
 * Rebuild the department tree (org_department) from the real companies (org_company):
 *   - 公司节点按 org_company 改名并按公司层级挂载；
 *   - 部门按其「所属公司」(company_id) 挂到对应公司节点下（同一公司内保留原有上下级）。
 *
 * 默认 dry-run，仅打印计划；加 --apply 才执行。
 */
#[AsCommand(
    name: 'ef:org:rebuild-from-companies',
    description: 'Rebuild org_department companies from org_company and re-home departments (dry-run by default)',
)]
class EfOrgRebuildFromCompaniesCommand extends Command
{
    public function __construct(private readonly EntityManagerInterface $em)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('apply', null, InputOption::VALUE_NONE, 'Execute the changes (default: dry run)');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $apply = (bool) $input->getOption('apply');
        $em = $this->em;

        $companyRepo = $em->getRepository(Company::class);
        /** @var DepartmentRepository $deptRepo */
        $deptRepo = $em->getRepository(Department::class);

        /** @var Company[] $companies */
        $companies = $companyRepo->findAll();
        $companyById = [];
        foreach ($companies as $c) {
            $companyById[(string) $c->getId()] = $c;
        }

        /** @var Department[] $departments */
        $departments = $deptRepo->findAll();
        $deptById = [];
        foreach ($departments as $d) {
            $deptById[(string) $d->getId()] = $d;
        }

        // 集团根节点 / corporation root node
        $corp = null;
        foreach ($departments as $d) {
            if ($d->getType() === 'corperations') {
                $corp = $d;
                break;
            }
        }
        if (!$corp) {
            $io->error('未找到集团根节点（type=corperations）/ No corporation node found.');
            return Command::FAILURE;
        }

        // org_company id -> 部门树里的公司节点 / company id -> company node in the department tree
        $companyNode = [];
        foreach ($departments as $d) {
            if ($d->getType() === 'company' && $d->getCompany()) {
                $cid = (string) $d->getCompany()->getId();
                if (!isset($companyNode[$cid])) {
                    $companyNode[$cid] = $d;
                }
            }
        }

        $plan = [];

        // 1) 为每个真实公司确保存在一个公司节点 / ensure a company node for every real company
        foreach ($companies as $c) {
            $cid = (string) $c->getId();
            if ($c->getParent() === null) {
                continue; // 集团根 / corporation root -> corp node
            }
            if (!isset($companyNode[$cid])) {
                $plan[] = sprintf('CREATE company node for “%s”', $c->getName());
                if ($apply) {
                    $node = new Department();
                    $node->setType('company');
                    $node->setCompany($c);
                    $node->setName($c->getName());
                    if ($c->getAlias()) {
                        $node->setAlias($c->getAlias());
                    }
                    $em->persist($node);
                    $companyNode[$cid] = $node;
                }
            }
        }

        // 2) 公司节点：改名为真实公司名 + 按公司层级挂载 / rename + re-parent company nodes
        foreach ($companyNode as $cid => $node) {
            $c = $companyById[$cid] ?? null;
            if (!$c) {
                $plan[] = sprintf('SKIP company node “%s”: no matching org_company', $node->getName());
                continue;
            }
            $parentCompany = $c->getParent();
            $desiredParent = $corp;
            if ($parentCompany !== null && (string) $parentCompany->getId() !== $cid) {
                $pcid = (string) $parentCompany->getId();
                if (isset($companyNode[$pcid])) {
                    $desiredParent = $companyNode[$pcid];
                }
            }
            $oldName = (string) $node->getName();
            $oldParent = $node->getParent() ? (string) $node->getParent()->getName() : '-';
            $needsRename = $oldName !== (string) $c->getName();
            $needsMove = $node->getParent() !== $desiredParent;
            if ($needsRename || $needsMove) {
                $plan[] = sprintf(
                    'COMPANY “%s”: name “%s” -> “%s”, parent “%s” -> “%s”',
                    $c->getName(), $oldName, (string) $c->getName(), $oldParent, (string) $desiredParent->getName()
                );
            }
            if ($apply) {
                $node->setName($c->getName());
                if ($c->getAlias()) {
                    $node->setAlias($c->getAlias());
                }
                $node->setCompany($c);
                if ($needsMove) {
                    $node->setParent($desiredParent);
                }
            }
        }

        // 3) 部门：挂到其「所属公司」对应的公司节点下（同一公司内保留原有上下级）
        //    departments: attach to the company node of their company (keep sub-hierarchy within the same company)
        foreach ($departments as $d) {
            if ($d->getType() !== 'department') {
                continue;
            }
            $company = $d->getCompany();
            if (!$company) {
                $plan[] = sprintf('SKIP dept “%s”: no company', $d->getName());
                continue;
            }
            $cid = (string) $company->getId();
            $target = $companyNode[$cid] ?? null;
            if (!$target) {
                $plan[] = sprintf('SKIP dept “%s”: no company node', $d->getName());
                continue;
            }
            $parent = $d->getParent();
            $keepParent = $parent !== null
                && $parent->getType() === 'department'
                && $parent->getCompany() !== null
                && (string) $parent->getCompany()->getId() === $cid;
            $desiredParent = $keepParent ? $parent : $target;
            if ($d->getParent() !== $desiredParent) {
                $plan[] = sprintf(
                    'DEPT “%s” (%s): parent “%s” -> “%s”',
                    $d->getName(),
                    $company->getName(),
                    $parent ? (string) $parent->getName() : '-',
                    (string) $desiredParent->getName()
                );
                if ($apply && !$keepParent) {
                    $d->setParent($desiredParent);
                }
            }
        }

        if (!$apply) {
            $io->title('DRY RUN — planned changes (run with --apply to execute)');
            if (!$plan) {
                $io->success('Nothing to change.');
            } else {
                foreach ($plan as $line) {
                    $io->text($line);
                }
                $io->note(sprintf('%d change(s) planned.', count($plan)));
            }
            return Command::SUCCESS;
        }

        // 执行：先 flush 让 Gedmo 处理父子，再 recover 重建嵌套集，最后按层级刷新 path
        $em->flush();
        $deptRepo->recover();
        $em->clear();

        // 重新计算各节点 path（父节点先于子节点）/ recompute paths top-down
        /** @var Department[] $all */
        $all = $deptRepo->findAll();
        usort($all, static function (Department $a, Department $b) {
            return ($a->getLvl() ?? 0) <=> ($b->getLvl() ?? 0);
        });
        foreach ($all as $d) {
            $d->updatePath();
        }
        $em->flush();

        $io->success(sprintf('Rebuilt department tree from companies. Applied %d change(s).', count($plan)));
        foreach ($plan as $line) {
            $io->text($line);
        }

        return Command::SUCCESS;
    }
}
