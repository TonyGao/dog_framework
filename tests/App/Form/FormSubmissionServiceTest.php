<?php

namespace App\Tests\App\Form;

use App\Entity\Platform\App;
use App\Entity\Platform\AppResource;
use App\Entity\Platform\Entity;
use App\Entity\Platform\View;
use App\Entity\Platform\WorkflowDefinition;
use App\Service\Form\FormSubmissionService;
use App\Service\Form\FormWorkflowLauncher;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use Doctrine\ORM\Mapping\ClassMetadata;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

/**
 * 表单提交落库 / form submission persistence.
 */
class FormSubmissionServiceTest extends TestCase
{
    private function viewWithFqn(string $fqn): View
    {
        $entity = $this->createMock(Entity::class);
        $entity->method('getFqn')->willReturn($fqn);

        $view = $this->createMock(View::class);
        $view->method('getFormEntity')->willReturn($entity);

        return $view;
    }

    public function testSupportsOnlyGeneratedModels(): void
    {
        $em = $this->createMock(EntityManagerInterface::class);
        $service = new FormSubmissionService($em, $this->createMock(FormWorkflowLauncher::class), $this->createMock(LoggerInterface::class));

        $this->assertTrue($service->supports($this->viewWithFqn('App\\Entity\\Generated\\Demo\\DemoForm')));
        $this->assertFalse($service->supports($this->viewWithFqn('App\\Entity\\Organization\\Employee')));

        $unbound = $this->createMock(View::class);
        $unbound->method('getFormEntity')->willReturn(null);
        $this->assertFalse($service->supports($unbound));
    }

    public function testPersistWithoutWorkflow(): void
    {
        $data = new class {
            public function getId(): string
            {
                return 'rec-1';
            }
        };

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects($this->once())->method('persist')->with($data);
        $em->expects($this->once())->method('flush');

        $resourceRepo = $this->createMock(EntityRepository::class);
        $resourceRepo->method('findOneBy')->willReturn(null);
        $em->method('getRepository')->willReturn($resourceRepo);

        $launcher = $this->createMock(FormWorkflowLauncher::class);
        $launcher->expects($this->never())->method('start');

        $service = new FormSubmissionService($em, $launcher, $this->createMock(LoggerInterface::class));
        $service->persist($this->viewWithFqn('App\\Entity\\Generated\\Demo\\DemoForm'), $data, 'user-1');
    }

    public function testUpdateDoesNotStartWorkflowAndKeepsSchemaVersion(): void
    {
        $data = new class {
            public ?string $schemaVersion = null;

            public function setSchemaVersion(?string $version): void
            {
                $this->schemaVersion = $version;
            }
        };

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects($this->once())->method('persist')->with($data);
        $em->expects($this->once())->method('flush');

        $launcher = $this->createMock(FormWorkflowLauncher::class);
        $launcher->expects($this->never())->method('start');

        $service = new FormSubmissionService($em, $launcher, $this->createMock(LoggerInterface::class));
        $service->persist($this->viewWithFqn('App\\Entity\\Generated\\Demo\\DemoForm'), $data, 'user-1', '1_0', false);

        // 更新不改写 schema_version / updates keep the original schema version
        $this->assertNull($data->schemaVersion);
    }

    public function testCreateSetsSchemaVersion(): void
    {
        $data = new class {
            public ?string $schemaVersion = null;

            public function setSchemaVersion(?string $version): void
            {
                $this->schemaVersion = $version;
            }
        };

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('persist');
        $em->method('flush');

        $resourceRepo = $this->createMock(EntityRepository::class);
        $resourceRepo->method('findOneBy')->willReturn(null);
        $em->method('getRepository')->willReturn($resourceRepo);

        $service = new FormSubmissionService($em, $this->createMock(FormWorkflowLauncher::class), $this->createMock(LoggerInterface::class));
        $service->persist($this->viewWithFqn('App\\Entity\\Generated\\Demo\\DemoForm'), $data, null, '1_0', true);

        $this->assertSame('1_0', $data->schemaVersion);
    }

    public function testCreateStoresOwnerColumns(): void
    {
        $data = new class {
            public ?string $employeeId = null;
            public ?string $departmentId = null;

            public function setOwnerEmployeeId(?string $id): void
            {
                $this->employeeId = $id;
            }

            public function setOwnerDepartmentId(?string $id): void
            {
                $this->departmentId = $id;
            }
        };

        $department = $this->createMock(\App\Entity\Organization\Department::class);
        $departmentId = \Symfony\Component\Uid\Uuid::v4();
        $department->method('getId')->willReturn($departmentId);
        $employeeId = \Symfony\Component\Uid\Uuid::v4();
        $owner = $this->createMock(\App\Entity\Organization\Employee::class);
        $owner->method('getId')->willReturn($employeeId);
        $owner->method('getDepartment')->willReturn($department);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('persist');
        $em->method('flush');
        $resourceRepo = $this->createMock(EntityRepository::class);
        $resourceRepo->method('findOneBy')->willReturn(null);
        $em->method('getRepository')->willReturn($resourceRepo);

        $service = new FormSubmissionService($em, $this->createMock(FormWorkflowLauncher::class), $this->createMock(LoggerInterface::class));
        $service->persist($this->viewWithFqn('App\\Entity\\Generated\\Demo\\DemoForm'), $data, 'emp-1', '1_0', true, $owner);

        $this->assertSame((string) $employeeId, $data->employeeId);
        $this->assertSame((string) $departmentId, $data->departmentId);
    }

    public function testPersistStartsWorkflowWhenAttached(): void
    {
        $data = new class {
            public function getId(): string
            {
                return 'rec-1';
            }

            public function getName(): string
            {
                return '示例';
            }
        };

        $app = $this->createMock(App::class);
        $resource = $this->createMock(AppResource::class);
        $resource->method('getApp')->willReturn($app);

        $workflow = $this->createMock(WorkflowDefinition::class);
        $workflow->method('isEnabled')->willReturn(true);

        $resourceRepo = $this->createMock(EntityRepository::class);
        $resourceRepo->method('findOneBy')->willReturn($resource);
        $workflowRepo = $this->createMock(EntityRepository::class);
        $workflowRepo->method('findOneBy')->willReturn($workflow);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(
            static fn (string $class) => $class === AppResource::class ? $resourceRepo : $workflowRepo
        );
        $meta = $this->createMock(ClassMetadata::class);
        $meta->method('getFieldNames')->willReturn(['name']);
        $em->method('getClassMetadata')->willReturn($meta);

        $launcher = $this->createMock(FormWorkflowLauncher::class);
        $launcher->expects($this->once())->method('start')->with(
            $workflow,
            ['name' => '示例'],
            'rec-1',
            'user-1'
        );

        $service = new FormSubmissionService($em, $launcher, $this->createMock(LoggerInterface::class));
        $service->persist($this->viewWithFqn('App\\Entity\\Generated\\Demo\\DemoForm'), $data, 'user-1');
    }
}
