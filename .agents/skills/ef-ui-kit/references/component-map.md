# EF UI component map

Read the CSS/JS named here before inventing markup. Classes are the public surface; variants live inside the same file.

## Buttons and links

| Piece | Files | Classes / notes |
|---|---|---|
| Button | `public/sunui/components/button.css`, `templates/ui/buttons/button.html.twig` | `.btn` + tone `.primary .secondary .outline .green .orange .red`; size `.mini .small .medium .large`; shape `.circle .round`; state `.disabled`, `.icon`; loading icon `.icon-loading` (spin) |
| Group | `templates/ui/buttons/button_group.html.twig` | `.ef-button-group`-style grouping; 8px gaps, no separators |
| Link | `templates/ui/template/ui.html.twig` `link` macro | `.ef-link .ef-link-{primary,…}` |
| Icon | Font Awesome 6 (`fa-solid fa-*`) | Framework SVGs only inside copied component markup (`ef-icon`) |

## Inputs and choices

| Piece | Files | Classes / notes |
|---|---|---|
| Text input | `input.css`, `input.js`, `ui.input` macro | `.ef-input-wrapper` + `.ef-input .ef-input-size-medium`; `ef-input-rounded`, `ef-input-h32/h36`; suffix `.ef-input-suffix`, prefix `.ef-input-prefix`; clearable handled by JS |
| Textarea | `textarea.css`, `textarea.js`, `ui.textarea` macro | `.ef-textarea-wrapper` + `.ef-textarea`; `min-rows`/`max-rows` |
| Number | `input-number.css`, `input-number.js`, `ui.inputNumber` macro | `.ef-input-number` wrapper, `num-valuemin/max`, `step`, `precision` |
| Select | `select.css`, `select.js`, `ui.select` / `ui.filterSelect` macros | `.ef-select-view-single` + `.ef-select-view-input` + `.ef-select-view-value` + `.ef-trigger-popup`; chips `.ef-select-chip`, `.ef-select-chip-text`; disabled `.ef-select-view-disabled`; popup anchors to nearest positioned ancestor |
| Switch | `switch.css`, `switch.js`, `ui.switch` macro | `.ef-switch .ef-switch-type-circle`, state `aria-checked`, handle `.ef-switch-handle`; `.ef-switch-small` |
| Radio | `radio.css`, `radio.js`, `ui.radio` macro | `.ef-radio-group .ef-radio` + `.ef-radio-checked` + `.ef-radio-label`; whole label clickable |
| Checkbox | `checkbox.css`, `checkbox.js` | `.ef-checkbox-group .ef-checkbox` + `.ef-checkbox-checked`; group direction classes |
| Tags | `tags.css`, `tags.js` | `.ef-tags-input .ef-tags-list .ef-tag` + `.ef-tag-text`; readonly/disabled variants |
| Color | `color_field.css`, `color_field.js`, `platform/color_picker.js` | `.ef-color-field .ef-color-swatch` + `.ef-color-value` + `.ef-color-clear`; picker palette from framework `ColorPicker` |
| Date/time | `date.js`, `week.js`/picker classes | `.date-picker .datetime-picker .time-picker .daterange-picker .datetimerange-picker .week-picker .month-picker`; formatting via `data-format` |
| User / department | `user.css/js`, `department.css/js` | `.ef-user-view` / `.ef-department-view` + selection list + `.ef-trigger-popup`; clear-all button appears for multi |
| Scope (company / position / level) | `scope-selector.css/js` | `.ef-org-selector .scope-selector .scope-input .scope-tags .scope-tag` |
| Transfer / tree select | `transfer.js`, `tree-select.js` | use the component's markup, do not rebuild with plain selects |

## Feedback and structure

| Piece | Files | Classes / notes |
|---|---|---|
| Modal | `modal.css`, `modal.js`, `ui.modal` macro | `.ef-modal-container` > `.ef-modal-mask` + `.ef-modal-wrapper.ef-modal-wrapper-align-center` > `.ef-modal` > `.ef-modal-header` (`.ef-modal-title`, `.ef-modal-close-btn`) + `.ef-modal-body` + `.ef-modal-footer`; open/close via `openModal(id)` / `closeModal(id)`; footer buttons `.btn secondary/primary small` |
| Drawer | `drawer.css`, `drawer.js`, `ui.drawer` macro | `.ef-drawer-container` > mask + `.ef-drawer` > header/body/footer; `$().showDrawer(id)` / `$().hideDrawer(id)` |
| Tooltip | `tip.css`, `tip.js` | `data-tip="…"` or `data-tip-target`; auto-initialized `SunTip` (`.sun-tip`) |
| Alert | `alert.css` | `.ef-alert .ef-alert-{info,success,warning,error,normal}` + `.ef-alert-icon` + `.ef-alert-body .ef-alert-content`; `role="alert"` |
| Tabs | `tabs.css`, `tabs.js` | `.ef-tabs / .tabs-container` > `.tabs-header` > `.tabs` > `.tabs-inner .tabs-title`; panels `.tabs-panels > .panel`; used by editor and record pages |
| Table | `table.css`, `ui.table`, `datagrid.js` | `.ef-table(.ef-table-border/.ef-table-hover)` > `.ef-table-container` > `.ef-table-element` with `.ef-table-tr/.ef-table-th/.ef-table-td`; datagrid adds filter/toolbars and uses the same table shell |
| Pagination | `table.css` | `.ef-pagination` + `.ef-pagination-item` (`-active`, `-disabled`) |
| Divider | `templates/ui/template/ui.html.twig` `divider` macro | `.ef-divider(-horizontal/-vertical)` + optional inner text |
| Loading | `button.css` | `fa-solid fa-circle-notch icon-loading` inside a disabled action |
| Empty | page-specific | dashed container + one sentence + one action; dense editors may use `.ef-choice-empty` pattern |

## Form runtime (real forms)

| Piece | Files | Notes |
|---|---|---|
| Form theme | `templates/form/ef_ui_form_theme.html.twig` | `form_widget_simple`, `choice_widget_collapsed` (select view), `color_widget`, tags, upload, currency, etc. |
| Field renderer | `src/Service/Form/FormFieldRenderer.php` | emits `data-field-*`, validation attrs, picker classes; preview/runtime share it |
| Defaults, conditions, required bg | `default_value.js`, `condition.js`, `required_bg.js` | never duplicate this logic in a page |
| Read-only display | `readonly_text.js` + `.css` | read-only controls render as plain text; do not restyle disabled inputs |
| Relation summary / formula / duration | `relation_summary.js`, `formula.js`, `duration.js` | computed read-only values; do not re-implement the math client-side |

## Admin / designer chrome

| Piece | Files | Notes |
|---|---|---|
| Properties panel | `public/sunui/admin/platform/view_editor_properties.css`, `components/form_field_component_properties.js` | `.property-group`, `.property-item.p-row`, `.property-label`, `.property-control`; 32px controls; hints 12px `#94a3b8`; use `helpTip()` for explanations |
| Component selection | `view_editor_section_properties.js`, `view_editor.js` | selection happens on `mousedown`; stop propagation when re-rendering the widget preview; call `window.efApplySelectedChrome($widget)` after any preview re-render so the blue outline and the delete icon survive |
| Table canvas | `view_editor_table*.js/css` | cells are the positioning context for popups; do not remove `position: relative` from `table.ef-table td/th` |

## Tokens quick reference

```
primary        #165DFF     hover #4080FF     light #E8F3FF     subtle #F5F8FF
text-1         #1d2129     text-2 #4e5969    text-3 #86909c    disabled #c9cdd4
success        #00B42A     warning #FF7D00   danger #F53F3F
page bg        #f2f3f5     fill   #f7f8fa    surface #fff
border         #e5e6eb     input border #a7a7a7   designer dashed #d5d8dc
radius         2 / 4 / 6 / 8 / 12
heights        28 (button small) / 32 (panel) / 36 (form) / 40+ (touch)
focus ring     0 0 0 2px rgba(22,93,255,.12)
```
