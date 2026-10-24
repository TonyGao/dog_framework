/**
 * 通用范围选择器 / Generic scope selector.
 *
 * 支持按类型（集团/公司/部门/人员）多类型、多选。可直接用于表单/筛选等场景。
 * Multi-type, multi-select scope picker (corporation/company/department/employee).
 *
 * 当仅配置单一类型时，隐藏类型标签页，并以放大镜图标内置到输入框右侧。
 * When a single type is configured, the type tabs are hidden and a magnifier
 * icon is embedded at the right of the input.
 *
 * 用法 / Usage:
 *   var sel = new EfScopeSelector('#el', { types: ['company'], value: [{type,id,name}], onChange: fn });
 *   sel.getValue(); // [{type,id,name}]
 */
(function (global, $) {
  var TYPE_META = {
    corporation: { key: 'scope.type.corporation', url: '/api/admin/org/scope/corporations' },
    company: { key: 'scope.type.company', url: '/api/admin/org/scope/companies' },
    department: { key: 'scope.type.department', url: '/api/admin/org/scope/departments' },
    employee: { key: 'scope.type.employee', url: '/api/admin/org/scope/users' },
    position: { key: 'scope.type.position', url: '/api/admin/org/scope/positions' },
    positionLevel: { key: 'scope.type.positionLevel', url: '/api/admin/org/scope/position-levels' }
  };

  function t(key) {
    return (global.t ? global.t(key) : key);
  }

  function ScopeSelector(el, options) {
    this.$el = $(el);
    this.options = $.extend({
      types: ['corporation', 'company', 'department', 'employee'],
      value: [],
      // 是否多选：单选时选择新项会替换已选项 / multiple: when false, picking a new item replaces the current one
      multiple: true,
      placeholder: t('scope.searchPlaceholder'),
      // 可选范围限制（如 myCompany / company:<id> / department:<id>）/ optional scope restriction
      scope: '',
      onChange: null
    }, options || {});
    this.value = (this.options.value || []).map(function (v) {
      return { type: v.type || 'employee', id: String(v.id), name: v.name || v.label || String(v.id) };
    });
    this.activeType = this.options.types[0];
    this.lastList = [];
    this.lastKey = '';
    this.build();
    // 记录实例，便于外部（如数据关联运行时）通过 .data('efScopeInstance') 调用 setValue
    // Keep the instance on the element so external code can call setValue().
    this.$el.data('efScopeInstance', this);
  }

  ScopeSelector.prototype.build = function () {
    var self = this;
    var multi = this.options.types.length > 1;

    this.$tabs = $('<div class="scope-tabs"></div>');
    if (multi) {
      this.options.types.forEach(function (type) {
        $('<button type="button" class="scope-tab"></button>').attr('data-type', type)
          .text(t(TYPE_META[type].key))
          .on('click', function () { self.activeType = type; self.paintTabs(); self.search(''); })
          .appendTo(self.$tabs);
      });
    }

    this.$search = $('<input type="text" class="scope-search" autocomplete="off">').attr('placeholder', this.options.placeholder);
    this.$tags = $('<span class="scope-tags"></span>');
    this.$results = $('<div class="scope-results" style="display:none;"></div>');

    var $input = $('<div class="scope-input"></div>');
    if (multi) { $input.addClass('is-multi'); }
    $input.append(this.$tags);
    $input.append(this.$search);
    this.$clear = $('<button type="button" class="scope-clear-btn" aria-label="clear"><i class="fa-solid fa-circle-xmark"></i></button>')
      .on('click', function (e) { e.preventDefault(); self.clearAll(); });
    $input.append(this.$clear);
    $input.append(
      $('<button type="button" class="scope-search-btn" aria-label="search"><i class="fa-solid fa-magnifying-glass"></i></button>')
        .on('click', function () { self.$search.trigger('focus'); self.search($.trim(self.$search.val())); })
    );
    $input.append(this.$results);

    this.$box = $('<div class="scope-selector"></div>');
    if (multi) { this.$box.append(this.$tabs); }
    this.$box.append($input);
    this.$el.empty().append(this.$box);

    $input.on('click', function (e) {
      if (e.target === this) { self.$search.trigger('focus'); }
    });

    this.$search.on('input', function () { self.search($.trim(self.$search.val())); });
    this.$search.on('focus', function () { self.search($.trim(self.$search.val())); });
    // 每个实例独立的命名空间，避免相互清除文档点击处理器（否则只有最后一个实例能关闭下拉）。
    // Per-instance namespace so instances don't remove each other's document handler.
    if (!ScopeSelector._seq) { ScopeSelector._seq = 0; }
    this._ns = 'click.scope' + (++ScopeSelector._seq);
    $(document).off(this._ns).on(this._ns, function () { self.$results.hide(); });
    this.$box.on('click', function (e) {
      e.stopPropagation();
      // 点击组件空白处关闭下拉 / clicking blank inside the component closes the dropdown
      if ($(e.target).closest('.scope-search, .scope-tags, .scope-results, .scope-search-btn, .scope-clear-btn').length === 0) {
        self.$results.hide();
      }
    });

    this.paintTabs();
    this.paintTags();
  };

  ScopeSelector.prototype.paintTabs = function () {
    var active = this.activeType;
    if (this.options.types.length < 2) { return; }
    this.$tabs.find('.scope-tab').each(function () {
      $(this).toggleClass('is-active', $(this).attr('data-type') === active);
    });
  };

  ScopeSelector.prototype.paintTags = function () {
    var self = this;
    this.$tags.empty();
    this.value.forEach(function (item, idx) {
      $('<span class="scope-tag"></span>')
        .append($('<em></em>').text(t(TYPE_META[item.type].key)))
        .append($('<a href="link" class="ef-link"></a>').text(item.name))
        .append($('<i class="fa-solid fa-xmark"></i>').on('click', function () {
          self.value.splice(idx, 1);
          self.paintTags();
          self.emit();
        }))
        .appendTo(self.$tags);
    });
    this.$clear.toggle(this.value.length > 0);
  };

  ScopeSelector.prototype.emit = function () {
    if (typeof this.options.onChange === 'function') { this.options.onChange(this.getValue()); }
  };

  ScopeSelector.prototype.clearAll = function () {
    if (!this.value.length) { return; }
    this.value = [];
    this.paintTags();
    this.emit();
    this.render();
  };

  ScopeSelector.prototype.search = function (key) {
    var self = this;
    var meta = TYPE_META[this.activeType];
    // 容错：类型不可识别时不抛错（例如调用方误传了逗号串）/ never throw on an unknown type
    if (!meta) {
      this.lastList = [];
      this.lastKey = key || '';
      return;
    }
    this.lastKey = key || '';
    var params = key ? { key: key } : {};
    // 可选范围限制（设计器「可选范围」）/ optional scope restriction
    var scope = this.options.scope || this.$el.attr('data-scope') || '';
    if (scope) { params.scope = scope; }
    $.get(meta.url, params).done(function (res) {
      self.lastList = (res && res.data) || [];
      self.render();
    });
  };

  ScopeSelector.prototype.isChosen = function (id) {
    var type = this.activeType;
    return this.value.some(function (v) { return v.type === type && v.id === String(id); });
  };

  ScopeSelector.prototype.render = function () {
    var self = this;
    var list = this.lastList || [];
    var key = this.lastKey || '';
    this.$results.empty();
    if (!list.length) {
      this.$results.append($('<div class="scope-empty"></div>').text(t('scope.empty')));
      this.$results.show();
      return;
    }
    var isTree = list.some(function (it) { return it.parentId !== undefined; });
    if (isTree) {
      this.renderTree(list, key);
    } else {
      list.forEach(function (item) {
        var id = String(item.id);
        var name = item.label || item.name || id;
        $('<div class="scope-option"></div>').toggleClass('is-chosen', self.isChosen(id))
          .append($('<span></span>').text(name))
          .append(self.isChosen(id) ? $('<i class="fa-solid fa-check"></i>') : null)
          .on('click', function (e) { e.stopPropagation(); self.toggle(self.activeType, id, name); })
          .appendTo(self.$results);
      });
    }
    this.$results.show();
  };

  // 关键字高亮 / Highlight the matched keyword inside a label.
  ScopeSelector.prototype.highlight = function (text, key) {
    var name = text == null ? '' : String(text);
    var $span = $('<span></span>');
    if (!key) { return $span.text(name); }
    var lower = name.toLowerCase();
    var kl = key.toLowerCase();
    var i = 0;
    while (true) {
      var idx = lower.indexOf(kl, i);
      if (idx < 0) { $span.append(document.createTextNode(name.slice(i))); break; }
      if (idx > i) { $span.append(document.createTextNode(name.slice(i, idx))); }
      $span.append($('<mark class="scope-hi"></mark>').text(name.slice(idx, idx + key.length)));
      i = idx + key.length;
    }
    return $span;
  };

  ScopeSelector.prototype.renderTree = function (list, key) {
    var self = this;
    var map = {};
    var roots = [];
    list.forEach(function (it) { map[String(it.id)] = { item: it, children: [] }; });
    list.forEach(function (it) {
      var pid = it.parentId == null ? '' : String(it.parentId);
      if (pid && map[pid] && pid !== String(it.id)) { map[pid].children.push(map[String(it.id)]); }
      else { roots.push(map[String(it.id)]); }
    });

    function build(node, depth) {
      var it = node.item;
      var id = String(it.id);
      var hasKids = node.children.length > 0;
      var selectable = it.selectable !== false;
      var chosen = selectable && self.isChosen(id);
      var $row = $('<div class="scope-tree-row"></div>')
        .css('padding-left', (10 + depth * 18) + 'px')
        .toggleClass('is-chosen', chosen)
        .toggleClass('is-context', !selectable);
      var $caret = $('<span class="scope-tree-caret"></span>');
      if (hasKids) {
        $caret.append($('<i class="fa-solid fa-caret-down"></i>'))
          .on('click', function (e) { e.stopPropagation(); $li.toggleClass('is-collapsed'); });
      }
      var $li = $('<div class="scope-tree-node"></div>')
        .append($row.append($caret)
          .append($('<span class="scope-tree-label"></span>').append(self.highlight(it.label, key)))
          .append(chosen ? $('<i class="fa-solid fa-check"></i>') : null));
      if (selectable) {
        $row.on('click', function (e) { e.stopPropagation(); self.toggle(self.activeType, id, it.path || it.label); });
      }
      if (hasKids) {
        var $kids = $('<div class="scope-tree-children"></div>');
        node.children.forEach(function (c) { $kids.append(build(c, depth + 1)); });
        $li.append($kids);
      }
      return $li;
    }

    roots.forEach(function (r) { self.$results.append(build(r, 0)); });
  };

  ScopeSelector.prototype.toggle = function (type, id, name) {
    var idx = -1;
    this.value.forEach(function (v, i) { if (v.type === type && v.id === id) { idx = i; } });
    if (this.options.multiple === false) {
      // 单选：点已选项则取消，否则替换为该项 / single: clear if same, otherwise replace
      this.value = idx >= 0 ? [] : [{ type: type, id: String(id), name: name }];
    } else if (idx >= 0) {
      this.value.splice(idx, 1);
    } else {
      this.value.push({ type: type, id: String(id), name: name });
    }
    this.paintTags();
    this.emit();
    this.render();
  };

  // 切换单选/多选 / switch between single and multiple selection
  ScopeSelector.prototype.setMultiple = function (multiple) {
    this.options.multiple = !!multiple;
    if (this.options.multiple === false && this.value.length > 1) {
      this.value = this.value.slice(0, 1);
      this.paintTags();
      this.emit();
    }
  };

  ScopeSelector.prototype.getValue = function () {
    return this.value.map(function (v) { return { type: v.type, id: v.id, name: v.name }; });
  };

  // 以编程方式设置当前值（用于表单控件“数据关联/自动带入”）
  // Programmatically set the current value (used by control data-link / auto-fill).
  ScopeSelector.prototype.setValue = function (value) {
    this.value = (value || []).map(function (v) {
      return { type: v.type || 'company', id: String(v.id), name: v.name || v.label || String(v.id) };
    });
    this.paintTags();
    this.emit();
  };

  global.EfScopeSelector = ScopeSelector;

  // 声明式初始化：为表单控件渲染的 .ef-org-selector 自动挂载选择器
  // Declarative init: auto-mount on .ef-org-selector rendered by form widgets.
  $(function () {
    $('.ef-org-selector').each(function () {
      var $el = $(this);
      if ($el.data('efScopeInit')) { return; }
      $el.data('efScopeInit', true);
      var types = String($el.attr('data-types') || 'company').split(',').filter(Boolean);
      var $hidden = $('#' + ($el.attr('data-target') || ''));
      var raw = $el.attr('data-value') || '';
      var parsed = [];
      try { parsed = raw ? JSON.parse(raw) : []; } catch (e) { parsed = []; }
      var sel = new ScopeSelector($el[0], {
        types: types,
        value: parsed,
        placeholder: $el.attr('data-placeholder') || undefined,
        onChange: function (v) {
          if ($hidden.length) { $hidden.val(JSON.stringify(v)).trigger('change'); }
        }
      });
      if ($hidden.length) { $hidden.val(JSON.stringify(sel.getValue())); }
    });
  });
})(window, jQuery);
