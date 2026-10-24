/**
 * 选项与枚举管理 / Option & enum management.
 */
$(function () {
  var $app = $('#opt-app');
  if (!$app.length) {
    return;
  }

  var urls = {
    list: $app.data('list-url'),
    items: $app.data('items-url'),
    save: $app.data('save-url'),
    publish: $app.data('publish-url'),
    versions: $app.data('versions-url'),
    diff: $app.data('diff-url'),
  };
  var current = null; // { set, items }
  var editingSet = null;
  var allSets = [];

  function t_(key) { return window.t ? window.t(key) : key; }
  function url(tpl, map) {
    var out = tpl;
    for (var k in map) { out = out.replace(k, encodeURIComponent(map[k])); }
    return out;
  }
  function api(u, method, data) {
    return $.ajax({
      url: u,
      method: method || 'GET',
      contentType: 'application/json',
      data: data ? JSON.stringify(data) : undefined,
      dataType: 'json',
    });
  }
  function fail(xhr, key) {
    alert(window.apiMsg ? window.apiMsg(xhr) : t_(key));
  }

  /* ---------------- sets list ---------------- */

  function loadSets() {
    api(urls.list).done(function (res) {
      allSets = res.data || [];
      renderLeft(allSets);
      renderTable(allSets);
    });
  }

  function nsLabel(ns) { return t_('optionMgmt.ns.' + ns) || ns; }
  var nsIcon = { sys: 'fa-microchip', org: 'fa-sitemap', app: 'fa-cubes', form: 'fa-scroll' };

  function renderLeft(sets) {
    var order = ['sys', 'org', 'app', 'form'];
    var groups = {};
    sets.forEach(function (s) { (groups[s.namespace] = groups[s.namespace] || []).push(s); });
    var html = '';
    order.forEach(function (ns) {
      var list = groups[ns] || [];
      if (!list.length) { return; }
      html += '<div class="opt-ns-group"><div class="opt-ns-group-head"><i class="fa-solid ' + (nsIcon[ns] || 'fa-folder') + '"></i><span>' + nsLabel(ns) + '</span><em>' + list.length + '</em></div><ul class="opt-ns-list">';
      list.forEach(function (s) {
        html += '<li class="opt-ns-item" data-id="' + s.id + '"><i class="fa-regular fa-folder"></i><span>' + esc(s.name) + '</span><em>' + (s.itemCount || 0) + '</em></li>';
      });
      html += '</ul></div>';
    });
    $('#opt-ns-body').html(html);
  }

  function renderTable(sets) {
    var html = '';
    sets.forEach(function (s) {
      var ver = s.currentVersion
        ? '<span class="opt-dot opt-dot-ok"></span>v' + s.currentVersion + ' <em>' + t_('optionMgmt.published') + '</em>'
        : '<span class="opt-dot opt-dot-draft"></span>' + t_('optionMgmt.draft');
      html += '<tr class="opt-set-row" data-id="' + s.id + '" data-ns="' + s.namespace + '" data-name="' + esc(s.name) + '" data-code="' + esc(s.code) + '">'
        + '<td class="opt-cell-name">' + esc(s.name) + '</td>'
        + '<td class="opt-cell-code">' + esc(s.code) + '</td>'
        + '<td><span class="opt-ns-tag opt-ns-' + s.namespace + '">' + nsLabel(s.namespace) + '</span></td>'
        + '<td><span class="opt-type-tag">' + cap(s.valueType) + '</span></td>'
        + '<td>' + ver + '</td>'
        + '<td>' + (s.itemCount || 0) + '</td>'
        + '<td><label class="ef-switch ef-switch-type-circle ' + (s.state ? 'ef-switch-checked' : '') + '" role="switch" aria-checked="' + (s.state ? 'true' : 'false') + '" data-id="' + s.id + '"><span class="ef-switch-handle"><span class="ef-switch-handle-icon"></span></span></label></td>'
        + '</tr>';
    });
    $('#opt-set-table tbody').html(html);
    $('#opt-set-empty').toggleClass('is-hidden', sets.length > 0);
  }

  /* ---------------- current set / items ---------------- */

  function selectSet(id) {
    $('.opt-set-row, .opt-ns-item').removeClass('is-active');
    $('[data-id="' + id + '"]').addClass('is-active');
    api(url(urls.items, { __ID__: id })).done(function (res) {
      current = res.data;
      renderPanel();
    }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.load'); });
  }

  function renderPanel() {
    if (!current) { return; }
    var set = current.set;
    $('#opt-panel-empty').addClass('is-hidden');
    $('#opt-panel-body').removeClass('is-hidden');
    $('#opt-panel-name').text(set.name);
    $('#opt-panel-meta').html(
      t_('optionMgmt.col.namespace') + ': ' + nsLabel(set.namespace)
      + ' · ' + t_('optionMgmt.col.valueType') + ': ' + cap(set.valueType)
      + ' · ' + t_('optionMgmt.col.count') + ': ' + countItems(current.items)
    );
    loadVersions(set.id);
    renderItems();
  }

  function countItems(nodes) {
    var n = 0;
    (nodes || []).forEach(function (x) { n += 1 + countItems(x.children || []); });
    return n;
  }

  function renderItems() {
    var rows = '';
    var flat = [];
    flatten(current.items, 0, flat);
    flat.forEach(function (node) {
      var item = node.item;
      var indent = current.set.cascade ? (12 + node.level * 18) : 12;
      rows += '<tr class="opt-item-row" data-id="' + esc(item.id) + '" data-level="' + node.level + '">'
        + '<td class="opt-drag" style="padding-left:' + indent + 'px"><i class="fa-solid fa-grip-vertical"></i></td>'
        + '<td class="opt-cell-value"><span class="opt-color" style="background:' + (item.color || '#98A2B3') + '"></span>' + esc(item.value) + '</td>'
        + '<td class="opt-cell-label"><div>' + esc(item.label) + '</div>' + (item.labels && item.labels.en ? '<small>' + esc(item.labels.en) + '</small>' : '') + '</td>'
        + '<td>' + (item.sortOrder || 0) + '</td>'
        + '<td>' + (item.state ? '<span class="opt-state-on">' + t_('optionMgmt.on') + '</span>' : '<span class="opt-state-off">' + t_('optionMgmt.off') + '</span>') + '</td>'
        + '<td class="opt-item-op">'
        + (current.set.cascade ? '<button class="opt-icon-btn js-item-add-child" title="' + t_('optionMgmt.addChild') + '"><i class="fa-solid fa-plus"></i></button>' : '')
        + '<button class="opt-icon-btn js-item-edit" title="edit"><i class="fa-solid fa-pen"></i></button>'
        + '<button class="opt-icon-btn opt-danger js-item-del" title="delete"><i class="fa-solid fa-trash"></i></button>'
        + '</td></tr>';
    });
    $('#opt-items-body').html(rows);
    if (window.Sortable && current && !current.set.cascade) {
      var el = document.getElementById('opt-items-body');
      if (el && !el._sortable) {
        el._sortable = new Sortable(el, { handle: '.opt-drag', animation: 150, onEnd: reorderTop });
      }
    }
  }

  function flatten(nodes, level, out) {
    (nodes || []).forEach(function (n) {
      out.push({ item: n, level: level });
      flatten(n.children || [], level + 1, out);
    });
  }

  function reorderTop() {
    if (!current) { return; }
    var order = [];
    $('#opt-items-body .opt-item-row').each(function () { order.push(String($(this).data('id'))); });
    current.items.sort(function (a, b) {
      return order.indexOf(String(a.id)) - order.indexOf(String(b.id));
    });
    current.items.forEach(function (it, i) { it.sortOrder = i + 1; });
    saveItems();
  }

  function saveItems() {
    if (!current) { return; }
    api(url(urls.save, { __ID__: current.set.id }), 'POST', { items: current.items })
      .done(function () { loadSets(); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  }

  /* ---------------- item modal ---------------- */

  var editing = null; // item being edited (or null for add)
  var editingParentId = null;

  function openItemModal(item, parent) {
    editing = item;
    editingParentId = parent || null;
    $('#opt-item-modal-title').text(item ? t_('optionMgmt.editItem') : t_('optionMgmt.addItem'));
    $('#opt-item-value').val(item ? item.value : '');
    $('#opt-item-label').val(item ? item.label : '');
    $('.opt-item-locale').each(function () {
      var loc = $(this).data('locale');
      $(this).val(item && item.labels ? (item.labels[loc] || '') : '');
    });
    setSwitch($('#opt-item-state'), !item || item.state);
    $('#opt-item-modal').show();
  }

  $('#opt-item-save').on('click', function () {
    var value = $.trim($('#opt-item-value').val());
    var label = $.trim($('#opt-item-label').val());
    if (!value) { return; }
    var labels = {};
    $('.opt-item-locale').each(function () {
      var loc = $(this).data('locale');
      var v = $.trim($(this).val());
      if (v) { labels[loc] = v; }
    });
    var data = { value: value, label: label || value, labels: Object.keys(labels).length ? labels : null, state: getSwitch($('#opt-item-state')), color: null };
    if (editing && editing.id) {
      applyUpdate(current.items, editing.id, data);
    } else {
      var node = $.extend({ id: 'tmp-' + Date.now(), sortOrder: nextSort(), children: [] }, data);
      insertNode(current.items, editingParentId, node);
    }
    $('#opt-item-modal').hide();
    saveItems();
    renderItems();
  });

  function nextSort() {
    var max = 0;
    (current.items || []).forEach(function (x) { max = Math.max(max, x.sortOrder || 0); });
    return max + 1;
  }
  function insertNode(nodes, parentId, node) {
    if (!parentId) { nodes.push(node); return; }
    for (var i = 0; i < nodes.length; i++) {
      if (String(nodes[i].id) === String(parentId)) {
        nodes[i].children = nodes[i].children || [];
        nodes[i].children.push(node);
        return;
      }
      if (nodes[i].children) { insertNode(nodes[i].children, parentId, node); }
    }
  }
  function applyUpdate(nodes, id, data) {
    for (var i = 0; i < nodes.length; i++) {
      if (String(nodes[i].id) === String(id)) { $.extend(nodes[i], data); return true; }
      if (nodes[i].children && applyUpdate(nodes[i].children, id, data)) { return true; }
    }
    return false;
  }
  function removeNode(nodes, id) {
    for (var i = 0; i < nodes.length; i++) {
      if (String(nodes[i].id) === String(id)) { nodes.splice(i, 1); return true; }
      if (nodes[i].children && removeNode(nodes[i].children, id)) { return true; }
    }
    return false;
  }

  /* ---------------- panel actions ---------------- */

  $('.opt-panel').on('click', '.js-opt-add-item', function () {
    if (!current) { return; }
    openItemModal(null, null);
  });
  $('.opt-panel').on('click', '.js-opt-edit', function () {});
  $('#opt-items-body').on('click', '.js-item-edit', function () {
    var id = String($(this).closest('.opt-item-row').data('id'));
    openItemModal(findNode(current.items, id), null);
  });
  $('#opt-items-body').on('click', '.js-item-del', function () {
    var id = String($(this).closest('.opt-item-row').data('id'));
    if (!confirm(t_('optionMgmt.confirmDelete'))) { return; }
    removeNode(current.items, id);
    saveItems();
    renderItems();
  });
  $('#opt-items-body').on('click', '.js-item-add-child', function () {
    var id = String($(this).closest('.opt-item-row').data('id'));
    openItemModal(null, id);
  });

  function findNode(nodes, id) {
    for (var i = 0; i < nodes.length; i++) {
      if (String(nodes[i].id) === String(id)) { return nodes[i]; }
      if (nodes[i].children) { var f = findNode(nodes[i].children, id); if (f) { return f; } }
    }
    return null;
  }

  /* ---------------- versions / publish ---------------- */

  function loadVersions(setId) {
    api(url(urls.versions, { __ID__: setId })).done(function (res) {
      var list = res.data || [];
      var html = '<option value="latest">' + t_('optionMgmt.latest') + (current.set.currentVersion ? ' (v' + current.set.currentVersion + ')' : '') + '</option>';
      list.forEach(function (v) { html += '<option value="' + v.version + '">v' + v.version + '</option>'; });
      $('#opt-version-select').html(html);
    });
  }

  $('.opt-panel').on('click', '.js-opt-publish', function () {
    if (!current) { return; }
    api(url(urls.diff, { __ID__: current.set.id })).done(function (res) {
      renderDiff(res.data || {});
      $('#opt-publish-modal').show();
    });
  });

  function renderDiff(diff) {
    var c = diff.counts || {};
    var cats = [
      { k: 'add', label: t_('optionMgmt.diff.add'), cls: 'ok' },
      { k: 'rename', label: t_('optionMgmt.diff.rename'), cls: 'blue' },
      { k: 'disable', label: t_('optionMgmt.diff.disable'), cls: 'warn' },
      { k: 'delete', label: t_('optionMgmt.diff.delete'), cls: 'danger' },
      { k: 'typeChange', label: t_('optionMgmt.diff.typeChange'), cls: 'purple' },
    ];
    var ch = '';
    cats.forEach(function (x) { ch += '<div class="opt-cat opt-cat-' + x.cls + '"><span>' + x.label + '</span><em>' + (c[x.k] || 0) + '</em></div>'; });
    $('#opt-diff-cats').html(ch);
    var rows = '';
    (diff.details || []).forEach(function (d) {
      var change = d.type === 'rename' ? (d.from + ' → ' + d.to) : (d.value + (d.label ? ' · ' + d.label : ''));
      rows += '<tr><td><span class="opt-cat-pill opt-cat-' + typeCls(d.type) + '">' + d.type + '</span></td><td>' + esc(change) + '</td></tr>';
    });
    $('#opt-diff-body').html(rows || '<tr><td colspan="2" class="opt-empty">' + t_('optionMgmt.diff.none') + '</td></tr>');
    var warn = $('#opt-diff-warn');
    if (diff.typeCheck) {
      var tc = diff.typeCheck;
      warn.text(t_('optionMgmt.typeCheckResult')
        .replace('%c', tc.convertible || 0).replace('%n', tc.normalized || 0)
        .replace('%l', tc.lossy || 0).replace('%f', (tc.failed || []).length)).show();
    } else if ((c.delete || 0) > 0 || (c.typeChange || 0) > 0) {
      warn.text(t_('optionMgmt.diff.warn')).show();
    } else {
      warn.hide();
    }
  }
  function typeCls(t) { return { add: 'ok', rename: 'blue', disable: 'warn', delete: 'danger', typeChange: 'purple' }[t] || 'ok'; }

  $('#opt-publish-confirm').on('click', function () {
    if (!current) { return; }
    api(url(urls.publish, { __ID__: current.set.id }), 'POST', {})
      .done(function () { $('#opt-publish-modal').hide(); selectSet(current.set.id); loadSets(); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.publish'); });
  });

  /* ---------------- create set ---------------- */

  $('.js-opt-create').on('click', function () {
    editingSet = null;
    $('#opt-set-modal-title').text(t_('optionMgmt.create'));
    $('#opt-set-name').val(''); $('#opt-set-code').val('');
    $('#opt-set-code').prop('disabled', false);
    $('#opt-set-ns-input').val('sys'); $('#opt-set-type').val('string');
    setSwitch($('#opt-set-cascade'), false);
    $('#opt-set-type-result').hide();
    $('#opt-set-modal').show();
  });

  $('.opt-panel').on('click', '.js-opt-set-edit', function () {
    if (!current) { return; }
    openSetModal(current.set);
  });

  function openSetModal(set) {
    editingSet = set;
    $('#opt-set-modal-title').text(t_('optionMgmt.setting'));
    $('#opt-set-name').val(set.name);
    $('#opt-set-code').val(set.code).prop('disabled', true);
    $('#opt-set-ns-input').val(set.namespace);
    $('#opt-set-type').val(set.valueType);
    setSwitch($('#opt-set-cascade'), set.cascade);
    $('#opt-set-type-result').hide();
    $('#opt-set-modal').show();
  }

  $('#opt-set-type-check').on('click', function () {
    if (!editingSet) { return; }
    var target = $('#opt-set-type').val();
    api(url('/api/admin/option/sets/__ID__/type/check', { __ID__: editingSet.id }), 'POST', { valueType: target })
      .done(function (res) {
        var d = res.data || {};
        var txt = t_('optionMgmt.typeCheckResult')
          .replace('%c', d.convertible || 0).replace('%n', d.normalized || 0)
          .replace('%l', d.lossy || 0).replace('%f', (d.failed || []).length)
          + (d.compatibility === 'forbidden' ? ' ⛔' : (d.compatibility === 'lossy' ? ' ⚠' : ' ✓'));
        $('#opt-set-type-result').text(txt).show();
      })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });

  $('#opt-set-save').on('click', function () {
    var data = {
      name: $.trim($('#opt-set-name').val()),
      namespace: $('#opt-set-ns-input').val(),
      valueType: $('#opt-set-type').val(),
      cascade: getSwitch($('#opt-set-cascade')),
    };
    if (editingSet) {
      var typeChanged = data.valueType !== editingSet.valueType;
      var afterType = function () { return api(urls.list + '/' + encodeURIComponent(editingSet.id), 'PUT', data); };
      var p;
      if (typeChanged) {
        p = api(url('/api/admin/option/sets/__ID__/type/apply', { __ID__: editingSet.id }), 'POST', { valueType: data.valueType, allowLossy: true })
          .then(function () { return afterType(); });
      } else {
        p = afterType();
      }
      p.done(function () { $('#opt-set-modal').hide(); loadSets(); selectSet(editingSet.id); })
        .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
      return;
    }
    var create = { code: $.trim($('#opt-set-code').val()), name: data.name, namespace: data.namespace, valueType: data.valueType, cascade: data.cascade };
    if (!create.code) { return; }
    api(urls.list, 'POST', create).done(function () { $('#opt-set-modal').hide(); loadSets(); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });

  /* ---------------- state switch / interactions ---------------- */

  $('#opt-set-table').on('click', '.ef-switch', function () {
    var $sw = $(this).closest('.ef-switch');
    var id = $sw.data('id');
    setTimeout(function () {
      var state = 'true' === $sw.attr('aria-checked');
      api('/api/admin/option/sets/' + encodeURIComponent(id), 'PUT', { state: state })
        .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
    }, 0);
  });

  $('.opt-ns-body, #opt-set-table').on('click', '.opt-ns-item, .opt-set-row', function (e) {
    if ($(e.target).closest('.ef-switch').length) { return; }
    selectSet(String($(this).data('id')));
  });

  $('#opt-set-q, #opt-set-ns').on('input change', function () {
    var q = ($('#opt-set-q').val() || '').toLowerCase().trim();
    var ns = $('#opt-set-ns').val();
    $('#opt-set-table tbody tr').each(function () {
      var $r = $(this);
      var ok = (!q || String($r.data('name')).toLowerCase().indexOf(q) >= 0 || String($r.data('code')).toLowerCase().indexOf(q) >= 0)
        && (!ns || String($r.data('ns')) === ns);
      $r.toggle(ok);
    });
  });
  $('#opt-ns-q').on('input', function () {
    var q = ($(this).val() || '').toLowerCase().trim();
    $('.opt-ns-item').each(function () {
      $(this).toggle(String($(this).text()).toLowerCase().indexOf(q) >= 0);
    });
  });

  // export / import
  $('.opt-panel').on('click', '.js-opt-export', function () {
    if (!current) { return; }
    window.location = url(urls.export, { __CODE__: current.set.code });
  });
  $('.opt-panel').on('click', '.js-opt-import', function () {
    var raw = window.prompt(t_('optionMgmt.importPrompt'));
    if (!raw) { return; }
    try { var payload = JSON.parse(raw); } catch (e) { alert(t_('optionMgmt.err.json')); return; }
    api('/api/admin/option/sets/import', 'POST', payload)
      .done(function () { selectSet(current.set.id); loadSets(); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });

  // modal close helpers
  $(document).on('click', '.js-opt-set-close', function () { $('#opt-set-modal').hide(); });
  $(document).on('click', '.js-opt-item-close', function () { $('#opt-item-modal').hide(); });
  $(document).on('click', '.js-opt-publish-close', function () { $('#opt-publish-modal').hide(); });
  $(document).on('click', '.opt-modal-mask', function (e) { if (e.target === this) { $(this).hide(); } });

  /* ---------------- helpers ---------------- */

  function esc(s) { return $('<div>').text(s == null ? '' : s).html(); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function setSwitch($sw, on) {
    $sw.attr('aria-checked', on ? 'true' : 'false').toggleClass('ef-switch-checked', !!on);
  }
  function getSwitch($sw) { return 'true' === $sw.attr('aria-checked'); }

  /* ---------------- form field bindings ---------------- */

  $('.js-opt-fields').on('click', function () {
    api('/api/admin/option/views').done(function (res) {
      var views = res.data || [];
      var html = '';
      views.forEach(function (v) { html += '<option value="' + v.id + '">' + esc(v.label || v.name) + '</option>'; });
      $('#opt-fields-view').html(html);
      $('#opt-fields-modal').show();
      if (views.length) { loadViewFields(views[0].id); }
    }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.load'); });
  });
  $('#opt-fields-view').on('change', function () { loadViewFields($(this).val()); });

  function loadViewFields(viewId) {
    api('/api/admin/option/views/' + encodeURIComponent(viewId) + '/fields').done(function (res) {
      renderViewFields(res.data || []);
    }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.load'); });
  }

  function renderViewFields(fields) {
    var rows = '';
    fields.forEach(function (f) {
      var isRef = f.optionMode === 'ref';
      var setOpts = '<option value="">—</option>';
      allSets.forEach(function (s) {
        setOpts += '<option value="' + esc(s.code) + '"' + (s.code === f.optionSetCode ? ' selected' : '') + '>' + esc(s.name) + ' (' + esc(s.code) + ')</option>';
      });
      var binding = isRef ? ((f.optionBinding && f.optionBinding.mode === 'pinned') ? t_('optionMgmt.fields.pinned') + ' v' + f.optionBinding.version : t_('optionMgmt.fields.latest')) : '';
      rows += '<tr data-id="' + f.id + '">'
        + '<td>' + esc(f.fieldLabel || f.fieldName) + '<br><small class="opt-cell-code">' + esc(f.fieldName) + '</small></td>'
        + '<td>' + (isRef ? '<span class="opt-ns-tag">' + t_('optionMgmt.fields.ref') + '</span>' : '<span class="opt-type-tag">' + t_('optionMgmt.fields.inline') + ' (' + f.choiceCount + ')</span>') + '</td>'
        + '<td><select class="opt-field-set">' + setOpts + '</select></td>'
        + '<td>' + binding + '</td>'
        + '<td class="opt-item-op">'
        + '<button class="btn secondary small js-ff-bind">' + t_('optionMgmt.fields.bind') + '</button> '
        + (!isRef && f.choiceCount > 0 ? '<button class="btn secondary small js-ff-promote">' + t_('optionMgmt.fields.promote') + '</button>' : '')
        + '</td></tr>';
    });
    $('#opt-fields-body').html(rows || '<tr><td colspan="5" class="opt-empty">' + t_('optionMgmt.fields.none') + '</td></tr>');
  }

  $('#opt-fields-body').on('click', '.js-ff-bind', function () {
    var $tr = $(this).closest('tr');
    var code = $tr.find('.opt-field-set').val();
    if (!code) { return; }
    api('/api/admin/option/fields/' + encodeURIComponent(String($tr.data('id'))) + '/bind', 'POST', { optionMode: 'ref', optionSetCode: code })
      .done(function () { loadViewFields($('#opt-fields-view').val()); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });
  $('#opt-fields-body').on('click', '.js-ff-promote', function () {
    var fieldId = String($(this).closest('tr').data('id'));
    api('/api/admin/option/fields/' + encodeURIComponent(fieldId) + '/promote', 'POST', {})
      .done(function () { loadSets(); loadViewFields($('#opt-fields-view').val()); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });
  $('#opt-fields-upgrade').on('click', function () {
    var viewId = $('#opt-fields-view').val();
    if (!viewId) { return; }
    api('/api/admin/option/views/' + encodeURIComponent(viewId) + '/upgrade', 'POST', {})
      .done(function () { loadViewFields(viewId); })
      .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });
  $(document).on('click', '.js-opt-fields-close', function () { $('#opt-fields-modal').hide(); });

  /* ---------------- multi-tenant switch ---------------- */

  api('/api/admin/option/config').done(function (res) {
    setSwitch($('#opt-mt-switch'), !!(res.data && res.data.multiTenantIsolation));
  });
  $('#opt-mt-switch').on('click', function () {
    var $sw = $(this);
    setTimeout(function () {
      var on = 'true' === $sw.attr('aria-checked');
      api('/api/admin/option/config', 'POST', { multiTenantIsolation: on })
        .fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
    }, 0);
  });

  loadSets();

  // 首次渲染后自动选中第一个选项集 / auto-select the first set after first paint
  var firstId = $('.opt-ns-item').first().data('id');
  if (firstId) { selectSet(String(firstId)); }
});
