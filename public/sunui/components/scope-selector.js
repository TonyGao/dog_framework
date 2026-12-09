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

  function t(key, params) {
    // 透传占位参数（:type 等）/ forward placeholder params to the global translator
    return (global.t ? global.t(key, params) : key);
  }

  // 选择弹窗的层级：必须高于宿主容器（例如「显示条件」抽屉的 1210）
  // Picker modal stacking: stay above the host container (the condition drawer sits at 1210).
  function pickerZIndex($host) {
    var z = 1001;
    $host.parents().addBack().each(function () {
      var v = parseInt($(this).css('z-index'), 10);
      if (!isNaN(v) && v >= 1000 && v > z) { z = v; }
    });
    return z + 10;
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
        // 放大镜：弹出当前类型对应的选择器（部门/公司/人员…）
        // Magnifier: open the picker modal for the active type.
        .on('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          self.openPicker();
        })
    );
    $input.append(this.$results);

    // 渲染目标：默认是内联下拉；弹窗打开时临时切到弹窗列表
    // Render target: inline dropdown by default, the modal list while the picker is open.
    this.$renderTarget = this.$results;
    this.$box = $('<div class="scope-selector"></div>');
    if (multi) { this.$box.append(this.$tabs); }
    this.$box.append($input);
    this.$el.empty().append(this.$box);

    $input.on('click', function (e) {
      if (e.target === this) { self.$search.trigger('focus'); }
    });

    // 输入防抖 + 中文输入法组合处理：避免每敲一个字母/拼音就请求一次
    // Debounce + IME composition handling: don't fire a request per keystroke/pinyin letter.
    this._searchTimer = null;
    this._composing = false;
    this.$search.on('compositionstart', function () { self._composing = true; });
    this.$search.on('compositionend', function () { self._composing = false; self.scheduleSearch(); });
    this.$search.on('input', function () {
      if (self._composing) { return; }
      self.scheduleSearch();
    });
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
    // 只有多类型选择器才需要类型前缀（如「公司 / 部门 / 人员」混选）；
    // 单类型（职务级别、公司等）里前缀是冗余信息，不展示。
    // Only mixed-type selectors need the type prefix; single-type ones omit it.
    var showType = this.options.types.length > 1;
    // 是否可点击打开详情抽屉：由控件的「超链接」属性决定 / clickable only when the control enables it
    var linked = this.$el.closest('.ef-form-widget[data-field-type]').attr('data-entity-link') === 'true';
    this.value.forEach(function (item, idx) {
      var $tag = $('<span class="scope-tag"></span>');
      if (showType) {
        $tag.append($('<em></em>').text(t(TYPE_META[item.type].key)));
      }
      if (linked) {
        $tag.append($('<a href="javascript:void(0)" class="ef-link"></a>').text(item.name));
      } else {
        $tag.append($('<span class="scope-tag-value"></span>').text(item.name));
      }
      $tag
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

  /** 防抖搜索 / debounced search */
  ScopeSelector.prototype.scheduleSearch = function (delay) {
    var self = this;
    if (this._searchTimer) { clearTimeout(this._searchTimer); }
    this._searchTimer = setTimeout(function () {
      self._searchTimer = null;
      self.search($.trim(self.$search.val()));
    }, typeof delay === 'number' ? delay : 280);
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
    var target = this.$renderTarget || this.$results;
    $.get(meta.url, params).done(function (res) {
      // 弹窗已关闭/切换，丢弃这次响应，避免把结果画到别处
      if ((self.$renderTarget || self.$results) !== target) { return; }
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
    var $target = this.$renderTarget || this.$results;
    $target.empty();
    if (!list.length) {
      $target.append($('<div class="scope-empty"></div>').text(t('scope.empty')));
      $target.show();
      return;
    }
    var isTree = list.some(function (it) { return it.parentId !== undefined; });
    if (isTree) {
      this.renderTree(list, key, $target);
    } else {
      list.forEach(function (item) {
        var id = String(item.id);
        var name = item.label || item.name || id;
        $('<div class="scope-option"></div>').toggleClass('is-chosen', self.isChosen(id))
          .append($('<span></span>').text(name))
          .append(self.isChosen(id) ? $('<i class="fa-solid fa-check"></i>') : null)
          .on('click', function (e) { e.stopPropagation(); self.toggle(self.activeType, id, name); })
          .appendTo($target);
      });
    }
    $target.show();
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

  ScopeSelector.prototype.renderTree = function (list, key, $target) {
    $target = $target || this.$renderTarget || this.$results;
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

    roots.forEach(function (r) { $target.append(build(r, 0)); });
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

  /**
   * 人员：复用标准多用户选择器 / Reuse the standard multi-user picker for employees.
   *
   * user.js 的弹窗绑定在 .ef-user-view-single 控件上，这里临时建一个隐藏控件、预置已选人员，
   * 打开它的弹窗；确定后把控件里的选择读回范围值，并销毁临时控件。
   * user.js binds its modal to a .ef-user-view-single control, so we create a temporary
   * hidden control, prefill the current users, open its modal and read the selection back.
   */
  ScopeSelector.prototype.openEmployeePicker = function () {
    var self = this;
    if (this.$empPick) { return; }
    var seq = new Date().getTime() + '_' + Math.floor(Math.random() * 10000);
    var inputid = 'scope-user-pick-' + seq;
    var ns = '.scopeUserPick' + seq;

    var $ctrl = $(''
      + '<span class="ef-user-view-single ef-user ef-user-view ef-user-view-size-medium ef-user-view-search"'
      + ' id="' + inputid + '" chosen="false" style="display:none;">'
      + '<div class="ef-user-selection-container">'
      + '<div class="ef-user-selection"><span class="ef-user-selection-span"><ul></ul></span></div>'
      + '<input class="ef-user-view-input" mode="multiple" chose="false">'
      + '<input type="hidden" value="">'
      + '</div>'
      + '<span class="ef-user-view-value ef-user-view-value-hidden"></span>'
      + '<span class="ef-user-view-suffix show-user-modal"><span class="ef-user-view-icon">'
      + '<i class="fa-solid fa-magnifying-glass"></i></span></span>'
      + '</span>'
    );
    // 预置已选人员：弹窗只会追加新选择 / prefill so the modal only appends new picks
    var $ul = $ctrl.find('.ef-user-selection-span ul');
    this.value.filter(function (v) { return v.type === 'employee'; }).forEach(function (v) {
      $ul.append('<li class="ef-user-selection-li"><div class="ef-user-selection-li-content">'
        + '<a href="link" class="ef-link" id="' + String(v.id) + '">' + String(v.name) + '</a>'
        + '<i class="fa-solid fa-xmark close-chose-user"></i></div></li>');
    });

    var cleanup = function () {
      $ctrl.remove();
      $(".ef-modal-container[inputid='" + inputid + "']").remove();
      $(document).off(ns);
      self.$empPick = null;
    };

    $('body').append($ctrl);
    this.$empPick = $ctrl;
    $ctrl.find('.show-user-modal').trigger('click');
    // 标准弹窗默认 1001；这里按宿主重新抬高，放进「显示条件」抽屉等容器也不会被盖住
    // user.js creates the modal at z-index 1001; raise it above the host container.
    $(".ef-modal-container[inputid='" + inputid + "']").css('z-index', pickerZIndex(this.$el) + 10);

    // user.js 的确定按钮在 body 上处理，这里等它把选中项追加到列表后再读回
    // user.js handles 确定 on body; read back after it appended the picks.
    $(document).on('click' + ns, "[type='button'].confirmUser[inputid='" + inputid + "']", function () {
      setTimeout(function () {
        var picked = [];
        $ul.find('a.ef-link').each(function () {
          var id = String($(this).attr('id') || '');
          if (!id) { return; }
          var text = String($(this).text() || '');
          var name = text.split('（')[0] || text;
          picked.push({ id: id, name: name });
        });
        self.value = self.value.filter(function (v) { return v.type !== 'employee'; });
        picked.forEach(function (u) {
          self.value.push({ type: 'employee', id: u.id, name: u.name });
        });
        self.paintTags();
        self.emit();
        cleanup();
      }, 0);
    });
    $(document).on('click' + ns, ".cancelUser[inputid='" + inputid + "']", function () {
      setTimeout(cleanup, 0);
    });
  };

  /**
   * 打开当前类型的选择器弹窗 / Open the picker modal for the active type.
   * 复用同一份搜索结果渲染（树/列表），多选时保持弹窗打开，确定后关闭。
   * Reuses the same search rendering; in multi mode the modal stays open until 确定.
   */
  ScopeSelector.prototype.openPicker = function () {
    var self = this;
    if (this.$picker && this.$picker.length) { return; }
    var meta = TYPE_META[this.activeType];
    if (!meta) { return; }
    // 人员：直接复用标准的多用户选择器（树 + 详情 + 多选）
    // Employees: delegate to the standard multi-user picker instead of the generic list.
    if (this.activeType === 'employee') {
      this.openEmployeePicker();
      return;
    }
    this.$results.hide();

    var $picker = $(''
      + '<div class="ef-modal-container scope-picker">'
      + '<div class="ef-modal-mask"></div>'
      + '<div class="ef-modal-wrapper ef-modal-wrapper-align-center">'
      + '<div class="ef-modal" style="width:640px;max-width:92vw;">'
      + '<div class="ef-modal-header">'
      + '<div class="ef-modal-title ef-modal-title-align-left"></div>'
      + '<div class="ef-modal-close-btn" role="button" aria-label="Close"><span class="ef-icon-hover"><i class="fa-solid fa-xmark"></i></span></div>'
      + '</div>'
      + '<div class="ef-modal-body">'
      + '<div class="scope-picker-search"><i class="fa-solid fa-magnifying-glass"></i>'
      + '<input type="text" autocomplete="off"></div>'
      + '<div class="scope-picker-list"></div>'
      + '</div>'
      + '<div class="ef-modal-footer">'
      + '<button type="button" class="btn secondary small scope-picker-cancel"></button>'
      + '<button type="button" class="btn primary small scope-picker-ok"></button>'
      + '</div></div></div></div>'
    );
    $picker.find('.ef-modal-title').text(t('scope.pickTitle', { type: t(meta.key) }));
    $picker.find('.scope-picker-search input')
      .attr('placeholder', t('scope.searchPlaceholder'))
      .val($.trim(this.$search.val()));
    $picker.find('.scope-picker-cancel').text(t('scope.cancel'));
    $picker.find('.scope-picker-ok').text(t('scope.confirm'));
    // 先入 DOM 再 show()：.ef-modal-container 默认 display:none，脱离文档时 show() 不生效
    // Append first, then show(): .ef-modal-container is display:none and show() on a
    // detached node does not stick.
    $('body').append($picker);
    $picker.css('z-index', pickerZIndex(this.$el)).show();

    this.$picker = $picker;
    this._pickerSnapshot = JSON.stringify(this.value);
    this.$renderTarget = $picker.find('.scope-picker-list');

    var $input = $picker.find('.scope-picker-search input');
    // 弹窗内同样防抖 + 输入法组合 / same debounce + IME handling inside the modal
    this._pickerComposing = false;
    if (this._pickerTimer) { clearTimeout(this._pickerTimer); this._pickerTimer = null; }
    var schedulePicker = function () {
      if (self._pickerTimer) { clearTimeout(self._pickerTimer); }
      self._pickerTimer = setTimeout(function () {
        self._pickerTimer = null;
        self.search($.trim($input.val()));
      }, 280);
    };
    $input.on('compositionstart', function () { self._pickerComposing = true; });
    $input.on('compositionend', function () { self._pickerComposing = false; schedulePicker(); });
    $input.on('input', function () {
      if (self._pickerComposing) { return; }
      schedulePicker();
    });
    $picker.find('.ef-modal-close-btn, .scope-picker-cancel').on('click', function () { self.closePicker(true); });
    $picker.find('.scope-picker-ok').on('click', function () { self.closePicker(false); });
    $input.trigger('focus');
    this.search($.trim($input.val()));
  };

  /**
   * 关闭选择器弹窗 / Close the picker modal.
   * @param {boolean} revert 取消时回滚到打开前的值 / restore the value when cancelled
   */
  ScopeSelector.prototype.closePicker = function (revert) {
    if (!this.$picker) { return; }
    if (this._pickerTimer) { clearTimeout(this._pickerTimer); this._pickerTimer = null; }
    if (revert && this._pickerSnapshot !== undefined) {
      var restored = null;
      try { restored = JSON.parse(this._pickerSnapshot); } catch (e) { restored = null; }
      if (Array.isArray(restored) && JSON.stringify(restored) !== JSON.stringify(this.value)) {
        this.value = restored;
        this.paintTags();
        this.emit();
      }
    }
    this.$picker.remove();
    this.$picker = null;
    this._pickerSnapshot = undefined;
    this.$renderTarget = this.$results;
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
      // 单选/多选：设计器保存的 data-multiple（1/0 或 true/false）；缺省仍按多选
      // Honour the saved data-multiple flag; default to multiple when absent.
      var multipleAttr = $el.attr('data-multiple');
      var multiple = multipleAttr === undefined ? true
        : (multipleAttr === '1' || multipleAttr === 'true');
      var raw = $el.attr('data-value') || '';
      var parsed = [];
      try { parsed = raw ? JSON.parse(raw) : []; } catch (e) { parsed = []; }
      var sel = new ScopeSelector($el[0], {
        types: types,
        value: parsed,
        multiple: multiple,
        placeholder: $el.attr('data-placeholder') || undefined,
        onChange: function (v) {
          if ($hidden.length) { $hidden.val(JSON.stringify(v)).trigger('change'); }
        }
      });
      if ($hidden.length) { $hidden.val(JSON.stringify(sel.getValue())); }
    });
  });
})(window, jQuery);
