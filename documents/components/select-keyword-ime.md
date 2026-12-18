# Select 关键字输入与中文输入法（IME）处理说明

> 适用代码：`public/sunui/components/select.js`（v11）；并附远程搜索控件 `user.js` / `department.js` / `scope-selector.js` 的对照。
> 目的：说明输入关键字后「什么时候触发筛选/请求」以及「中文拼音输入法（IME）合成期间如何避免误触发」。

## 1. 结论速览

- `ef-select` 下拉组件是**本地过滤**，不发起网络请求；输入停止 **500ms** 后执行筛选（lodash `_.debounce`）。
- 中文拼音输入期间通过 `compositionstart` / `compositionend` 维护 `flag`，合成未结束时筛选回调直接 `return`。
- `change` 事件也会在失焦时触发，因此用 `document.activeElement !== this` 防止失焦产生的空值/旧值误清空或误筛选。
- 真正发送 HTTP 请求的是人员/部门/范围选择器：防抖 **200ms**（`user.js` / `department.js`）或 **280ms**（`scope-selector.js`），同样做 IME 合成保护。

---

## 2. `select.js`（下拉菜单）的实现

相关代码集中在 `public/sunui/components/select.js` 的 426–505 行附近。

### 2.1 事件绑定

```js
// 当在输入框输入时，将 li 元素遍历出来值并保存到原始数组中，并通过输入的内容模糊查询
let dynamic = [];

/** flag 用来标记是否为中文输入完毕 */
let flag = true;

$('body').on('compositionstart', '.ef-select-view-input', function () {
  flag = false;                      // 开始中文/日文/韩文等 IME 合成
});

$('body').on('compositionend', '.ef-select-view-input', function () {
  flag = true;                       // 合成结束
});

$('body').on(
  'input change',
  '.ef-select-view-input',
  _.debounce(function () {
    var $view = $(this).closest('.ef-select-view');
    if ($view.attr('data-searchable') === 'false' || isDisabled($view)) {
      return;
    }
    if (!flag) { return; }                             // 合成中不处理
    if (document.activeElement !== this) { return; }   // 失焦触发的 change 不处理
    // ...
  }, 500)
);
```

几个关键点：

| 代码 | 作用 |
|---|---|
| `compositionstart` | 拼音输入开始，把 `flag` 置为 `false` |
| `compositionend` | 拼音选词结束，把 `flag` 置为 `true` |
| `_.debounce(..., 500)` | 停止输入 500ms 后才执行筛选；期间再输入会重新计时 |
| `input change` | `input` 负责实时输入；`change` 覆盖部分浏览器/非键入式修改；两者共用同一个处理函数 |
| `document.activeElement !== this` | 过滤失焦产生的 `change`（例如点击下拉选项时输入框先失焦，避免把刚选中的值误清空） |

### 2.2 中文输入法时间线

以输入「杭州」为例：

```text
用户动作                     事件                       flag     行为和结果
----------------------------------------------------------------------------------------
按键 h                       compositionstart           false    开始合成
按键 a/n/g/z/h/o/u            input（多次）              false    debounce 重置计时
（若 500ms 后仍未选词）        debounce 回调执行          false    直接 return，不筛选
按空格/回车选词               compositionend             true     合成结束
浏览器派发最终 input           input                      true     debounce 重新计时
停止输入 500ms                debounce 回调执行          true     使用最终文本筛选
```

要点：

- **防抖在合成期间也照常计时，但真正执行时检查 `flag`**，因此即使拼写过程中超过了 500ms，只要用户还在合成状态就不会触发筛选；
- 选词结束后的最终 `input` 事件会重新触发一次防抖，500ms 后用完整中文词过滤；
- Chrome / Safari / 多数现代浏览器在 `compositionend` 后都会再触发一次 `input`，保证最终值进入过滤；如需更强保证，可在 `compositionend` 里主动调用一次调度函数（`scope-selector.js` 就是这种写法）；
- `flag` 是模块级变量（整个页面共用一个），因为同一时间只可能有一个输入框处于 IME 合成状态，所以够用；若要重构为多实例并行，建议改成每个组件实例自己的 `_composing`。

### 2.3 过滤逻辑

筛选部分逻辑：

```js
// 1. 首次筛选时缓存所有选项（按下拉面板 contentId 存储）
if (dynamic['selectOrigin' + contentId] === undefined) {
  dynamic['selectOrigin' + contentId] = [];
  optionList.each(function () {
    dynamic['selectOrigin' + contentId].push({
      lowerText: $(this).text().toLowerCase(),
      orginText: $(this).text(),
      id: $(this).parent().attr('id')
    });
  });
}

// 2. 在内存数组中做关键字匹配
let searchResult = Str.searchArr(dynamic['selectOrigin' + contentId], $(this).val().toLowerCase());
let hideList = _.difference(dynamic['selectOrigin' + contentId], searchResult);

// 3. 命中的选项显示，未命中的隐藏；第一个命中项添加 active
$.each(searchResult, function (idx, ele) {
  if (idx === 0) { $('#' + ele.id).addClass('ef-select-option-active'); }
  $('#' + ele.id).show();
});
$.each(hideList, function (idx, ele) {
  $('#' + ele.id).hide();
});
```

`Str.searchArr`（`public/lib/ef/base/str.js`）的匹配规则：

- 大小写不敏感（使用 `lowerText`）；
- 子字符串匹配（`indexOf(keywords) >= 0`）；
- 关键字用**空格分隔**时，任一关键字命中即认为匹配（多关键词 OR）；
- 结果去重；
- 不包含拼音索引；拼音/首字母搜索由人员、部门等专用控件在后端实现。

其它配套行为：

- **打开面板时恢复全部选项**：每次点击打开下拉时执行 `panel.find('.ef-select-option').show()`，避免上一次筛选结果残留；
- **树形下拉**：`data-tree-mode="true"` 时走 `filterTree($view, query)`，按树节点匹配并保留命中节点的祖先路径；
- **单选已选值删空**：输入框内容变为空时清空选中值并触发隐藏域 `change`；
- **失焦**：`focusout` 时清空输入并恢复（树形模式恢复整棵树）；若已选值存在，展示恢复为已选值文本。

### 2.4 实现细节与注意点

1. `_.debounce(function () { ... }, 500)` 绑定在 `body` 的委托事件上，**整个页面只创建一个 debounced 函数实例**。快速在两个不同 select 之间切换输入时，计时器共享；如果未来要做复杂改造，建议每个 select 实例单独 debounce。
2. `dynamic` 缓存不随选项内容变化而失效，静态选项场景没问题；动态改选项（例如修改选项集后重新渲染）时需要清空对应缓存。
3. 当前 500ms 是纯前端防抖，不存在请求取消、竞态等后端问题；如果改为远程搜索需要补 `AbortController` 或请求序号来丢弃迟到响应（见第 4 节）。

---

## 3. 真正发起 HTTP 请求的搜索控件

如果问题是「关键字搜索通过接口返回选项」，对应的是以下控件，而不是基础 `select.js`：

### 3.1 `user.js`（人员选择）

`public/sunui/components/user.js` 97–297 行附近：

```js
var flag = true;
$('body').on('compositionstart', '.ef-user-view-input', function () { flag = false; });
$('body').on('compositionend', '.ef-user-view-input', function () { flag = true; });

$('body').on(
  'input change',
  '.ef-user-view-input',
  _.debounce(function () {
    if (!flag) { return; }
    var v = $(this).val();
    // 相同关键字不重复请求
    if (window[userVar] != v && v != '') {
      window[userVar] = v;
      $.ajax({
        url: userInput.attr('data-search-url') || '/api/admin/org/user/searchByKey',
        method: 'POST',
        dataType: 'json',
        data: JSON.stringify({ key: v })
      });
    }
  }, 200)
);
```

- 防抖 **200ms**；
- `compositionstart` / `compositionend` 设置 `flag`，合成中不发请求；
- 用 `window[userVar]` 记录上一个关键字，避免同一关键字重复请求；
- 通过 `data-search-url` 可覆盖默认搜索接口。

### 3.2 `department.js`（部门选择）

`public/sunui/components/department.js` 234–434 行附近，实现方式与人员选择一致：

- `compositionstart` / `compositionend` + `flag`；
- `_.debounce(..., 200)`；
- 默认请求 `POST /api/admin/org/department/searchByKey`（可用 `data-search-url` 覆盖）；
- 去重键为 `值 + '|' + 显示模式`（因为 `data-full-path` 显示方式也会影响结果）。

### 3.3 `scope-selector.js`（通用范围选择器）

`public/sunui/components/scope-selector.js`：

```js
// 弹窗外搜索框
this.$search.on('compositionstart', function () { self._composing = true; });
this.$search.on('compositionend', function () {
  self._composing = false;
  self.scheduleSearch();                 // 合成结束立即安排搜索
});
this.$search.on('input', function () {
  if (self._composing) { return; }
  self.scheduleSearch();
});

// scheduleSearch 默认 280ms
ScopeSelector.prototype.scheduleSearch = function (delay) {
  var self = this;
  if (this._searchTimer) { clearTimeout(this._searchTimer); }
  this._searchTimer = setTimeout(function () {
    self._searchTimer = null;
    self.search($.trim(self.$search.val()));
  }, typeof delay === 'number' ? delay : 280);
};
```

特点：

- 使用显式 `setTimeout` 防抖，而不是 lodash；
- 组件实例自己的 `_composing` 标记；
- 在 `compositionend` 中**主动** `scheduleSearch()`，不依赖浏览器在合成结束后补发 `input`；
- 弹窗内的搜索框（481–497 行）同样复制了这套 `_pickerComposing` + 280ms 逻辑。

### 3.4 对比表

| 位置 | 是否发请求 | 防抖时长 | IME 处理 | 合成结束是否主动搜索 | 去重 |
|---|---|---|---|---|---|
| `select.js`（下拉菜单） | 否（本地选项过滤） | 500ms（lodash debounce） | `flag` + `compositionstart/end` | 否（依赖最终 `input`） | 无（本地过滤） |
| `user.js`（人员选择） | 是 | 200ms（lodash debounce） | `flag` + `compositionstart/end` | 否 | 记录上次关键字 `window[userVar]` |
| `department.js`（部门选择） | 是 | 200ms（lodash debounce） | `flag` + `compositionstart/end` | 否 | 上次关键字 + 显示模式 |
| `scope-selector.js`（范围选择器） | 是（按类型搜索） | 280ms（setTimeout） | `_composing` + `compositionstart/end` | 是 | 定时器重置 |

---

## 4. 如果要改造成“输入关键字 → 请求接口”

推荐同时具备以下四点：

1. **IME 保护**：`compositionstart` 置合成标记，`compositionend` 清标记并主动安排一次搜索（防止部分浏览器不补发 `input`）；
2. **防抖**：例如 250–300ms，用户停止输入后才请求；
3. **竞态保护**：每次请求记录递增序号或使用 `AbortController`，只采用最后一次请求的响应；
4. **去重/缓存**：相同关键字不重复请求，必要时按关键字缓存结果。

示例骨架：

```js
let composing = false;
let timer = null;
let seq = 0;
let lastKey = '';

function scheduleSearch(input, delay = 280) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const key = String(input.value || '').trim();
    if (key === '' || key === lastKey) { return; }
    lastKey = key;
    const currentSeq = ++seq;
    fetch('/api/search?key=' + encodeURIComponent(key))
      .then(res => res.json())
      .then(data => {
        if (currentSeq !== seq) { return; } // 丢弃过期响应
        renderOptions(data);
      });
  }, delay);
}

input.addEventListener('compositionstart', () => { composing = true; });
input.addEventListener('compositionend', () => {
  composing = false;
  lastKey = '';            // 或允许同一关键字重新搜
  scheduleSearch(input);
});
input.addEventListener('input', () => {
  if (composing) { return; }
  scheduleSearch(input);
});
```

---

## 5. 相关文件索引

| 文件 | 内容 |
|---|---|
| `public/sunui/components/select.js` | 下拉菜单；IME + 500ms 防抖 + 本地过滤（426–505 行附近） |
| `public/lib/ef/base/str.js` | `Str.searchArr` 模糊匹配实现（空格分词 OR 匹配、去重） |
| `public/sunui/components/user.js` | 人员选择器；IME + 200ms 防抖 + `searchByKey` 请求（185–297 行附近） |
| `public/sunui/components/department.js` | 部门选择器；IME + 200ms 防抖 + `searchByKey` 请求（234–434 行附近） |
| `public/sunui/components/scope-selector.js` | 范围选择器；`_composing` + `setTimeout(280)` + `compositionend` 主动调度（118–122、193–199、481–497 行附近） |

> 行号会随版本变化，以函数/事件名搜索定位为准。
