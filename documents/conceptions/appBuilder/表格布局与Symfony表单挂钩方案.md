# 表格布局与 Symfony 表单挂钩方案

> 状态：设计（待实施；模型版本与明细表子表策略已确认）｜最后更新：2026-11-24
> 范围：表单设计器（`type=form` 视图）的表格 / 单元格布局如何与 Symfony Form、数据模型形成一条完整链路。
> 上游文档：`表单设计器参考.md`（设计器行为）、`表单设计器方案.md`（控件规划）、`应用构建器方案.md`（BuildPlan）。

---

## 1. 背景与目标

### 1.1 问题

设计器的表格布局目前只产出**静态 HTML**：

- 保存时 `ViewEditorApiController::extractAndPersistFieldConfig()` 只遍历 `.ef-component.ef-form-label`（字段行）生成 `ViewField`，拖进 `<td>` 的控件没有标签行，**一条字段记录都不会生成**（实测「费用报销」视图 `platform_view_field` 为 0 条）。
- 运行期 `FormLayoutService::renderPage()` 对表格布局走「原样输出设计 HTML」分支：控件没有 `name`、没有 CSRF、没有校验、没有提交。

结果：表格布局能画、能看、能预览，但不是表单。

### 1.2 目标

1. **保留**任意表格布局能力（单元格、合并、列宽、控件拖动、自由定位图形）。
2. 表格里的控件成为**真实表单字段**：有 `name`、参与提交、走 Symfony 校验、能回显。
3. 每个表单可以拥有**自己的模型**（方案 A：独立 Doctrine 实体 + 独立表），形成「模型（M）＋ 视图（V）＋ 运行时控制器（C）」的 MVC 结构。
4. **模型可版本化**：每次发布产生一个模型版本（类文件归档 + schema 快照），可回滚、可按版本回显历史记录。
5. 复用现有资产：模型管理（`Entity` / `EntityProperty`）、模型生成（`ModelStep`）、迁移（`MigrationService`）、表单渲染（`FormFieldRenderer`）。

### 1.3 非目标

- 不做运行期 EAV 作为主存储（`platform_form_data` 仅保留为兜底/草稿）。
- 不生成 `FormType` 类（表单字段始终由字段声明动态构建，见 §4.4）。
- 不改工作流引擎；只在提交成功后触发既有入口。
- 不改变字段行布局（`.editor-field-row`）的现有行为。

---

## 2. 现状（代码证据）

### 2.1 保存链路

```
画布 HTML ──保存──▶ ViewEditorApiController::extractAndPersistFieldConfig()
                     ├─ 只读 .ef-component.ef-form-label（字段行）→ ViewField
                     └─ 其余（单元格控件）→ 仅写入 design.twig 的 HTML 属性
design.twig / html.twig ◀── 整个画布 HTML 落盘
```

### 2.2 运行期链路

`FormLayoutService::renderPage()` 的四个分支：

| 条件 | 渲染方式 | 是否 Symfony 表单 |
|---|---|---|
| 设计含 `form_widget` / `form_start` 等 | `renderCustomDesign()` 渲染设计源码 | 是 |
| 设计含 `data-view-form` 占位 | 占位替换为 `renderFragment()` | 是 |
| 纯字段行布局（`.editor-field-row` / `.ef-form-label`，且无表格） | `renderFragment()`，按 `ViewField` 重建 | 是 |
| 其它（**表格内嵌控件**） | `stripEditorChrome()` 原样输出 | **否** |

### 2.3 已有的模型能力（关键结论）

| 能力 | 实现 | 现状 |
|---|---|---|
| 生成实体类文件 | `App\Service\App\Build\Steps\ModelStep::generateFile()` | 生成 `App\Entity\Generated\{Class}`，表 `app_entity_generated_*`，已有可运行实现 |
| 注册字段元数据 | `ModelStep::persistProperty()` → `EntityProperty` | 含 `type` / `formType` / `length` / `nullable` / `uniqueable` / `decimalPrecision` / `decimalScale` / `formOptions` / `targetEntity` |
| 建表 / 改表 | `MigrationService::executeMigrationsDiff()/Migrate()` | `exec('php bin/console doctrine:migrations:*')`，**无锁、同步、无回滚** |
| 模型管理 UI | `/admin/platform/entity/index`（`EntityController` + `EntityFormService`） | 模型树、新建模型/文件夹、字段增改、实体备份（`EntityService::backupEntity()`） |
| 表单字段声明 | `FormStep::syncFields()`：`EntityProperty` → `ViewField` | 已有反向映射的一半 |
| 视图版本 | `ViewVersionService::createVersion()` + `ViewPathResolver` | 设计文件按版本复制；**已内置一次"发布冻结"**（`optionBindingService->pinLatest()`），可挂字段快照 |
| 运行时表单 | `FormFieldRenderer::build()` + `_form_fields.html.twig` | 成熟；`mapped=false` 的独立字段走 `StandaloneFieldStore` |
| 应用资源 | `AppService::attach()` / `AppResource`（`TYPE_ENTITY` / `ROLE_MAIN`…） | 一个应用当前只有一个 `main` 模型 |
| 发布 | `AppRelease`（版本、resources、menus、permissions、dictionaries） | **无 schema 快照** |
| Doctrine 映射 | `config/packages/doctrine.yaml`：`dir: src/Entity`、`prefix: App\Entity` | **整目录映射**：放进 `src/Entity` 的类都会成为实体（模型版本布局必须遵守，见 §5.2） |

### 2.4 结论

模型生成、迁移、字段元数据、模型管理都已经存在，缺的是：

1. **每表单粒度**（当前是一个应用一个 `main` 模型）；
2. **表格槽位绑定**（运行期把 `form_widget` 填回单元格）；
3. **schema 演进**（改/删/改名，当前只新增）；
4. **提交端点**（应用运行时没有 POST 入口）；
5. **类型映射统一**（现在有三处各自为政的类型表，见 §4）；
6. **版本与实例钉定**（`ViewField` 无版本、`AppRelease` 只存资源 id、`renderPage` 固定取当前版本，见 §10）。

---

## 3. 目标架构

### 3.1 分层与唯一真源

| 层 | 职责 | 唯一真源 |
|---|---|---|
| 布局层 | 表格、单元格、合并、列宽、控件位置 | `design.twig`（画布 HTML） |
| 字段层 | 字段类型、标签、必填、校验、选项、默认值 | `ViewField`（业务语义） |
| 模型层 | 表名、列名、列类型、可空、唯一、索引、外键 | `Entity` + `EntityProperty`（物理结构） |
| 渲染层 | `FormView` → 单个 widget（主题、错误、属性） | `FormFieldRenderer` + `ef_ui_form_theme` |
| 交互层 | 默认值、条件、数据关联、必填底色、公式、图形绑定 | `data-*` + 现有组件脚本 |
| 数据层 | 记录行 | 生成的实体表（方案 A） |
| 版本层 | 发布快照、实例钉定、按版本解析 | `platform_model_version` + `ViewFieldVersion` + `AppRelease`（见 §10） |

### 3.2 四条硬规则

1. **`data-field-name` 是布局与字段之间唯一的关联键**；没有它，控件就是装饰。
2. **`ViewField` 是字段定义的真源，`EntityProperty` 是列定义的真源**，两者按 `fieldName` 一一对应；不允许第三处保存字段类型。
3. **画布不承载数据语义**：`data-*` 只是设计期配置与渲染提示，运行期以 `ViewField` / `FormView` 为准。
4. **运行期只做槽位替换**：不重排布局、不改单元格结构、不写回设计文件。
5. **版本产物只读**：已发布/已冻结的版本，其设计、字段快照、schema 均不可改写；运行期按实例钉住的版本读取（§10）。

### 3.3 目标链路

```
设计期：画布（布局 + 槽位）
   │ 保存：提取全部 [data-field-name][data-field-type]
   ▼
ViewField（字段声明）
   │ 发布：FieldTypeMap + schema diff
   ▼
Entity / EntityProperty（模型与列）──MigrationService──▶ 物理表
   │ 运行期：build()
   ▼
Symfony Form（FormView）──hydrate──▶ 画布槽位（form_widget）
   │ 提交：handleRequest
   ▼
实体表 / 工作流
```

---

## 4. 三向类型映射（本方案的核心）

同一个控件类型在三个地方必须一致：**控件类型 → 列类型 → Form 类型**。当前三处重复：

- `App\Lib\Str::convertFormType()`（控件 → Form）
- `ModelStep::propertyBlock()` 的 `switch`（节点类型 → Doctrine 列）
- `BuildPlanValidator::ALLOWED_TYPES`（AI 计划的类型白名单，**缺 `tel`**）

### 4.1 统一后的映射表

| 控件 `fieldType` | 列（Doctrine） | Form 类型 | 说明 |
|---|---|---|---|
| `string` | `string(255)` | `TextType` | |
| `text` | `text` | `TextareaType` | 行数存 `config.height` |
| `email` | `string(255)` | `EmailType` | 服务端 `Email` 约束 |
| `url` | `string(512)` | `UrlType` | 服务端 `Url` 约束 |
| `tel` | `string(32)` | `TelType` | 服务端 `Regex` 约束（`phoneRule`，见 §4.3） |
| `color` | `string(16)` | `ColorType` | |
| `tags` | `json` | `TextType`（前端标签化） | 值 `["a","b"]` |
| `integer` | `integer` | `IntegerType` | |
| `number` | `decimal(20,6)` | `NumberType` | 精度按 `config.scale` |
| `money` | `decimal(12,2)` | `MoneyType` | 币种 `config.currency` |
| `percent` | `decimal(8,4)` | `PercentType` | |
| `switch` / `boolean` | `boolean`（默认 false） | `SwitchType` | |
| `select`（单选） | `string(191)` | `ChoiceType` | 选项集引用 → 锁定版本 |
| `select`（多选）/ `checkbox` | `json` | `ChoiceType(multiple)` | |
| `radio` | `string(191)` | `ChoiceType(expanded)` | |
| `date` | `date` | `DateType` | |
| `datetime` | `datetime` | `DateTimeType` | |
| `time` | `time` | `TimeType` | |
| `week` | `string(10)` | `WeekType` | `YYYY-Www` |
| `month` | `string(10)` | 自定义月选择 | `YYYY-MM`，支持多值 |
| `daterange` / `datetimerange` | `json` | 自定义范围控件 | `["start","end"]` |
| `cascadeSelect` / `multiLevelSelect` / `treeSelect` | `string(191)` / `json` | `OptionTreeType` / `TreeSelectType` | 选项集引用 |
| `transfer` | `json` | `TransferType` | |
| `user` / `department` / `company` / `positionLevel` / `position` | `json` | `OrgSelectorType` | 存 `[{type,id,name}]` |
| `entityRef` | `ManyToOne` + `_id` 列 | `EntityType` | `targetClass` |
| `relatedForm` | `json` | 自定义 | 关联表单数据 |
| `regionAddress` | `json` | `RegionAddressType` | `{province,city,district}` |
| `address` | `json` | `RegionAddressType` | 含邮编/详址 |
| `file` / `image` / `attachment` | `string(512)` / `json` | `FileType` | 存路径或路径数组 |
| `signature` | `text` | 自定义 | data URI 或文件路径 |
| `location` | `json` | 只读文本 | `{lat,lng}` |
| `collection` | 子表 `app_form_{app}_{field}`（`OneToMany`，含 `parent_id` / `sort_order`） | `CollectionType(entry_type=子模型)` | 明细表；见 §11 |

**不建列**（纯展示 / 派生）：

`section`、`divider`、`layoutRow`、`textBlock`、`descriptionText`、`badge`、`graphic`、`progress`、`embed`、`link`、`autoNumber`、`formula`、`relationSummary`、`duration`

> `autoNumber` / `formula` / `relationSummary` / `duration` 有值但不入库：运行时计算，或由编号规则生成后展示；若业务要求留存，按字段单独申请建列（白名单）。

> 已下线控件不参与映射：`aiFill`、`password`、`passwordConfirm`。历史设计中若残留，按普通文本处理且不建列。

### 4.2 落地方式

新增 `App\Service\Form\FieldTypeMap`（唯一真源），提供：

```php
final class FieldTypeMap
{
    /** @return array{column: string, doctrine: array, form: class-string, storesValue: bool} */
    public static function resolve(string $fieldType, array $config = []): array;

    /** 控件类型 → 列类型（不建列返回 null） */
    public static function columnType(string $fieldType): ?string;

    /** 允许出现在 BuildPlan / 设计器中的类型白名单 */
    public static function allowedTypes(): array;
}
```

> 关系型控件（`entityRef` 的 `ManyToOne`、`collection` 的 `OneToMany`）不产生普通列：`columnType()` 返回 `null`，并附带关系定义（目标类、`mappedBy` / `inversedBy`、`joinColumn`），由生成器按 §11.3 处理。

替换点：

- `Str::convertFormType()` → 内部委托 `FieldTypeMap::resolve()['form']`（保留旧签名为兼容包装）。
- `ModelStep::propertyBlock()` 的 `switch` → 由 `columnType()` + 列定义生成。
- `BuildPlanValidator::ALLOWED_TYPES` → `FieldTypeMap::allowedTypes()`。

### 4.3 校验约束归属

- 约束**不写进生成的实体类**，由 `FormFieldRenderer` 在 `build()` 时按 `ViewField.config` 挂载（`email` → `Email`，`tel` → `Regex`，后续 `validation` 规则同理）。理由：改设计不必改代码。
- `EntityProperty.validation`（已有 json 列）可作为校验规则的持久化位置；与 `ViewField.config.validation` 单向同步（发布时以设计器为准）。

### 4.4 为什么不生成 FormType 类

生成 `XxxType` 会让「改一次设计 = 改一次代码」，设计器失去意义。动态 `FormBuilder` 已经能把任意 `ViewField` 映射到模型属性，生成 Type 只增加漂移风险。

---

## 5. 模型粒度、命名与版本

### 5.1 默认：每表单一个模型

- 表单节点声明 `ownsModel: true`（或 `entity` 为空）→ 发布时生成独立模型。
- 一个应用可以有**多个模型**：`AppResource` 每个模型一条记录（`assetType=entity`），不再限制单 `main`。
- `Entity.className` 记录类名（不含命名空间），`Entity.fqn` 记录 FQN，`Entity.dataTableName` 记录表名（沿用现有字段）。

### 5.2 命名与路径（对齐视图 Twig 模式，但有一处必须不同）

视图的模式是「应用路径 + 版本目录 + 文件名」：`templates/views/apps/expense_claim/1_0/app_form_xxx.html.twig`。模型沿用同一套组织方式：

| 产物 | 路径 / 名称 | 说明 |
|---|---|---|
| 当前模型类 | `src/Entity/Generated/{AppClass}/{ModelClass}.php` | **唯一被 Doctrine 映射**的那一份 |
| 当前类 FQN | `App\Entity\Generated\{AppClass}\{ModelClass}` | |
| 当前表 | `app_form_{app_slug}_{model_slug}` | `app_slug` = `View.path` 末段（如 `expense_claim`） |
| 明细子模型 | `src/Entity/Generated/{AppClass}/{ParentClass}{StudlyField}.php` | 见 §11 |
| 历史版本类 | `src/ModelHistory/{AppClass}/{Version}/{ModelClass}.php` | 归档，**提交进仓库**；不在 `src/Entity` 下，不被 Doctrine 映射 |
| 历史版本 FQN | `App\ModelHistory\{AppClass}\V{Version}\{ModelClass}` | 版本号做命名空间需加 `V` 前缀（`1_0` → `V1_0`） |
| 历史版本 schema | `src/ModelHistory/{AppClass}/{Version}/schema.json` | 列 / 索引 / 外键 / 标签 / 选项快照 |
| 版本元数据 | `platform_model_version` | 见 §5.5 |

示例：应用「费用报销」→ 类 `ExpenseClaim`、表 `app_form_expense_claim`；其明细字段 `items` → 类 `ExpenseClaimItems`、表 `app_form_expense_claim_items`。

> **兼容现有生成物**：`ModelStep` 目前输出版本为 `App\Entity\Generated\{Class}`（无应用段）。新布局从下一次发布起生效，已有类不改名、不搬迁，`Entity.fqn` 记录其实际路径；新旧布局共存期间，`Entity.fqn` 是唯一权威。

> **为什么历史版本不能也放进 `src/Entity`**
> `config/packages/doctrine.yaml` 的映射是按目录的（`dir: src/Entity`、`prefix: App\Entity`），目录下所有类都会成为 Doctrine 实体。同一张表存在多份历史定义时，`doctrine:schema:validate` 与 `migrations:diff` 会互相冲突。
> 因此规则是：**当前版本进 `src/Entity`（唯一映射），历史版本进 `src/ModelHistory`（同名版本目录 + schema 快照，提交进仓库但不映射）**。版本化并没有被削弱——每一版都有类文件与快照，回滚时用历史文件覆盖当前文件并重新生成迁移。
> 若某次发布是**破坏性**变更（需要独立表并行运行两版），走 §5.5 的「物理版本表」可选项。

> **生成物入库**：`src/Entity/Generated/**`、`src/ModelHistory/**` 与迁移文件一起提交；一次发布对应一次提交 / 一个 release tag，CI 校验「生成物 ↔ 快照」一致（§12）。

### 5.3 共享模型

同一应用里多张表单编辑同一条记录（填写页 + 审批页）时，后续表单声明 `entity: {第一张表单的模型 key}`，**不新建模型**；`ViewField` 的字段集合可以是模型字段的子集（审批页只读/部分字段）。

规则：`ViewField.fieldName` 必须是模型属性（`EntityProperty.propertyName`）的子集；引用未知属性时保存失败并提示。

### 5.4 字段 / 列命名

- `data-field-name` 即列名，必须匹配 `^[a-z][a-z0-9_]*$`（与 `BuildPlanValidator` 一致）。
- 设计器生成默认名：`{type}_{n}`（现有 `f_string_1` 风格），发布前可改。
- 中文标签与列名解耦：标签存 `ViewField.fieldLabel` / `EntityProperty.comment`。
- 重名处理：保存时自动加后缀（`_2`），并**回写画布** `data-field-name`，同时提示。

### 5.5 模型版本

- 新表 `platform_model_version`：`entity_id`、`model_key`、`version`、`schema`(json)、`class_path`、`table_name`、`release_id`、`released_at`。
- 每次发布写一条；`AppRelease.schemaVersion` 指向当前版本；记录表 `schema_version` 用于历史回显（§9.3）。
- 版本号沿用 `VersionNumber`（`1_0`、`1_1`），与 `View.currentVersion` 同一套。
- 回滚：选择历史版本 → 覆盖类文件与 schema → 生成逆向迁移；破坏性变更需人工确认。
- **可选项：物理版本表**（`app_form_x_1_0` / `_1_1`，各存一份数据）。仅在不可逆变更或需要新旧版本并行时启用，默认关闭。

### 5.6 明细表子模型

`collection` 控件在发布时生成子模型与子表，见 §11。


---

## 6. 保存侧：画布 → 字段声明

### 6.1 提取范围

```
所有 [data-field-name][data-field-type]：
  ├─ 字段行控件（.ef-form-label 内）→ 现状逻辑，保持不变
  └─ 单元格控件（td .ef-form-widget）→ 新增，用同一套 config 映射
```

字段属性优先级：

| 属性 | 字段行 | 单元格控件 |
|---|---|---|
| 字段名 | `data-field-name` | `data-field-name` |
| 标签 | `.ef-form-item-label` 文本 | `data-field-alias`，缺省用 `formControl.*` 翻译 |
| 类型 | `data-field-type` | `data-field-type` |
| 配置 | `data-*`（见参考文档 §10） | 同左 |
| 顺序 | DOM 顺序 | DOM 顺序（与字段行统一编号） |

### 6.2 生命周期

保存以**版本**为单位（`extractAndPersistFieldConfig($html, $view, $version)`）：

- **新增**：本版本快照有、画布有 → 创建/更新 `ViewField` 工作集并写入本版本快照。
- **更新**：两边都有 → 更新配置；字段名变了视为「重命名」（§7.3）。
- **失联**：本版本快照有、画布无 → 标记 `retiredAt`，从本版本运行期表单移除、列保留（§7.4）。
- **其他版本不受影响**：删除只作用于本版本快照；其他版本的快照与工作集不被触碰（§10.8）。
- **切换编辑版本**：先 checkout 目标版本快照回填工作集，再允许编辑。

### 6.3 保存期校验（拒绝保存的错误）

- 字段名非法 / 重复且无法自动消歧。
- `fieldType` 不在 `FieldTypeMap::allowedTypes()`。
- `tel` 的自定义正则非法（现有 `resolveTelRule()` 已能判定）。
- 字段绑定到模型属性但类型不兼容（§7.3 兼容矩阵）。

### 6.4 验收

- 「费用报销」这类表格设计保存后，`platform_view_field` 出现全部字段（数量 = 画布控件数 − 纯展示控件）；
- 字段配置与面板显示一致（刷新后重载不丢失）；
- 字段行设计的既有行为零回归。

---

## 7. 发布侧：声明 → 模型 + 表

### 7.1 触发

- P3.1 通过 CLI 触发：`php bin/console ef:form:publish-model <viewId> [--view-version=1_0] [--rename=old:new] [--no-migrate-json] [--apply]`，默认 dry-run，`--apply` 才写类文件、元数据并执行迁移。
- **应用发布自动触发**（2026-11-26）：`AppPublishService::publish()` 在冻结字段快照后，对应用内**未绑定模型且有字段**的表单视图自动执行一次发布（安全变更放行；不安全变更、字段级不支持或异常只记日志，不阻断发布）。新建子表会在同一次发布里**自动迁移历史明细 JSON**；CLI 可用 `--no-migrate-json` 跳过。
- 保存（Ctrl+S）**不**执行迁移。

### 7.2 schema 快照与 diff

发布时计算「期望 schema」（来自 `ViewField`）与「当前 schema」（来自 `EntityProperty` + `Doctrine` 元数据）的差异：

| 变更 | 规则 | 数据影响 |
|---|---|---|
| 新增字段 | `ALTER TABLE ADD COLUMN`，`nullable`（必填字段先加可空列，回填后转 NOT NULL 可选） | 无 |
| 改类型（安全） | 由 `ModelChangePolicy` 判定：长度增大、`string→text`、decimal 精度/小数位放大；通过后更新 `EntityProperty` 并重生成类 | 无损 |
| 改类型（不安全） | 其余一律阻断并列出明细（如 `text→integer`） | — |
| 改必填 | `NULL→NOT NULL` 需先全量回填默认值；无法回填则拒绝 | 需确认 |
| 唯一 | 先查重，再建唯一索引；有重复则拒绝 | — |
| 删除字段 | **不 `DROP`**：新 schema 不含该字段时标记为下线（`EntityProperty.businessField=false`），类文件仍保留该属性，列与历史数据保留 | 保留 |
| 改名 | 通过 `--rename=old:new` 显式声明：新增新列 + 复制旧列数据 + 旧列下线（不使用 `RENAME COLUMN`，可回滚） | 保留 |
| 外键（`entityRef`） | 直接 `ManyToOne`（发布时自动建） | — |

> **实施（2026-11-26）**：新增 `ModelChangePolicy`（安全变更判定）；`FormModelPublisher` 的 `plan()` 输出 `adds / evolves / retires / renames`，仅 `changes`（不安全变更）与字段级 `unsupported` 阻断；`publish()` 保留下线字段的类属性与列，改名在新列建好后用 `UPDATE ... SET new = old` 回填（旧列不动），并调用 `FieldRenameService` 重写工作集、版本快照与设计稿中的引用（见 §7.5）。

### 7.3 类型变更兼容矩阵（摘要）

| 从 \ 到 | string | text | integer | decimal | boolean | date | json |
|---|---|---|---|---|---|---|---|
| string | — | ✅ | ⚠️需校验 | ⚠️需校验 | ⚠️需校验 | ⚠️需校验 | ✅ |
| text | ✅ | — | ⚠️ | ⚠️ | ❌ | ⚠️ | ⚠️需校验 |
| integer | ✅ | ✅ | — | ✅ | ⚠️ | ❌ | ✅ |
| decimal | ⚠️精度 | ✅ | ⚠️截断 | — | ❌ | ❌ | ✅ |
| boolean | ✅ | ✅ | ⚠️ | ⚠️ | — | ❌ | ✅ |
| date | ✅ | ✅ | ❌ | ❌ | ❌ | — | ✅ |
| json | ✅ | ✅ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | — |

`⚠️` = 允许但必须先做数据检查，失败则中止并给出可读原因。

### 7.4 发布事务

```
1. 生成候选 schema（内存快照，不落库）
2. diff + 兼容性检查（失败 → 中止，旧版本不受影响）
3. 归档当前版本：类文件 → src/ModelHistory/{AppClass}/{version}/，schema → schema.json
4. 生成迁移文件（doctrine:migrations:diff）
5. 获取 schema 锁（DB advisory lock 或 platform_app 行锁）
6. 生成/更新实体类文件（先写临时文件，成功后原子替换；含子模型）
7. 执行 migrate（记录输出）
8. 写 platform_model_version（版本、schema、class_path、table_name、release_id）
9. 写 AppRelease：schemaVersion 指向模型版本
10. 释放锁；失败则恢复实体文件备份（EntityService::backupEntity 机制）并保持旧版本
```

并发：同一应用的发布必须串行（锁 + `updatedAt` 乐观校验）；设计器与模型管理 UI 同时改模型时，使用同一把锁。

归档目录固定为 `src/ModelHistory/`（与视图的版本目录同构；不在 `src/Entity` 下，因此不被 Doctrine 映射，见 §5.2）。

### 7.5 字段改名联动

改名会破坏这些字符串引用，必须一次性重写（已实现于 `FieldRenameService`，由发布流程在 `--rename` 后调用）：

- `ViewField.fieldName` 与画布 `data-field-name`
- `config.showCondition` 中的字段引用
- `config.formula` 表达式（按标识符边界替换，`f_old_1` 不会误伤 `f_old_10`）
- 数据关联（`sourceField` 等）与图形绑定（`graphicBindField` / `graphicBranches`）
- 设计稿 `data-formula-expr` / `data-show-condition` / `data-graphic-*` / `data-*-field` 属性
- 版本快照（字段名与所有配置；schema 迁移允许更新冻结快照，不改变冻结标记）

规则：

- 只有**精确值**相等的字符串才替换（标签、说明等文本不动）；公式与 JSON 属性按标识符边界替换。
- 重写失败会作为 warning 返回，不静默丢弃。
- `EntityProperty` 侧按 §7.2 的“新列 + 回填 + 旧列下线”处理，不做物理 `RENAME COLUMN`。
- 明细表子字段（`config.entryFields` 内的名字）目前**不**自动重写，需人工确认。

### 7.6 AppRelease 扩展

新增字段（迁移到 `platform_app_release`）：

- `schemaVersion`（int）：指向 `platform_model_version.version`
- `schemaSnapshot`（json，可选冗余）：当前版本的模型/字段/列/索引快照

模型版本的权威记录在 `platform_model_version`（§5.5）；`AppRelease` 只保存指针，避免同一份 schema 存两处。

用途：历史记录回显、回滚、审计。

### 7.7 验收

- 新表单首次发布建表成功，字段与画布一一对应；
- 二次发布只产生必要 diff（无变更时零迁移）；
- 改名后条件/公式/关联不悬空；
- 迁移失败时模型与旧版本保持一致。

---

## 8. 运行期：模型 → 槽位（hydrate）

### 8.1 算法

```
renderPage(view, data, version = current):
  if 设计含 form_widget            → 现有 renderCustomDesign()
  else:
    fields  = fields(view, version)      // 快照优先（§10.8），实例钉定
    built   = FormFieldRenderer::build(view, data, version)
    html    = 读取 designFile(view, version)（剥编辑器元素）
    html    = hydrateDesignWidgets(html, built.formView, built.fields)
    return wrap(html, formStart/End 视宿主模式)
```

`hydrateDesignWidgets()`：

```
DOM 解析 html
for each 元素 with [data-field-name]:
    name = data-field-name
    if formView 无该子字段            → 保留原样（兼容旧设计 / 无字段设计）
    if 该字段是不建列类型             → 保留原样（前端脚本负责）
    else:
        widgetHtml = 渲染 form_widget(formView[name])   // ef_ui_form_theme
        errorsHtml = 渲染 form_errors(formView[name])
        保留槽位外层 .ef-form-widget / data-* / 单元格布局
        用 widgetHtml 替换槽位内部的输入控件（input/select/textarea/选择器占位）
        在槽位后追加 errorsHtml
返回 html
```

### 8.2 保留与替换的边界

- **保留**：`.ef-form-widget` 外层、`data-*`、单元格与表格结构、图形/文本块、自由定位元素。
- **替换**：控件内部的输入元素（designer 生成的静态 `<input>`）。
- **追加**：字段错误、CSRF 隐藏域（在 `form_start` 内）。
- **不处理**：设计器画布（编辑态仍用静态控件，避免点击/拖动被表单控件拦截）。

### 8.3 宿主模式

| 宿主 | 输出 | 表单标签 |
|---|---|---|
| 独立页 `/views/{id}` | 整页 | 由 `renderPage` 包裹 `form_start` / `form_end` |
| fragment（`data-view-form` / API） | 片段 | 由宿主渲染，hydrate 只输出字段与错误 |
| 应用运行时（P4） | 片段 | 由运行时控制器创建表单并渲染 |

禁止嵌套 `<form>`：hydrate 前检测设计源码中是否已有 `form_start`，有则走 `renderCustomDesign`。

### 8.4 与现有前端脚本的契约

hydrate 后以下脚本沿用现状工作（它们基于 `name` 与 `data-*`）：

| 脚本 | 依赖 | 备注 |
|---|---|---|
| `default_value.js` | `data-default-value` / `[name$="[key]"]` | 首次渲染回填；数据关联优先 |
| `condition.js` / `condition_editor.js` | `data-show-condition` | 隐藏时禁用输入并跳过必填 |
| `control_datalink.js` | `data-link-*` | 目标字段需有 `name`（现状缺失，hydrate 后修复） |
| `required_bg.js` | `required` 属性 | hydrate 后由 Symfony 输出 |
| 公式 / 时长 / 汇总 | `data-formula` / `data-duration` / `data-relation-summary` | 继续使用 `FormFieldRenderer` 输出的属性 |
| `control_graphic_binding.js` | `graphicBindField` | 读取控件当前值 |

### 8.5 预览一致性

设计器「预览」与运行期走同一条 hydrate 路径（`ViewEditorController` 的预览分支改为调用 `renderPage`），避免"预览好看、运行期是静态"的错觉。

**实施进度（2026-11-25）**：P2 已落地——新增 `App\Service\Form\FormDesignHydrator`，`FormLayoutService::renderPage()` 的「自定义布局」分支在剥掉编辑器元素后执行 hydrate：`[data-field-name]` 槽位替换为 `form_widget` + `form_errors`，保留槽位外层与 `data-*`；无 `<form>` 时用 `form_start/form_end` 包裹（含 CSRF）。预览与独立页共用该路径。字段不在 `FormView` 中（纯展示/计算/未绑定）时保留静态标记；同一字段名的重复槽位只填充第一个。尚未做：fragment/API 路径的 hydrate、实例钉定（P4）、提交端点（P4）。

### 8.6 验收
- 表格布局的控件渲染出真实 `name="form[字段名]"`、`required`、`pattern`；
- 提交错误在单元格内显示，不破坏表格；
- 条件/数据关联/默认值在表格布局中生效；
- 字段行布局零回归。

---

## 9. 提交与数据

### 9.1 通用运行时控制器

```
POST /views/{id}（独立页）或 app 运行时入口
  1. $built = FormFieldRenderer::build($view, $record)
  2. $form->handleRequest($request)
  3. 无效 → 422 + 重新渲染（带错误、保留输入）
  4. 有效 → flush($record)
  5. 独立字段（mapped=false）→ StandaloneFieldStore::save()（已由 POST_SUBMIT 处理）
  6. 触发工作流 / 事件
```

**实施进度（2026-11-26）**：P4 已落地——`POST /views/{id}` 与 GET 共用路由：构建一次 `FormInterface`，`handleRequest` 校验；有效则 `FormSubmissionService::persist()` 落库（子表随父级 `cascade` 持久化）并以 PRG 重定向到记录详情；无效返回 422 并用同一个表单回显错误。仅允许绑定**生成模型**（`App\Entity\Generated\*`）的视图提交，绑定业务实体的视图返回 400。新建记录写入 `schema_version` 并启动应用工作流（`FormWorkflowLauncher` 适配 final 的 `WorkflowEngine`），失败只记日志、不回滚记录。记录页已落地：`/views/{id}/records`（列表 + 分页）、`/views/{id}/records/{rid}`（详情）、`/views/{id}?record=<rid>`（编辑，走同一表单）。尚未实现：记录删除、列表筛选/导出、fragment 路径提交。

### 9.2 数据映射

- 表单有自有模型 → 全部字段 `mapped=true`；不再依赖 `platform_form_data`。
- 绑定已有实体（员工/部门等）→ 沿用现有 `ViewField.entity` + `FormFieldRenderer`。
- 未发布字段 / 纯展示控件 → 不参与提交。

### 9.3 版本与历史

- 记录表增加 `schema_version`（字符串，取视图版本号如 `1_0`）；新建记录写入当前版本，编辑不改写。
- 读取历史记录时按 `schema_version` 取 `platform_model_version.schema`（§5.5）：字段缺失显示为空，已下线字段不显示。
- 列只增不删（§7.2），因此旧记录不会因字段删除而丢失数据。

> 实现：`FormModelPublisher` 给父模型追加保留列 `schema_version`（`EntityProperty.businessField=false`，不在表单/列表中展示）；`FormSubmissionService::persist(..., isNew=true)` 写入。**详情页按记录版本回显**（2026-11-26）：`RecordSchemaResolver` 读取 `platform_model_version.schema` 的字段与标签，后加字段不显示、改名前的标签保留；找不到快照才回退当前业务字段。编辑历史记录时页面提示「保存于模型版本 X，当前表单为 Y」，编辑按当前字段保存。

### 9.4 验收

- 提交成功写入实体表，重新打开表单回显正确；
- 校验失败不丢输入、错误定位到单元格；
- 未发布（草稿）表单不允许提交。

### 9.5 应用运行时入口与权限

- **入口**：应用中心卡片新增「使用」按钮（仅已发布应用），跳转 `GET /app/{id}`；控制器解析应用的 `form` / `list` 视图：已发布模型直接进入记录列表，未发布模型显示「模型尚未发布」提示。
- **权限**：`AppPermissionService::can()` 按 `AppMember`（员工/部门/岗位/角色）判定 `view / create / edit`；系统管理员（`ROLE_ADMIN` 及以上，含 `ROLE_SYS_ADMIN`）放行（控制器用 `isGranted('ROLE_ADMIN')` 展开角色层级，避免只存 `ROLE_SYS_ADMIN` 时误判）。视图未挂到任何应用时（设计器预览/独立视图）不做限制。
- **路由守卫**：`/views/{id}`（GET `view`、POST 新建 `create`、编辑 `edit`）、`/views/{id}/records`、`/views/{id}/records/{rid}` 均校验应用成员权限；无权限返回 403（`AccessDeniedHttpException`，不再跳登录页）。
- **行级数据范围**（2026-11-26）：发布流程给父模型追加保留列 `owner_employee_id` / `owner_department_id`（非业务字段），新建记录时由 `FormSubmissionService` 写入当前员工与部门；记录列表按 `dataScope` 生成查询条件（`self` → 本人、`department` → 本部门、`department_and_below` → 部门子树（嵌套集查询）、`all` → 不限），详情/编辑用 `RecordScope::allows()` 做单条校验。迁移前已发布的模型需要重新 `--apply` 才会补这两列；没有归属列的历史模型不做行级过滤。
  管理员（`ROLE_ADMIN` 及以上）不受行级范围限制。
- **未做**：部门子树之外的岗位/角色维度归属、跨应用数据共享。

---

## 10. 版本冻结与实例钉定（改新版本，不动老实例）

### 10.1 三条不变量

1. **已发布的版本产物只读**：设计、字段快照、schema、工作流、字典绑定一旦发布，不再被后续编辑改写。
2. **实例钉住版本**：每张表单实例（草稿或已提交）在创建时写入当时的版本组合，之后所有渲染与行为都按它解析。
3. **回滚只切指针**：撤销发布只改变"新建入口"指向的版本，不修改、不删除任何已钉定的实例与产物。

满足这三条，"新增字段/改样式/回滚"就不会影响在途和已结束的表单。

### 10.2 需要版本化的产物

| 层 | 产物 | 现状 | 需补 |
|---|---|---|---|
| 视图 / 布局 | `design.twig`（按版本目录） | **已有**：`ViewVersion` + `ViewPathResolver::designFile(view, version)` | 发布时把版本写给实例 |
| 字段 / 组件配置 | 字段快照（类型/标签/必填/校验/选项/默认值/条件） | **缺**：`platform_view_field` 只有 `view_id`，没有版本 | 新增 `ViewFieldVersion`（快照表，详见 §10.8） |
| 模型 / schema | 类文件 + 列定义 + 快照 | 设计 §5.5（`platform_model_version`） | 实例记录 `schema_version` |
| 工作流 | 节点、审批人、条件、表单映射 | `WorkflowDefinition.version` **只是计数器** | `WorkflowVersion` 快照 |
| 字典 / 选项 | 选项集版本 | **已有**：`config.optionBinding` 锁定版本 | 保持 |
| 渲染器行为 | `rendererVersion`（前端契约） | 无 | 快照里记录，兼容开关（§10.6） |
| 资源清单 | 资源 id/角色、权限、字典 | **已有**：`AppRelease.resources/permissions/dictionaries` | 增加 `viewVersion` / `schemaVersion` 指针 |

### 10.3 实例侧新增列

表单实例（记录/草稿）增加：

| 列 | 含义 |
|---|---|
| `view_version` | 实例使用的视图版本（`1_0`） |
| `schema_version` | 实例对应模型版本（指向 `platform_model_version`） |
| `workflow_version` | 实例使用的流程版本 |
| `release_id` | 实例创建时的应用发布（审计） |
| `renderer_version` | 实例渲染时使用的组件契约版本（§10.6） |

草稿创建即写入；之后审批页、详情页、打印、导出**只读这些列**，不读 `currentVersion` / 当前 `ViewField`。

### 10.4 解析链（运行期唯一入口）

```
render(instance):
  version   = instance.view_version
  design    = designFile(view, version)              # 已有
  fields    = ViewFieldVersion.snapshot(view, version)  # 需补
  schema    = platform_model_version(instance.schema_version)
  workflow  = WorkflowVersion(instance.workflow_version)
  renderer  = component contract(instance.renderer_version)
→ hydrate / 校验 / 审批全部基于以上，禁止回退到"当前版本"
```

所有入口（`renderPage`、`renderFragment`、预览、API）都必须显式接收版本参数；缺省才使用当前版本（仅用于新建）。

### 10.5 场景推演

| 操作 | 在途老实例 | 新实例 | 已结束实例 |
|---|---|---|---|
| 新版本新增字段 / 调整样式 | 按 `1_0` 快照渲染，字段不变 | 用 `1_1` | 不变（只读 `1_0`） |
| 回滚到旧版本 | 不变 | 新建回到 `1_0` | 不变；`1_1` 的在途实例继续完成 |
| 删除字段（下线） | 快照仍含该字段，照常显示/提交 | 新版本无该字段 | 快照含该字段，可回显 |
| 破坏性模型变更 | 读旧表/旧列（物理版本表或列兼容，§5.5/§7.2） | 用新表 | 读旧表 |
| 修改选项集 | 锁定版本不变 | 新版本可换绑 | 锁定版本不变 |

### 10.6 组件的"行为"能冻结到什么程度

- **逻辑（校验、条件、默认值、公式、数据关联、审批流）**：可以完全按版本冻结——规则都在快照里，引擎读取快照执行。
- **样式（布局、单元格、图形）**：可以按版本冻结——`design.twig` 本身就是按版本的。
- **运行时 JS/CSS 行为**：全局静态资源无法"位级回放"。策略是：
  1. **契约向后兼容**：快照里的字段类型与 `data-*` 是契约，渲染器必须持续支持旧契约；
  2. **行为开关**：快照记录 `renderer_version`，旧版本可显式沿用旧交互（新行为只对新快照生效）；
  3. **控件渲染器不删除**：下线的控件保留渲染分支（只从调色板移除），否则老快照打不开；
  4. 位级复现只有在"发布时冻结静态资源包"时才能做到——成本高，仅在合规/审计场景按需启用。
- 结论：**业务逻辑与样式可以严格冻结；前端实现细节按"向后兼容 + 开关"处理**，这是可维护性与审计要求之间的平衡点。

### 10.7 现状差距（为什么今天还做不到）

- `ViewField` 没有版本：`platform_view_field` 只有 `view_id`，没有 `version` 列；改字段会影响所有版本的渲染。
- 具体三处代码：
  - `FormFieldRenderer::build()`：`findBy(['view' => $view], ['sortOrder' => 'ASC'])`，读的是该视图的**全部**字段；
  - 保存 upsert：`findOneBy(['view' => $view, 'fieldName' => $fieldName])`，按「视图 + 字段名」定位，不带版本；
  - 保存清理：`findBy(['view' => $view])` 后删除画布中不存在的字段——在 `1_1` 删掉的控件，会把 `1_0` 共用的那行也删掉。
- 字段行布局的**运行期并不渲染设计稿**：`renderPage()` 用版本目录只决定"怎么排"，实际表单由 `ViewField` 重建（`renderFragment` → `_form_fields.html.twig`）。所以老版本"看起来没变"的设计稿，运行期显示的是共享字段行。
- 表格布局看起来没变，是因为它目前按静态 HTML 原样输出、还没有 hydrate；P2 接通后会同样读取共享字段。
- `AppRelease` 只存资源 id/角色与字典版本，没有视图版本、字段快照、schema 指针。
- `renderPage()` 固定使用 `currentVersion()`，没有实例版本入口。
- 没有"表单实例"实体（应用运行时尚未落地），因此也还没有钉定字段。
- `WorkflowDefinition.version` 只是自增计数，没有历史快照。

### 10.8 字段快照：`ViewFieldVersion`

这是"新版本加字段不影响老表单"的核心缺口。当前 `platform_view_field` 没有 `version` 列，保存 upsert 的键是 `(view_id, field_name)`，运行期 `FormFieldRenderer::build()` 读的是该视图的全部字段——三个环节都不带版本。补一张快照表即可闭合。

#### 表结构

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | uuid | 主键 |
| `view_id` | uuid | FK → `platform_view`，`ON DELETE CASCADE` |
| `version` | string(32) | 版本号（`1_0`） |
| `snapshot` | json | 字段全量快照 |
| `checksum` | string(64) | 规范化后的 sha256，用于去重 / diff / 防漂移 |
| `frozen` | boolean | 已冻结（发布或切版后拒绝改写） |
| `seeded` | boolean | 由迁移播种（无历史快照） |
| `frozen_at` / `created_at` / `updated_at` | | |

唯一约束：`UNIQUE(view_id, version)`。

`snapshot` 结构：

```json
{
  "fields": [
    {
      "fieldName": "f_tel_1",
      "fieldType": "tel",
      "fieldLabel": "联系电话",
      "entity": null,
      "sortOrder": 3,
      "retiredAt": null,
      "config": { "required": true, "phoneRule": "mobile" }
    }
  ],
  "meta": { "generatedFrom": "1_0", "schemaVersion": null }
}
```

#### 生命周期（checkout / save / freeze）

| 时机 | 行为 |
|---|---|
| 新建版本（`ViewVersionService::createVersion`） | 复制源版本快照到新版本；源无快照时用当前 `ViewField` 播种并标记 `seeded`。与现有 `optionBindingService->pinLatest()` 同一批次（那里已经是"发布冻结"的钩子） |
| 切换编辑版本（checkout） | 把目标版本快照**回填 `ViewField` 工作集**，保证属性面板看到的是该版本的字段，而不是另一版本遗留的编辑状态。触发点：编辑器打开（`ViewEditorController::editor`）、版本激活（`ViewVersionApiController::activate`）、新建版本（`ViewVersionService::createVersion`）；工作集所属版本记在 `sectionConfig.fieldWorkingVersion`，切换前先把旧工作集播种给旧版本，避免未保存编辑被丢弃 |
| 保存画布 | `extractAndPersistFieldConfig($html, $view, $version)`：写回该版本快照（upsert）+ 同步工作集；**删除只作用于当前版本**，不触碰其他版本 |
| 冻结 | 版本发布/切走后 `frozen=true`，保存被拒绝并提示"新建版本"；管理员可显式解锁（写审计）。应用发布（`AppPublishService::publish()`）时，把资源清单里引用的视图版本**一并冻结**，不只冻结模型 |
| 回滚 | 只把目标版本设为当前、新实例钉到它；快照不改写 |

#### 工作集与快照的关系

| 对象 | 角色 | 写入时机 |
|---|---|---|
| `ViewField` | 当前编辑版本的**工作集**（草稿） | 保存画布时同步 |
| `ViewFieldVersion` | 每个版本的**只读快照** | 新建版本 / 保存时写入，冻结后只读 |

运行期只读快照；编辑器只读写工作集与该版本的快照。

#### 运行期读取

```
fields(view, version):
  1. ViewFieldVersion(view, version) 命中 → 用 snapshot
  2. 未命中 → 回退 ViewField（兼容旧数据），并记录 warning 以便补种
  3. 永不读取"另一个版本"的工作集
```

`FormFieldRenderer::build()` 改为接受版本参数，内部走 `fields(view, version)`。

#### 迁移与播种

- 为每个已存在的 `ViewVersion` 生成一条快照：内容取当前 `ViewField`，标记 `seeded=true`，并记录"历史版本字段可能已被后续编辑污染"的告警。
- 播种只发生一次；此后每次 `createVersion` 自动携带快照。

#### 验收

- 在 `1_1` 新增字段、删除控件、修改必填后，`1_0` 快照的 `checksum` 不变；
- 切回 `1_0` 编辑，属性面板显示与 `1_0` 快照一致的字段；
- `1_0` 的运行期表单不出现 `1_1` 的字段，`1_1` 删掉的控件在 `1_0` 仍有效；
- `frozen` 版本保存被拒绝并提示新建版本；
- 两个版本的快照可 diff 出字段差异。

### 10.9 落地要点

1. 新增 `ViewFieldVersion`（`view_id` + `version` + `snapshot` + `checksum` + `frozen`）与 `WorkflowVersion`；版本创建/保存时写快照，发布后冻结（§10.8）。
2. `renderPage/fragment/preview` 增加 `version` 参数；`FormFieldRenderer::build()` 按 `fields(view, version)` 读快照，调用方传实例版本。
3. 记录表加 §10.3 的钉定列；新建时读取当前发布版本。
4. 回滚只改 `App.currentRelease` 与"新建入口"的指针（现有 `AppPublishService::rollback()` 已是"切指针"语义，可复用）。
5. 快照读取加缓存（view + version + checksum），发布/保存时失效。

### 10.10 验收

- 新版本发布后，老草稿打开：字段、样式、校验、默认值、条件与发布时完全一致；
- 回滚后：新草稿回到旧版本，老草稿与 `1_1` 在途实例不受影响；
- 已结束记录：详情、打印、导出与提交时一致；
- 字段快照可 diff，能列出两个版本之间的字段差异；
- 下线控件仍能渲染历史快照。

---

## 11. 明细表：从 JSON 到子表

### 11.1 触发与产物

- 控件 `collection`（调色板「明细表」）→ 发布时生成**子模型 + 子表**，不再只是 `json` 列。
- 子字段来源：`config.entryFields`（面板已有：label / type / name / required / 选项）。
- 产物：子表 `app_form_{app}_{field}`、子类 `{ParentModel}{StudlyField}`、父类上的 `OneToMany`。

### 11.2 表结构

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | `uuid` | 主键 |
| `parent_id` | `uuid` | FK → 父表 `id`，`ON DELETE CASCADE`，建索引 |
| `sort_order` | `integer` | 行顺序（默认 0），支持行拖拽排序 |
| `{entry field}` | 按 §4 映射 | 每个子字段一列 |

子字段的 `unique` 声明建唯一索引（含 `parent_id` 的联合唯一），其余按 §7.2 规则。

### 11.3 类结构

- 父类：`#[ORM\OneToMany(targetEntity: Child::class, mappedBy: 'parent', cascade: ['persist', 'remove'], orphanRemoval: true)]` + `#[ORM\OrderBy(['sortOrder' => 'ASC'])]`，并提供 `addItem` / `removeItem`。
- 子类：`#[ORM\ManyToOne(targetEntity: Parent::class, inversedBy: 'items')]` + `#[ORM\JoinColumn(name: 'parent_id', referencedColumnName: 'id', onDelete: 'CASCADE', nullable: false)]`。
- 生成器需要支持**关系属性**（现有 `ModelStep::propertyBlock()` 只生成标量与 `ManyToOne`，需补 `OneToMany` 与集合初始化 `ArrayCollection`）。

### 11.4 表单

- 父字段使用 `CollectionType`：
  - `entry_type`：改造 `CollectionEntryType`（`src/Form/Common/CollectionEntryType.php`），支持 `data_class` = 子类，子字段名与子模型属性同名 → `mapped=true`；
  - `allow_add` / `allow_delete` 取 `config.allowAdd` / `allowDelete`；
  - `prototype` = true，前端沿用现有原型行脚本（新增行、删除行、行内控件初始化）。
- 行内校验：子字段的 `required` / 类型约束在每条 entry 内生效；集合级规则（最少/最多行数）作为父字段约束，后续补充。
- 计算类子字段（`formula` / `duration`）不建列，仍由前端计算后随行提交（或只读展示）。

### 11.5 保存与回显

- 提交：`CollectionType` 直接写入子实体；`orphanRemoval` 删除被移除的行。
- 回显：父表单加载时按 `sort_order` 排序；"空行"由 `delete_empty` 清理。
- `relationSummary` 从"解析 JSON 汇总"升级为 **DQL 聚合**（`SUM` / `COUNT` / `AVG`），大数据量不再全量反序列化。
- 列表/报表页可直接 `JOIN` 子表做筛选与统计。

### 11.6 版本与迁移

- 子模型随父模型同一 `schemaVersion`（§5.5），子字段增删改走 §7.2 同一规则：新增列、安全类型变更（`ModelChangePolicy`）、删除字段**下线保留列**（`businessField=false`，类与列保留）。
- 历史设计里 `collection` 存的是 `json`：**首次创建子表时自动迁移**（发布流程在建表并执行迁移后，对新建子表逐父记录读取同名历史 `json` 列与 `platform_form_data` 并写入子行；已有子行的父记录跳过，`--apply` 语义下同步删除已迁移的独立值）。发布时可用 `--no-migrate-json` 跳过；需要重跑或强制追加时用命令：`ef:form:migrate-collection <viewId> <field> [--apply] [--force]`。
- 删除子字段：列保留 + `EntityProperty.businessField=false`；删除整个明细控件：子表保留（下线），不 `DROP`。
- 子字段**改名**目前不随 `--rename` 处理（父级字段名映射不适用于子字段），需人工迁移或后续补。 

### 11.7 限制

- **不支持嵌套明细**（子表里再放明细表）：保存时拒绝并提示。
- 子表内的附件/图片字段存路径，文件归属父记录。
- 单记录行数上限（默认 500，发布参数可调），避免一次提交过大。
- 子表不支持继承/多态。

### 11.8 验收

- 发布后子表存在，含 FK、索引与 `sort_order`；
- 新增/删除/排序行可保存并正确回显；
- 子字段校验生效，错误定位到行；
- `relationSummary` 由 DQL 计算且结果与旧 JSON 一致；
- 历史 JSON 数据可搬迁且不丢行。

**实施进度（2026-11-25）**：P3.2 已实现子模型/子表编译（`OneToMany` + `ManyToOne`、级联与 orphanRemoval）、生成器关系支持、`collection` 映射子实体集合（`CollectionEntryType` + `data_class`）。**2026-11-26 补子表演进**：子字段支持新增、安全类型变更与「下线保留列」，父/子计划都输出 `adds / evolves / retires`；**新建子表时自动迁移历史 JSON**（发布流程内，`--no-migrate-json` 可跳过），命令 `ef:form:migrate-collection` 保留用于重跑/强制追加。尚未实现：嵌套明细限制校验、子字段改名、`relationSummary` 的 DQL 聚合升级。

---

## 12. 分期与验收

| 阶段 | 范围 | 产出 | 验收 | 规模 |
|---|---|---|---|---|
| **P0** | 本文档 | 方案、映射表、diff 规则 | 评审通过 | 已完成 |
| **P1 声明** | 保存侧提取全部控件、重名治理、`FieldTypeMap`、**`ViewFieldVersion` 快照与 checkout/冻结（§10.8）** | `ViewField` 完整；字段按版本快照隔离 | §6.4、§10.8 | L |
| **P2 绑定** | hydrate、表单外壳、预览同路径 | 表格布局可填写/校验 | §8.6 | L |
| **P3 模型** | 每表单模型、模型版本（§5.5）、schema diff、发布事务、AppRelease 扩展、明细表子表（§11） | 发布建表/改表；子表可用 | §7.7、§11.8 | XL |
| **P4 落地** | 运行时提交控制器、**实例钉定（§10）**、记录版本、工作流联动 | 一条真实记录，且老实例不受新版本影响 | §9.4、§10.9 | L |

依赖：P2 可在 P1 后独立验证（用 `mapped=false` 的独立字段；`collection` 暂按 `json` 兜底），P3 才需要模型与子表；P4 依赖 P3。

P1 的字段快照（§10.8）必须先于 P2 的 hydrate：hydrate 读取的是 `fields(view, version)`，没有快照就仍然会读到共享工作集。

**实施进度（2026-11-25）**：P1 已落地——`FieldTypeMap`、全量字段提取（含单元格控件与重名回写）、`ViewFieldVersion` 快照（保存写/新建复制/发布冻结/按版本读取）、checkout 编辑隔离。P2 已落地——`FormDesignHydrator` 槽位 hydrate + `form_start/end`（CSRF），预览同路径。P3.1/P3.2 已落地——模型版本表、`ModelSchemaBuilder` / `ModelSchemaDiff` / `FormModelPublisher` / `ef:form:publish-model`；`ModelFileGenerator`（标量 + 关系）；明细表编译为子模型与子表；发布后绑定 `view.formEntity`，运行期按属性名映射，`collection` 映射子实体集合。P4 已落地——`POST /views/{id}` 提交（构建一次表单 → `handleRequest` → 落库 → PRG；无效 422 回显错误），保存后触发应用工作流；记录列表/详情/编辑与 `schema_version` 钉定已落地，**详情按记录版本快照回显**（后加字段不显示、旧标签保留），编辑历史记录有版本提示。P3.3 已落地——应用发布自动发布未绑定模型（失败不阻断）；`ModelChangePolicy` 受控演进（长度增大、`string→text`、decimal 放大）；删除字段改为「下线保留列」；`--rename=old:new` 以「新列 + 回填 + 旧列下线」实现，并由 `FieldRenameService` 重写引用；**子表字段同样支持新增 / 安全变更 / 下线保留列**。**尚未完成**：fragment 路径 hydrate/提交、行级数据范围（self/department/all）应用到列表查询、子字段改名、系统菜单入口（当前从应用中心「使用」进入）。**运行时入口与权限已落地**：应用中心「使用」→ `/app/{id}`，`/views/*` 与记录页按 `AppMember` 校验 `view/create/edit`（管理员放行）；**行级数据范围**（self/department/department_and_below/all）已应用于列表与单条记录的详情/编辑。

模型版本（§5.5）先于模型生成落地：P3 的第一件事是建 `platform_model_version` 与归档目录，后续每次生成都写一条，避免"先生成后补版本"的历史包袱。

---

## 13. 风险与回滚

| 风险 | 说明 | 缓解 |
|---|---|---|
| 运行期 DDL | `MigrationService` 用 `exec` 同步执行，无锁无回滚 | 发布期执行 + advisory lock + 迁移前备份 + 失败恢复实体文件 |
| 新类文件不可见 | 生产 `composer dump-autoload --optimize` 的 classmap 不含新类 | 发布后执行 `dump-autoload`，或在部署流程中重建；文档化 |
| opcache / worker | FrankenPHP worker 内符号表已固定 | 发布后重启 worker（沿用现有部署约定） |
| 迁移失败半途 | 表已改、类未更新 | 先写类文件再迁移；失败回滚类文件与迁移，保持旧版本可用 |
| 并发编辑 | 模型管理 UI 与设计器同时改 | 同一把 schema 锁 + `updatedAt` 乐观校验 |
| 字段删除误伤 | 历史数据不可见 | 列保留（软删除），界面提示「已下线」 |
| 表格布局性能 | hydrate 需 DOM 解析每个请求 | 结果缓存（按 view + version + hash），失效于发布 |
| 历史版本误入映射 | 旧版本类若放进 `src/Entity` 会与当前表冲突 | 历史版本固定在 `src/ModelHistory`（映射目录之外）；发布流程校验目标路径 |
| 版本回滚不可逆 | 类型变更 / 数据转换失败后难以恢复 | 记录「备份列 + 反向迁移」；破坏性变更走人工确认与物理版本表 |
| 生成物漂移 | 提交进仓库的类与 DB 快照不一致 | CI 校验：按 `platform_model_version` 重新生成，diff 必须为空 |

---

## 14. 未决问题

1. **审批页的部分字段**：共享模型下 `ViewField` 子集是否需要「只读 / 隐藏 / 不可编辑」三种语义（现只有只读）。
2. **删除应用的清理**：应用删除后，生成的类与表如何回收（保留 / 归档到 `src/ModelHistory` / 手动）。当前倾向：类归档，表保留并标记下线。
3. **物理版本表的启用阈值**：什么程度的破坏性变更才值得为某一版本单独建表（默认关闭，需人工决策）。
4. **迁移失败的可逆边界**：`DROP` 一律不做，但"改类型 + 数据转换"失败时是否能自动回滚到旧列，需要确定实现方式（备份列 vs 整表快照）。
5. **子表行数上限**：默认 500 是否合适；超限时的降级（分页式明细？）尚未设计。
6. **草稿升级（re-pin）**：草稿是否允许显式"升级到新版本"？若允许，需要哪些前置校验（新版本必填字段补录、破坏性变更阻断）。
7. **rendererVersion 的升级粒度**：哪些前端改动必须升版本（交互/校验行为变化），哪些可以直接对所有版本生效（纯 bug 修复）。
8. **工作流快照的最小集**：节点、审批人、条件、表单映射之外，是否还要包含通知模板与超时策略。
9. **冻结后是否硬禁止保存**：当前设计是"拒绝保存并提示新建版本"；需要确认是否允许管理员临时解锁（带审计）。
10. **checkout 冲突**：切换编辑版本时若有未保存的工作集改动，是提示丢弃还是生成临时草稿（当前倾向：拦截并提示先保存）。
11. **播种快照的可信度**：历史版本的 `seeded` 快照取自当前工作集，可能已被后续编辑污染；是否在界面标注"历史字段仅供参考"。

---

## 15. 代码地图

| 关注点 | 文件 |
|---|---|
| 画布保存与字段提取 | `src/Controller/Api/Admin/Platform/ViewEditorApiController.php` |
| 字段声明 | `src/Entity/Platform/ViewField.php` |
| 类型映射（新增） | `src/Service/Form/FieldTypeMap.php` |
| 字段快照服务（新增） | `src/Service/Form/ViewFieldSnapshotService.php` |
| 字段快照表（新增） | `src/Entity/Platform/ViewFieldVersion.php`、`migrations/Version20261125090000.php` |
| 字段快照（新增） | `src/Entity/Platform/ViewFieldVersion.php`（`platform_view_field_version`） |
| 视图版本 / 冻结 | `src/Service/Platform/View/ViewVersionService.php`、`ViewPathResolver.php` |
| 选项版本绑定 | `src/Service/Organization/Option/ViewOptionBindingService.php`（`pinLatest()`） |
| 模型与字段元数据 | `src/Entity/Platform/Entity.php`、`EntityProperty.php` |
| 模型版本（新增） | `src/Entity/Platform/ModelVersion.php`、`migrations/Version20261125130000.php` |
| 模型生成器（新增） | `src/Service/Entity/ModelFileGenerator.php` |
| schema 规划与发布（新增） | `src/Service/Entity/ModelSchemaBuilder.php`、`ModelSchemaDiff.php`、`ModelChangePolicy.php`、`FormModelPublisher.php` |
| 发布命令（新增） | `src/Command/EfPublishFormModelCommand.php`（`ef:form:publish-model`） |
| 模型生成 | `src/Service/App/Build/Steps/ModelStep.php` |
| 表单视图生成 | `src/Service/App/Build/Steps/FormStep.php` |
| 迁移 | `src/Service/Entity/MigrationService.php` |
| 模型管理 UI | `src/Controller/Admin/Platform/EntityController.php`、`src/Service/Entity/EntityFormService.php` |
| 运行期布局 | `src/Service/Form/FormLayoutService.php` |
| 页面与提交入口 | `src/Controller/Admin/Platform/ViewPageController.php`（`/views/{id}`、`/views/{id}/records`、`/views/{id}/records/{rid}`） |
| 应用运行时入口（新增） | `src/Controller/Admin/App/AppRuntimeController.php`（`/app/{id}`）、`templates/admin/app/runtime.html.twig` |
| 行级数据范围（新增） | `src/Service/App/RecordScope.php`、`RecordScopeResolver.php` |
| 记录页模板（新增） | `templates/admin/platform/view/view_records.html.twig`、`view_record.html.twig` |
| 提交落库（新增） | `src/Service/Form/FormSubmissionService.php`、`FormWorkflowLauncher.php` |
| 字段改名（新增） | `src/Service/Form/FieldRenameService.php` |
| 明细数据迁移（新增） | `src/Service/Form/CollectionDataMigrator.php`、`src/Command/EfMigrateCollectionCommand.php` |
| 记录版本回显（新增） | `src/Service/Form/RecordSchemaResolver.php` |
| 槽位填充（新增） | `src/Service/Form/FormDesignHydrator.php` |
| 运行时表单 | `src/Service/Form/FormFieldRenderer.php`、`templates/admin/platform/form/_form_fields.html.twig` |
| 独立字段存储 | `src/Service/Form/StandaloneFieldStore.php` |
| 应用资源 / 发布 | `src/Service/App/AppService.php`、`src/Entity/Platform/AppResource.php`、`AppRelease.php` |
| BuildPlan 校验 | `src/Service/App/Build/BuildPlanValidator.php` |
| 设计器前端 | `public/sunui/admin/platform/components/form_field_component_properties.js`、`view_editor_*.js` |
| 设计器参考 | `documents/conceptions/appBuilder/表单设计器参考.md` |

---

## 16. 国际化与测试约定

- 新增文案：`translations/messages.zh_CN.yaml` / `messages.en.yaml` 成对；校验信息进 `validators.*.yaml`（validator 使用 `validators` 域）。
- 新增源码注释：中英双语。
- 前端改动：升模板 `?v=` 并同步 `表单设计器参考.md` §12 版本号表。
- 测试：
  - `FieldTypeMap` 单测（控件 → 列/Form 全覆盖，含不建列）；
  - hydrate 快照测试（设计 fixture → 期望 HTML，断言 `name`/`required`/`pattern`）；
  - diff 规则单测（新增/改名/改类型/删除/唯一）；
  - 发布端到端测试（测试库建表 + 迁移 + 回滚）；
  - 提交端到端测试（CSRF、校验失败、成功入库）。

---

## 17. 变更记录

| 日期 | 内容 |
|---|---|
| 2026-11-24 | 初稿：分层、三向类型映射、每表单模型、schema diff、hydrate、分期 |
| 2026-11-24 | 决策落地：① 生成的模型类与版本历史提交进仓库（CI 校验生成物与快照一致）；② 模型路径/命名对齐视图版本目录：当前版本进 `src/Entity/Generated`，历史版本进 `src/ModelHistory/{App}/{Version}`（同名目录 + `schema.json`，不参与 Doctrine 映射）；③ 明细表改为子表（新增 §11），映射表同步更新；④ 新增 §5.5 模型版本与 `platform_model_version` |
| 2026-11-24 | 新增 §10 版本冻结与实例钉定：已发布产物只读、实例钉住 view/schema/workflow/renderer 版本、回滚只切指针；`ViewFieldVersion` 与 `WorkflowVersion` 快照；明确前端运行时按「向后兼容 + rendererVersion 开关」处理，而非位级冻结 |
| 2026-11-25 | 补 §10.8 字段快照 `ViewFieldVersion`：表结构、snapshot 结构、checkout / save / freeze 生命周期、运行期读取与回退、迁移播种、与 `ViewField` 工作集的关系与验收；P1 范围扩为「提取 + 字段快照」 |
| 2026-11-25 | P1 实施：新增 `FieldTypeMap`、`ViewFieldSnapshotService`、`ViewFieldVersion` 实体与迁移；保存提取覆盖单元格控件并做重名回写；保存写快照、新建版本复制、应用发布冻结；运行期按版本读快照；`Str::convertFormType` 与 `BuildPlanValidator` 委托映射 |
| 2026-11-25 | 补 checkout 编辑隔离：`ViewFieldSnapshotService::checkout()` + `sectionConfig.fieldWorkingVersion` 标记；编辑器打开 / 版本激活 / 新建版本三处触发，切换前播种旧版本工作集 |
| 2026-11-25 | P2 实施：新增 `FormDesignHydrator`，`renderPage` 自定义布局分支 hydrate 槽位并包裹 form_start/end（CSRF），预览同路径；修复 `MonthType` 不存在导致的 500（`month` 控件改用 `TextType` + 前端月选择器） |
| 2026-11-25 | P3.1 实施：`platform_model_version` + `ModelVersion`；`ModelSchemaBuilder` / `ModelSchemaDiff`（仅新增列）；`FormModelPublisher` + `ef:form:publish-model`（dry-run/`--apply`）；`ModelFileGenerator` 从 `ModelStep` 抽出共用；补迁移 `Version20261125132318` 对齐 UUID/外键/索引 |
| 2026-11-25 | P3.2 实施：`collection` 编译为子模型与子表（`OneToMany`/`ManyToOne`，生成器支持关系）；发布后绑定 `view.formEntity`，运行期按属性名映射；`collection` 映射子实体集合（`CollectionEntryType` + `data_class`） |
| 2026-11-26 | P4 实施：`POST /views/{id}` 提交（构建一次表单 → `handleRequest` → 落库 → PRG；无效 422 回显错误）；仅生成模型可提交；`FormSubmissionService` + `FormWorkflowLauncher`（保存后启动应用工作流，失败仅记日志） |
| 2026-11-26 | 记录闭环：模型保留列 `schema_version`（新建写入、编辑不改）；`/views/{id}/records` 列表（分页）、`/views/{id}/records/{rid}` 详情、`?record=<rid>` 编辑复用同一表单 |
| 2026-11-26 | 自动发布与受控演进：应用发布时自动为未绑定表单发布模型（失败不阻断）；`ModelChangePolicy` 放行长度增大 / `string→text` / decimal 放大；删除字段改为「下线保留列」；`--rename=old:new` 以「新列 + 回填 + 旧列下线」实现改名 |
| 2026-11-26 | 改名引用重写：`FieldRenameService` 同步工作集、版本快照与设计稿里的字段名/条件/公式/数据关联/图形绑定；标识符边界替换避免误伤相似字段名；`ViewFieldSnapshotService::replaceSnapshot()` 支持 schema 迁移更新冻结快照 |
| 2026-11-26 | 子表字段演进：子计划同样输出 `adds / evolves / retires`；子字段新增、安全类型变更、删除下线保留列均已支持，父/子共用 `ModelChangePolicy`；子字段改名仍未支持 |
| 2026-11-26 | 明细数据迁移：`ef:form:migrate-collection <viewId> <field>` 从父表同名 json 列与 `platform_form_data` 迁入子表；默认 dry-run，逐父记录幂等，`--force` 追加，`--apply` 删除已迁移的独立值 |
| 2026-11-26 | 自动迁移：新建子表时（发布流程内）自动执行历史 JSON 迁移，`--no-migrate-json` 可跳过；应用发布自动建模同样带上迁移；命令仅用于重跑/强制追加 |
| 2026-11-26 | 历史回显：`RecordSchemaResolver` 按记录 `schema_version` 取模型快照渲染详情（后加字段不显示、旧标签保留）；编辑历史记录显示版本提示；列表仍用当前业务列 |
| 2026-11-26 | 运行时入口与权限：应用中心「使用」→ `/app/{id}`（已发布进记录列表，未发布显示提示）；`/views/*` 与记录页按 `AppMember` 校验 view/create/edit（管理员放行，无权限 403）；行级数据范围暂未应用 |
| 2026-11-26 | 行级数据范围：生成模型追加 `owner_employee_id` / `owner_department_id`，新建记录写入当前员工/部门；列表按 `dataScope`（self / department / department_and_below / all）过滤，详情与编辑做单条校验；旧模型需重新发布补列 |
| 2026-11-26 | 电话校验增强：新增「国际号码（E.164）」预设；属性面板「AI 生成规则」→ `POST /api/admin/platform/form/phone-rule`，`PhoneRuleSanitizer` 清洗/编译验证正则后保存为 `phoneRegex`（附 `phoneAiPrompt`）；只在设计期调用，运行期只用保存的正则 |
| 2026-11-26 | 电话面板增强：测试号码实时试算（✓/✕）；AI 生成结果进入候选规则列表（应用/删除、最多 5 条），保存时 `PhoneCandidateSanitizer` 过滤非法与重复规则并存 `config.phoneCandidates` |
| 2026-11-26 | 标签默认值改为用标签控件本身编辑（chips、回车/逗号添加、删除按钮），值以 JSON 存 `data-default-value`，与运行期回填共用 `efTagsSetValue` |
| 2026-11-26 | 计算公式 UI 重构：属性面板只留一行摘要 +「配置公式」，弹窗改为计算器式（公式栏可直接输入、字段 chips 仅数字/计算类并可搜索、数字与运算符按键、函数模板键、退格整段删除字段、撤销、Enter/Esc/焦点圈定、窄屏堆叠）；校验复用 `efFormulaCheck`，保存仍经隐藏 `#form-formula` → `data-formula-expr` |
