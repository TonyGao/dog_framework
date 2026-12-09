---
name: ef-ui-kit
description: Build or restyle UI in this Symfony enterprise app with its own ef-* design system instead of inventing styles. Use before writing any page, panel, dialog, drawer, form control, table, toolbar, tooltip, alert, empty/error/loading state, or admin-platform CSS — and whenever a new UI must look and behave like the rest of the product.
---

# EF UI Kit

This project ships its own component library (`ef-*`) under `public/sunui/components` and Twig macros under `templates/ui`. The brand is the system: consistency, dense enterprise ergonomics and predictable states matter more than novelty. Framework-first is a hard rule, not a preference.

## Non-negotiables

1. **Use an existing primitive before writing markup or CSS.** Check `templates/ui/template/ui.html.twig` macros, `templates/ui/elements.html.twig`, and `public/sunui/components/*` first.
2. **Never build a parallel component** (own modal overlay, own dropdown, own switch) because the framework one "almost" fits. Extend the framework one in its own CSS/JS file.
3. **Tokens over raw values.** Reuse the palette, type scale, control heights, radii and spacing below; do not introduce a new blue, shadow or radius per screen.
4. **States are part of the component**: default, hover, focus-visible, active, disabled, readonly, loading, error, empty. If a state is missing, add it to the shared component, not the page.
5. **i18n is part of the UI.** No hardcoded CJK in JS or Twig; add keys to both `translations/messages.zh_CN.yaml` and `messages.en.yaml`.
6. **Bump the asset `?v=`** in the including template for every JS/CSS change (FrankenPHP worker mode pins asset hashes).
7. **Prove it visually.** Open the real screen, exercise the states, screenshot before/after; code review alone is not acceptance.

## Source of truth

| Need | Read |
|---|---|
| Buttons, inputs, textarea, select, switch, radio, modal, drawer, divider, link, label | `templates/ui/template/ui.html.twig`, `templates/ui/elements.html.twig` |
| Canonical button usage | `templates/ui/example/button.html.twig` |
| Component CSS/JS | `public/sunui/components/<name>.css` + `.js` |
| Admin/editor chrome | `public/sunui/admin/platform/*.css` |
| Real form controls | `templates/form/ef_ui_form_theme.html.twig`, `src/Service/Form/FormFieldRenderer.php` |
| i18n rules | `documents/i18n-guide.md`, `AGENTS.md` |
| Form designer specifics | `documents/conceptions/appBuilder/表单设计器参考.md` |

Deep class/file map (component → CSS/JS → classes): `references/component-map.md` next to this skill.

## Choosing the primitive

| Need | Use | Not |
|---|---|---|
| Action | `btn primary/secondary/outline` (+`small`, `icon`) or `ui.button(...)` | styled `<a>`/`<div>` |
| Dialog | `ef-modal-container` structure + `openModal(id)` / `closeModal(id)` or `ui.modal(...)` | custom fixed overlay |
| Side panel | `ef-drawer-container` + `$().showDrawer(id)` / `hideDrawer(id)` or `ui.drawer(...)` | sliding div |
| Text field | `ef-input-wrapper` + `ef-input ef-input-size-medium` (panel: `ef-input-h32`) | bare `<input>` with borders |
| Dropdown | `ef-select-view` markup + `select.js` or `ui.select(...)` | native `<select>` with ad-hoc CSS |
| Boolean | `ef-switch` + `switch.js` or `ui.switch(...)` | checkbox styled as toggle |
| Choice list | `ef-radio-group` / `ef-checkbox-group` markup + their JS | custom pills |
| Tooltip | `data-tip="..."` (auto-initialized by `SunTip`) | `title` for important content |
| Inline message | `ef-alert ef-alert-{info,success,warning,error}` with icon + body | red text paragraph |
| Data table | `ui.table(...)` / `ef-table` markup + `datagrid.js` | hand-rolled `<table>` styles |
| Tags | `ef-tag` / `.ef-tags-input` + `tags.js` | free-form spans |
| Loading | `fa-solid fa-circle-notch icon-loading` inside a disabled button, or skeleton | layout-jumping spinner overlay |

## Foundations

### Color

- Brand / primary: `#165DFF` (hover `#4080FF`, light `#E8F3FF`, subtle `#F5F8FF`).
- Text: primary `#1d2129`, secondary `#4e5969`, tertiary `#86909c`, disabled `#c9cdd4`, on-primary `#fff`.
- Semantic: success `#00B42A`, warning `#FF7D00`, danger `#F53F3F`, info = brand light.
- Surface: page `#f2f3f5`, card/panel `#fff`, subtle fill `#f7f8fa`, hover `#f2f3f5`.
- Border: `#e5e6eb` (containers), `#d5d8dc` (designer dashed), `#a7a7a7` (inputs), transparent when the component owns the border.
- Focus ring: `0 0 0 2px rgba(22,93,255,.12)` + border `#165DFF`.

Do not add gradients, glassmorphism or a second accent color to enterprise screens. One accent, semantic colors only for their meaning.

### Type

- Base 14px / 1.5715; meta and hints 12px; group/section titles 14–16px weight 600; page titles 18–20px weight 600.
- One family (system / PingFang / Microsoft YaHei stack already used by components). Monospace only for codes, hex, formulas (`ui-monospace`).
- Sentence case. No all-caps labels, no decorative eyebrows, no emoji in UI copy.

### Density, spacing, shape

- Spacing scale: 4 / 6 / 8 / 12 / 16 / 20 / 24. Panel rows: 8–12px vertical rhythm; toolbars: 8px gaps.
- Control heights: 28 (`small` buttons), 32 (panels, `ef-input-h32`), 36 (forms, `ef-input-h36`), 40+ only for touch-first pages.
- Radii: 2 (buttons small), 4 (inputs default, tags), 6 (rounded inputs, dropdown panels), 8 (cards, modals in this app), 12 (large dialogs).
- Shadows: dropdown `0 6px 16px rgb(0 0 0 / 8%)`, modal/dialog `0 24px 60px rgba(15,23,42,.22)`, drawer edge shadow. Never colored glows.
- Lines: 1px solid `#e5e6eb`; dividers use spacing first, borders second.

### Motion

- 100–200ms ease for hover/focus/open; no looping decorative animation. A spinner may loop; nothing else should.
- Respect reduced motion; never animate layout properties in lists.

## Component recipes

### Buttons

```html
<button type="button" class="btn primary small">保存</button>
<button type="button" class="btn secondary small">取消</button>
<button type="button" class="btn outline primary medium" disabled>下一步</button>
<button type="button" class="btn secondary small"><i class="fa-solid fa-rotate"></i> 刷新</button>
```

- One primary action per region; secondary for cancel; danger (`red`) only for destructive confirmation.
- Loading: keep width, replace icon with `fa-solid fa-circle-notch icon-loading`, disable.
- Icon-only buttons need `aria-label` and a tooltip.

### Text controls

```html
<span class="ef-input-wrapper ef-input-rounded ef-input-h36">
  <input class="ef-input ef-input-size-medium" type="text" placeholder="…">
</span>
```

- Panel forms use `ef-input-h32` and `ef-input-size-small`; page forms use 36.
- Clearable inputs rely on the framework `clearable` behavior, not a custom ✕.
- Error: add `.ef-field-error` message under the wrapper; border/background changes come from the shared validation component.

### Select / dropdown

```html
<span class="ef-select-view-single ef-select ef-select-view ef-select-view-size-medium ef-select-view-search"
      id="…" contentid="…" data-searchable="true">
  <input class="ef-select-view-input" placeholder="请选择">
  <span class="ef-select-view-value ef-select-view-value-hidden"></span>
  <span class="ef-select-view-suffix"><span class="ef-select-view-icon">…caret…</span></span>
</span>
<div class="ef-trigger-popup ef-trigger-position-bl" id="…" parentid="…">…</div>
```

- Prefer `ui.select(options, placeholder, width, classes, name, id, value)`.
- Do not reposition the popup with page-specific CSS; it anchors to the nearest positioned ancestor (table cells are positioned by design).
- Multi-select uses chips (`.ef-select-chip`), not comma text.

### Switch / radio / checkbox

```html
<button type="button" role="switch" aria-checked="false" class="ef-switch ef-switch-type-circle">
  <span class="ef-switch-handle"><span class="ef-switch-handle-icon"></span></span>
</button>
```

- Use the framework markup/JS; toggle state via `aria-checked`, never by swapping icons.
- Radio/checkbox groups: whole label clickable, 8px icon-to-text gap, wrap with 12px row gap.

### Modal (mandatory pattern)

```html
<div class="ef-modal-container" id="my-modal" style="z-index: 3000;">
  <div class="ef-modal-mask" onclick="closeModal('my-modal')"></div>
  <div class="ef-modal-wrapper ef-modal-wrapper-align-center">
    <div class="ef-modal" style="width: 520px;">
      <div class="ef-modal-header">
        <div class="ef-modal-title ef-modal-title-align-left">标题</div>
        <div tabindex="-1" role="button" aria-label="关闭" class="ef-modal-close-btn" onclick="closeModal('my-modal')">…× svg…</div>
      </div>
      <div class="ef-modal-body">…</div>
      <div class="ef-modal-footer">
        <button type="button" class="btn secondary small" onclick="closeModal('my-modal')">取消</button>
        <button type="button" class="btn primary small">确定</button>
      </div>
    </div>
  </div>
</div>
```

Open/close with `openModal(id)` / `closeModal(id)` (they also wire header dragging). In JS-built dialogs, generate exactly this structure. Esc should close; Enter may submit when the dialog is a form. Footer buttons are `small`; body padding stays `24px 20px` unless a table needs full-bleed.

### Drawer

Use `ui.drawer(...)` or the same markup; open with `$().showDrawer('id')`, close with `$().hideDrawer('id')`. Header title + close, body scrolls, footer pinned. Drawers are for contextual edit flows, modals for short decisions.

### Tooltip, alert, tag, empty

- Tooltip: `data-tip="说明"` on the trigger; keep it under ~80 chars, no essential-only info.
- Alert: `role="alert"` + `ef-alert ef-alert-info|success|warning|error` with `.ef-alert-icon` (SVG) and `.ef-alert-body .ef-alert-content`.
- Empty state: centered, 40–56px vertical padding, one sentence + one action; use `.ef-choice-empty`-style dashed container only inside dense editors.
- Loading: skeleton for content areas; spinner only inside the action that is running.

### Tables

- `ui.table(...)` for static tables; `ef-table` + `datagrid.js` for sortable/paginated data.
- Header 12–13px weight 600, tertiary text; rows 40–48px; numeric columns right-aligned tabular; actions in a fixed trailing column.
- Do not turn every cell into a card. Borders or zebra, never both.

## Layout

- Page: max-width ~1200px, 24px outer padding, one H1/heading, actions top-right.
- Panel: label column + control column (`property-item p-row`), 12px between rows, 8px inside groups; hints 12px tertiary.
- Forms: 1 column on narrow, 2 columns ≥960px; labels above fields on mobile, left-aligned at fixed width on desktop.
- Toolbars: left = filters/navigation, right = primary action; 8px gaps; no floating action buttons unless the screen already uses them.
- Responsive: no horizontal scroll for forms; tables may scroll inside `.ef-table-content-scroll-x`; dialogs `max-width: calc(100vw - 32px)`.

## Interaction and state rules

- Hover changes surface/border only, never size or position.
- Focus-visible must be visible without hover (ring above).
- Disabled: keep shape, reduce contrast, `cursor: not-allowed`, no hover effect.
- Read-only: do **not** style as a grey input. Mark the control read-only and let `readonly_text.js` render the value as plain text (formula, relation summary, duration, read-only fields).
- Errors sit next to the field, name the fix, and never use color alone.
- Destructive actions: confirm in a modal with the object named; primary button uses danger tone, not the default blue.
- Keyboard: Esc closes modal/drawer/dropdown; Enter submits a dialog form; focus returns to the trigger.

## Accessibility

- Semantic first: `<button>` for actions, `<a>` for navigation, `<label for>` for inputs.
- Every icon-only control has `aria-label`; every switch `role="switch" aria-checked`; alerts `role="alert"`.
- Contrast ≥ 4.5:1 for text, 3:1 for large text/UI borders; never tertiary text on white for essential copy.
- Hit areas ≥ 28×28 in dense admin, 44×44 on touch-first screens.
- Dialog: `role="dialog" aria-modal="true"`, labelled by the title; focus moves in, is trapped, and returns on close.
- Motion respects `prefers-reduced-motion`.

## Copy and i18n

- Buttons say what happens: 保存 / 删除 / 发布, not 确定 when a specific verb exists.
- Keep one name per concept through the flow (button 发布 → toast 已发布).
- Errors: what happened + how to fix; no apologies, no vague "操作失败".
- Keys live in both `translations/messages.zh_CN.yaml` and `messages.en.yaml`; Twig uses `|trans`, JS uses `t('key')`, API errors pass a translation key as `code`; email templates use `sys_email_template.locale`.
- New source comments are bilingual `/** 中文 / English */`.

## Anti-patterns (never)

- A bespoke modal/drawer/select/switch because"写得快".
- `alert()` / `confirm()` for product UI.
- Raw hex colors outside this palette, gradients as decoration, glassmorphism, neon glows.
- Inline `style="..."` for anything a class already does (spacing, width, border, color). Inline styles are only for persisted design values (view designer output).
- Mixed radii (2/6/8 on the same screen without hierarchy reason) or three shadow recipes.
- Uppercase labels, emoji, exclamation marks, "请点击这里".
- Placeholder text used as the only label.
- Duplicating the same table/empty/error markup per page instead of the shared component.

## Quality gates (run before saying done)

1. Component reuse: grep the new markup for `ef-modal-container`, `ef-input-wrapper`, `ef-select-view`, `btn `; if a primitive exists, no parallel class names.
2. States reviewed at 320/768/1280 widths; hover, focus, disabled, error, empty, loading.
3. Keyboard pass: Tab order, Esc, Enter, focus return.
4. i18n: `php bin/console ef:i18n-scan` → 0 missing keys, no hardcoded CJK. Both YAML files updated.
5. Templates: `php bin/console lint:twig templates`.
6. JS syntax check for changed files; PHP `php -l` for changed PHP.
7. Tests: `php -d memory_limit=512M vendor/bin/phpunit tests/App`.
8. Version bumps for every changed asset in its including template; tell the user to hard-refresh (Cmd+Shift+R).
9. Visual proof: screenshot the real screen (before/after) and check spacing, alignment, overflow, contrast.

## When the system truly lacks a primitive

Extend the closest family: same `ef-` prefix, same CSS file, same state vocabulary, tokens above, documented in the relevant reference doc, plus a `?v=` bump. A new component is a system change, not a page-local fix — get it reviewed as such.
