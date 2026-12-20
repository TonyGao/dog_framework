# 国际化开发指南 / Internationalization Developer Guide

> [English](i18n-guide.md) | 中文

本指南说明在新增界面文案、模板或邮件时须遵循的约定，保证系统始终可翻译（zh_CN / en，可扩展）。

This guide explains the conventions to follow when contributing UI text, templates or emails so the system stays fully translatable.

---

## 1. 服务端文案（Twig） / Server-side strings (Twig)

- 使用 `{{ 'some.key'|trans }}`——模板中禁止硬编码中文。
- key 必须**同时**写入两个文件（缺一不可）：
  - `translations/messages.zh_CN.yaml`
  - `translations/messages.en.yaml`
- key 用点号命名空间：`task.execution_time`、`toolbar.save`。
- `ef:i18n-scan` 命令会报告缺失 key 与硬编码中文。

## 2. 前端文案（JS） / Frontend strings (JS)

- 调用 `t('some.key')`——每个 admin 页（含视图编辑器布局）都会把字典注入 `window.__I18N__`。
- `t(key, {param: value})` 支持值中的 `:param` 占位符。
- API 错误：后端把翻译 key 作为 `code` 返回；前端用 `window.apiMsg(xhr)` 优先翻译 `code`，回退 `message`。
- JS 中禁止硬编码中文。

## 3. PHP 消息 / PHP messages

- Flash：`$this->addFlash('success', 'flash.xxx')`——base 布局通过 `|trans` 自动翻译 key。
- API 错误：`ApiResponse::error($content, 'your.error.key', '回退消息')`。

## 4. 邮件模板（多语言） / Email templates (multi-language)

- `sys_email_template` 按 `(code, locale)` 存一行。
- 邮件编辑器有语言切换器（默认用户 locale，可经 `?locale=` 切换）。
- 用 `php bin/console ef:seed-email-templates` 播种多语言模板。
- `MailService::send($to, $code, $ctx, $locale)` 按语言解析模板，缺失回退 `zh_CN`。

## 5. 语言 / Locales

- 支持的语言在 `config/services.yaml` → `app.supported_locales` 配置；`LocaleCatalog` 同时自动发现 `translations/messages.<locale>.yaml`，新语言包无需改配置即可生效。
- 默认语言/时区：`.env` → `APP_LOCALE`、`APP_TIMEZONE`（Caddyfile 设 `date.timezone` / `intl.default_locale`）。
- 请求语言解析顺序：`?_locale=` → 会话偏好 → **系统基础配置的默认语言**（系统设置 → 系统基础配置 → 默认语言，存于 `sys_basic_config`）→ 框架默认值（`APP_LOCALE`）。`LocaleSubscriber` 只接受语言目录中的值（精确匹配或同语种前缀，如 `pt_PT` → `pt_BR`、`en_US` → `en`）。
- 新增语言：创建 `translations/messages.<locale>.yaml`，或运行 `php bin/console ef:i18n:translate <locale>` 由 AI 以 `messages.en.yaml` 为源补齐缺失键；admin 语言下拉由 `ef_supported_locales()` 动态生成。
- 国家档案自动补全：添加/自动补全支持国家时，`CountryProfileEnricher` 会调用 `LanguagePackTranslator::ensurePack()` 检查该国 locale；同语种还没有语言包时自动调用 AI 翻译并生成 `messages.<locale>.yaml`（失败不阻塞国家添加，并给出 warning flash），随后由 `LocaleCatalog` 发现。
- 内置地理数据：国家名称来自 `symfony/intl`（任意语言本地化）；一级行政区 `country_regions.json` 只有 CLDR 英文，`GeoNameTranslator` 会把省/州名称 AI 翻译到 `translations/geo/regions.<locale>.json`（命令 `php bin/console ef:i18n:translate-regions <locale>`，国家档案补全时也会触发），`CountryRegionOptions::regions()` 按请求语言读取（中文下中国省级仍使用内置官方名称）。城市数据保留当地名称与可选中文 `zh`，不按语言逐条翻译。

## 6. 源码注释与文档 / Source comments & docs

- 新增源码注释尽量双语：`/** 中文 / English */`。
- 文档提供 `X.md`（英文）与 `X.zh-CN.md`（中文）。

## 验证 / Verification

```bash
php bin/console ef:i18n-scan        # 0 缺失 key；无硬编码中文
php bin/console cache:clear
```
