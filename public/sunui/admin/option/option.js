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
    folders: $app.data('folders-url'),
    items: $app.data('items-url'),
    save: $app.data('save-url'),
    publish: $app.data('publish-url'),
    versions: $app.data('versions-url'),
    diff: $app.data('diff-url'),
    export: $app.data('export-url'),
    treeMove: $app.data('tree-move-url'),
  };
  var current = null; // { set, items }
  var editingSet = null;
  var allSets = [];
  var allFolders = [];
  var selectedSetId = '';
  var treeScope = { type: 'all', namespace: '', folderId: null };
  var expandedTree = { ns: { sys: true, org: true, app: true, form: true }, folders: {} };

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

  /* ---------------- sets / folders tree ---------------- */

  function loadSets() {
    $.when(api(urls.list), api(urls.folders)).done(function (setsRes, foldersRes) {
      allSets = (setsRes[0] && setsRes[0].data) || [];
      allFolders = (foldersRes[0] && foldersRes[0].data) || [];
      renderLeft();
      renderTable(allSets);
      applyFilters();
    }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.load'); });
  }

  function nsLabel(ns) { return t_('optionMgmt.ns.' + ns) || ns; }
  var nsIcon = { sys: 'fa-microchip', org: 'fa-sitemap', app: 'fa-cubes', form: 'fa-scroll' };

  function folderMap() {
    var map = {};
    allFolders.forEach(function (f) { map[String(f.id)] = f; });
    return map;
  }

  function folderPath(id) {
    var map = folderMap();
    var parts = [];
    var guard = 0;
    var cur = map[String(id || '')];
    while (cur && guard < 50) {
      parts.unshift(cur.name);
      cur = cur.parentId ? map[String(cur.parentId)] : null;
      guard += 1;
    }
    return parts.join(' / ');
  }

  function folderDescendants(id) {
    var out = [];
    var walk = function (fid) {
      out.push(String(fid));
      allFolders.forEach(function (f) {
        if (String(f.parentId || '') === String(fid)) { walk(f.id); }
      });
    };
    if (id) { walk(id); }
    return out;
  }

  function countSetsInFolder(id) {
    var ids = folderDescendants(id);
    return allSets.filter(function (s) { return s.folderId && ids.indexOf(String(s.folderId)) !== -1; }).length;
  }

  function folderAncestors(id) {
    var map = folderMap();
    var out = [];
    var cur = map[String(id || '')];
    var guard = 0;
    while (cur && guard < 50) {
      out.push(String(cur.id));
      cur = cur.parentId ? map[String(cur.parentId)] : null;
      guard += 1;
    }
    return out;
  }

  function renderLeft() {
    var query = String($('#opt-ns-q').val() || '').trim().toLowerCase();
    var order = ['sys', 'org', 'app', 'form'];
    var foldersByParent = {};
    allFolders.forEach(function (f) {
      var key = f.namespace + '|' + String(f.parentId || '');
      (foldersByParent[key] = foldersByParent[key] || []).push(f);
    });
    Object.keys(foldersByParent).forEach(function (k) {
      foldersByParent[k].sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
    });
    var setsByFolder = {};
    allSets.forEach(function (s) {
      var key = s.namespace + '|' + String(s.folderId || '');
      (setsByFolder[key] = setsByFolder[key] || []).push(s);
    });

    // 搜索：保留命中的选项集/目录及其祖先，目录命中时显示整棵子树
    var visibleFolders = null;
    var visibleSets = null;
    var visibleSetIds = null;
    if (query) {
      visibleFolders = {};
      visibleSetIds = {};
      var matchedFolders = {};
      var addWithAncestors = function (fid) {
        folderAncestors(fid).forEach(function (id) { visibleFolders[id] = true; });
      };
      allFolders.forEach(function (f) {
        if (String(f.name || '').toLowerCase().indexOf(query) !== -1) {
          addWithAncestors(f.id);
          matchedFolders[String(f.id)] = true;
          folderDescendants(f.id).forEach(function (id) {
            visibleFolders[id] = true;
            matchedFolders[id] = true;
          });
        }
      });
      visibleSets = allSets.filter(function (s) {
        var inName = String(s.name || '').toLowerCase().indexOf(query) !== -1
          || String(s.code || '').toLowerCase().indexOf(query) !== -1;
        var pathMatch = s.folderId && String(folderPath(s.folderId)).toLowerCase().indexOf(query) !== -1;
        if (inName || pathMatch) { addWithAncestors(s.folderId); return true; }
        if (s.folderId && matchedFolders[String(s.folderId)]) { return true; }
        return false;
      });
      visibleSets.forEach(function (s) { visibleSetIds[String(s.id)] = true; });
    }

    var html = '';
    html += '<div class="opt-tree-all' + (treeScope.type === 'all' ? ' is-scope' : '') + '">'
      + '<i class="fa-solid fa-layer-group"></i>'
      + '<button type="button" class="opt-tree-label js-tree-scope" data-kind="all">' + t_('optionMgmt.allFolders') + '</button>'
      + '</div>';
    order.forEach(function (ns) {
      var nsSets = allSets.filter(function (s) { return s.namespace === ns; });
      var nsFolders = foldersByParent[ns + '|'] || [];
      if (query) {
        var hasVisibleSet = visibleSets.some(function (s) { return s.namespace === ns; });
        var hasVisibleFolder = nsFolders.some(function (f) { return visibleFolders[String(f.id)]; });
        if (!hasVisibleSet && !hasVisibleFolder) { return; }
      }
      var expanded = query ? true : expandedTree.ns[ns] !== false;
      html += '<div class="opt-ns-group" data-ns="' + ns + '">';
      html += '<div class="opt-tree-ns' + (treeScope.type === 'ns' && treeScope.namespace === ns ? ' is-scope' : '') + '" data-ns="' + ns + '" title="' + t_('optionMgmt.dragHint') + '">'
        + '<button type="button" class="opt-tree-toggle js-tree-toggle" data-kind="ns" data-key="' + ns + '" aria-label="toggle"><i class="fa-solid ' + (expanded ? 'fa-caret-down' : 'fa-caret-right') + '"></i></button>'
        + '<i class="fa-solid ' + (nsIcon[ns] || 'fa-folder') + '"></i>'
        + '<button type="button" class="opt-tree-label js-tree-scope" data-kind="ns" data-key="' + ns + '">' + nsLabel(ns) + '</button>'
        + '<em>' + nsSets.length + '</em>'
        + '<button type="button" class="opt-tree-add js-opt-folder-add" data-ns="' + ns + '" data-parent="" title="' + t_('optionMgmt.folderCreate') + '"><i class="fa-solid fa-folder-plus"></i></button>'
        + '</div>';
      if (expanded) {
        html += '<div class="opt-tree-children">';
        // 命名空间根下的选项集
        (setsByFolder[ns + '|'] || []).forEach(function (s) {
          if (visibleSetIds && !visibleSetIds[String(s.id)]) { return; }
          html += renderTreeSet(s);
        });
        // 目录树
        var renderFolder = function (f, depth) {
          if (visibleFolders && !visibleFolders[String(f.id)]) { return; }
          var children = foldersByParent[ns + '|' + String(f.id)] || [];
          var childSets = setsByFolder[ns + '|' + String(f.id)] || [];
          var folderExpanded = query ? true : !!expandedTree.folders[String(f.id)];
          html += '<div class="opt-tree-folder' + (treeScope.type === 'folder' && String(treeScope.folderId) === String(f.id) ? ' is-scope' : '') + '" data-kind="folder" data-ns="' + ns + '" data-folder-id="' + f.id + '" draggable="true" title="' + t_('optionMgmt.dragHint') + '" style="padding-left:' + (8 + depth * 14) + 'px">'
            + '<button type="button" class="opt-tree-toggle js-tree-toggle" data-kind="folder" data-key="' + f.id + '" aria-label="toggle"><i class="fa-solid ' + (folderExpanded ? 'fa-caret-down' : 'fa-caret-right') + '"></i></button>'
            + '<i class="fa-regular fa-folder"></i>'
            + '<button type="button" class="opt-tree-label js-tree-scope" data-kind="folder" data-key="' + f.id + '">' + esc(f.name) + '</button>'
            + '<em>' + countSetsInFolder(f.id) + '</em>'
            + '<span class="opt-tree-actions">'
            + '<button type="button" class="js-opt-folder-add" data-ns="' + ns + '" data-parent="' + f.id + '" title="' + t_('optionMgmt.folderCreate') + '"><i class="fa-solid fa-folder-plus"></i></button>'
            + '<button type="button" class="js-opt-folder-edit" data-id="' + f.id + '" title="' + t_('optionMgmt.folderRename') + '"><i class="fa-solid fa-pen"></i></button>'
            + '<button type="button" class="js-opt-folder-del" data-id="' + f.id + '" title="' + t_('optionMgmt.folderDelete') + '"><i class="fa-solid fa-trash"></i></button>'
            + '</span>'
            + '</div>';
          if (folderExpanded) {
            html += '<div class="opt-tree-children">';
            childSets.forEach(function (s) {
              if (visibleSetIds && !visibleSetIds[String(s.id)]) { return; }
              html += renderTreeSet(s, depth + 1);
            });
            children.forEach(function (child) { renderFolder(child, depth + 1); });
            html += '</div>';
          }
        };
        nsFolders.forEach(function (f) { renderFolder(f, 0); });
        html += '</div>';
      }
      html += '</div>';
    });
    $('#opt-ns-body').html(html);
    updateScopeLabel();
  }

  function renderTreeSet(s, depth) {
    depth = depth || 0;
    return '<div class="opt-ns-item opt-tree-set' + (String(selectedSetId) === String(s.id) ? ' is-active' : '') + '" data-kind="set" data-id="' + s.id + '" data-ns="' + s.namespace + '" data-folder-id="' + (s.folderId || '') + '" draggable="true" title="' + t_('optionMgmt.dragHint') + '" style="padding-left:' + (22 + depth * 14) + 'px">'
      + '<i class="fa-regular fa-file-lines"></i><span>' + esc(s.name) + '</span><em>' + (s.itemCount || 0) + '</em></div>';
  }

  function renderTable(sets) {
    var html = '';
    sets.forEach(function (s) {
      var ver = s.currentVersion
        ? '<span class="opt-dot opt-dot-ok"></span>v' + s.currentVersion + ' <em>' + t_('optionMgmt.published') + '</em>'
        : '<span class="opt-dot opt-dot-draft"></span>' + t_('optionMgmt.draft');
      html += '<tr class="opt-set-row' + (String(selectedSetId) === String(s.id) ? ' is-active' : '') + '" data-id="' + s.id + '" data-ns="' + s.namespace + '" data-folder-id="' + (s.folderId || '') + '" data-name="' + esc(s.name) + '" data-code="' + esc(s.code) + '">'
        + '<td class="opt-cell-name">' + esc(s.name) + '</td>'
        + '<td class="opt-cell-code">' + esc(s.code) + '</td>'
        + '<td><span class="opt-ns-tag opt-ns-' + s.namespace + '">' + nsLabel(s.namespace) + '</span></td>'
        + '<td class="opt-cell-folder">' + esc(folderPath(s.folderId) || '—') + '</td>'
        + '<td><span class="opt-type-tag">' + cap(s.valueType) + '</span></td>'
        + '<td>' + ver + '</td>'
        + '<td>' + (s.itemCount || 0) + '</td>'
        + '<td><label class="ef-switch ef-switch-type-circle ' + (s.state ? 'ef-switch-checked' : '') + '" role="switch" aria-checked="' + (s.state ? 'true' : 'false') + '" data-id="' + s.id + '"><span class="ef-switch-handle"><span class="ef-switch-handle-icon"></span></span></label></td>'
        + '</tr>';
    });
    $('#opt-set-table tbody').html(html);
  }

  function applyFilters() {
    var query = String($('#opt-set-q').val() || '').toLowerCase().trim();
    var nsFilter = String($('#opt-set-ns').val() || '');
    var scopeIds = treeScope.type === 'folder' ? folderDescendants(treeScope.folderId) : null;
    var visible = 0;
    $('#opt-set-table tbody tr').each(function () {
      var $row = $(this);
      var ns = String($row.data('ns') || '');
      var folderId = String($row.data('folder-id') || '');
      var scopeOk = treeScope.type === 'all'
        || (treeScope.type === 'ns' && ns === treeScope.namespace)
        || (treeScope.type === 'folder' && scopeIds.indexOf(folderId) !== -1);
      var nsOk = !nsFilter || ns === nsFilter;
      var queryOk = !query
        || String($row.data('name') || '').toLowerCase().indexOf(query) !== -1
        || String($row.data('code') || '').toLowerCase().indexOf(query) !== -1;
      var show = scopeOk && nsOk && queryOk;
      $row.toggle(show);
      if (show) { visible += 1; }
    });
    $('#opt-set-empty').toggleClass('is-hidden', visible > 0);
  }

  function updateScopeLabel() {
    var label = t_('optionMgmt.allFolders');
    if (treeScope.type === 'ns') { label = nsLabel(treeScope.namespace); }
    else if (treeScope.type === 'folder') { label = folderPath(treeScope.folderId) || ''; }
    $('#opt-scope-label').text(label);
  }

  /* ---------------- current set / items ---------------- */

  function selectSet(id) {
    selectedSetId = String(id);
    var set = null;
    allSets.forEach(function (s) { if (String(s.id) === String(id)) { set = s; } });
    if (set && set.folderId) {
      var expanded = false;
      folderAncestors(set.folderId).forEach(function (fid) {
        if (!expandedTree.folders[fid]) { expandedTree.folders[fid] = true; expanded = true; }
      });
      if (expanded) { renderLeft(); }
    }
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
      var indent = current.set.cascade ? (10 + node.level * 18) : 10;
      rows += '<tr class="opt-item-row" data-id="' + esc(item.id) + '" data-level="' + node.level + '">'
        + '<td class="opt-drag" title="' + t_('optionMgmt.col.sort') + ' ' + (item.sortOrder || 0) + '"><i class="fa-solid fa-grip-vertical"></i></td>'
        + '<td class="opt-cell-value opt-cell-editable" data-field="value" style="padding-left:' + indent + 'px" title="' + t_('optionMgmt.inlineEditHint') + '">'
        +   '<span class="opt-color" style="background:' + (item.color || '#98A2B3') + '"></span><code>' + esc(item.value) + '</code>'
        + '</td>'
        + '<td class="opt-cell-label opt-cell-editable" data-field="label" title="' + t_('optionMgmt.inlineEditHint') + '">'
        +   '<div class="opt-item-label">' + esc(item.label) + '</div>'
        +   (item.labels && item.labels.en ? '<div class="opt-item-en" data-field="labelEn">' + esc(item.labels.en) + '</div>' : '')
        + '</td>'
        + '<td class="opt-cell-state">' + (item.state
            ? '<span class="opt-state-pill is-on" title="' + t_('optionMgmt.on') + '"><i class="fa-solid fa-circle"></i>' + t_('optionMgmt.on') + '</span>'
            : '<span class="opt-state-pill is-off" title="' + t_('optionMgmt.off') + '"><i class="fa-regular fa-circle"></i>' + t_('optionMgmt.off') + '</span>') + '</td>'
        + '<td class="opt-item-op">'
        + (current.set.cascade ? '<button class="opt-icon-btn js-item-add-child" title="' + t_('optionMgmt.addChild') + '"><i class="fa-solid fa-plus"></i></button>' : '')
        + '<button class="opt-icon-btn js-item-edit" title="' + t_('optionMgmt.edit') + '"><i class="fa-solid fa-pen"></i></button>'
        + '<button class="opt-icon-btn opt-danger js-item-del" title="' + t_('optionMgmt.delete') + '"><i class="fa-solid fa-trash"></i></button>'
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

  /* ---------------- inline cell editing ---------------- */

  function siblingValueExists(nodes, id, value) {
    var found = false;
    (function walk(list) {
      (list || []).forEach(function (node) {
        if (found) { return; }
        if (String(node.id) !== String(id) && String(node.value) === String(value)) { found = true; return; }
        if (node.children && node.children.length) { walk(node.children); }
      });
    })(nodes);
    return found;
  }

  function editInlineCell($cell, overrideField) {
    if ($cell.hasClass('is-editing')) { return; }
    var $row = $cell.closest('.opt-item-row');
    var id = String($row.data('id'));
    var node = findNode(current.items, id);
    if (!node) { return; }
    var field = overrideField || $cell.attr('data-field');
    var $target = field === 'value'
      ? $cell.find('code').first()
      : (field === 'labelEn' ? $cell.find('.opt-item-en').first() : $cell.find('.opt-item-label').first());
    if (!$target.length) { return; }

    var original = $target.text();
    var el = $target[0];
    $cell.addClass('is-editing');
    $target.addClass('opt-inline-editing').attr({ contenteditable: 'true', spellcheck: 'false' });
    el.focus();
    if (window.getSelection && document.createRange) {
      // 光标落在文本末尾，避免整段高亮得像“选中文字” / caret at the end, no full-text selection
      var range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }

    var finished = false;
    function cleanup() {
      $target.off('.efInline').removeAttr('contenteditable').removeClass('opt-inline-editing');
      $cell.removeClass('is-editing');
    }
    function restore() {
      $target.text(original);
      cleanup();
    }
    function finish(commit) {
      if (finished) { return; }
      finished = true;
      var text = $.trim($target.text());
      if (!commit) { restore(); return; }
      if (field === 'value') {
        if (!text) { restore(); return; }
        if (siblingValueExists(current.items, id, text)) {
          alert(t_('optionMgmt.duplicateValue'));
          restore();
          return;
        }
        applyUpdate(current.items, id, { value: text });
        $target.text(text);
      } else if (field === 'labelEn') {
        var labels = $.extend({}, node.labels || {});
        if (text) { labels.en = text; } else { delete labels.en; }
        applyUpdate(current.items, id, { labels: Object.keys(labels).length ? labels : null });
        $target.text(text);
      } else {
        if (!text) { restore(); return; }
        applyUpdate(current.items, id, { label: text });
        $target.text(text);
      }
      cleanup();
      saveItems();
    }

    $target.on('keydown.efInline', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      }
    }).on('blur.efInline', function () {
      finish(true);
    }).on('paste.efInline', function (event) {
      event.preventDefault();
      var clipboard = event.originalEvent.clipboardData || window.clipboardData;
      var text = clipboard ? clipboard.getData('text') : '';
      text = String(text || '').replace(/[\r\n]+/g, ' ');
      if (text && document.execCommand) {
        document.execCommand('insertText', false, text);
      }
    });
  }

  $('#opt-items-body').on('click', '.opt-cell-editable', function (event) {
    if ($(event.target).is('input')) { return; }
    var en = $(event.target).closest('.opt-item-en').length > 0;
    editInlineCell($(this), en ? 'labelEn' : null);
  });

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

  /* ---------------- folders ---------------- */

  var editingFolder = null;

  function folderOptionsFlat(ns, excludeId) {
    var out = [];
    var excluded = excludeId ? folderDescendants(excludeId) : [];
    var walk = function (parentId, depth) {
      allFolders.filter(function (f) {
        return f.namespace === ns && String(f.parentId || '') === String(parentId) && excluded.indexOf(String(f.id)) === -1;
      }).sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); }).forEach(function (f) {
        out.push({ id: f.id, name: f.name, depth: depth });
        walk(f.id, depth + 1);
      });
    };
    walk('', 0);
    return out;
  }

  function fillFolderParentSelect(ns, selected, excludeId) {
    var html = '<option value="">' + t_('optionMgmt.folderRoot') + '</option>';
    folderOptionsFlat(ns, excludeId).forEach(function (f) {
      html += '<option value="' + f.id + '">' + '— '.repeat(f.depth) + esc(f.name) + '</option>';
    });
    $('#opt-folder-parent').html(html).val(selected || '');
  }

  function openFolderModal(ns, parentId, folder) {
    editingFolder = folder || null;
    $('#opt-folder-modal-title').text(folder ? t_('optionMgmt.folderRename') : t_('optionMgmt.folderCreate'));
    $('#opt-folder-name').val(folder ? folder.name : '');
    $('#opt-folder-ns').val(ns).prop('disabled', !!folder);
    fillFolderParentSelect(ns, folder ? (folder.parentId || '') : parentId, folder ? folder.id : null);
    $('#opt-folder-modal').show();
    setTimeout(function () { $('#opt-folder-name').trigger('focus'); }, 0);
  }

  function closeFolderModal() {
    $('#opt-folder-modal').hide();
    editingFolder = null;
  }

  $(document).on('click', '.js-opt-folder-close', closeFolderModal);
  $('#opt-folder-ns').on('change', function () {
    fillFolderParentSelect(String($(this).val() || 'sys'), '');
  });
  $('#opt-folder-add').on('click', function () {
    var ns = 'sys';
    var parent = '';
    if (treeScope.type === 'ns') { ns = treeScope.namespace; }
    else if (treeScope.type === 'folder') {
      var folder = folderMap()[String(treeScope.folderId)];
      if (folder) { ns = folder.namespace; parent = String(folder.id); }
    }
    openFolderModal(ns, parent, null);
  });

  $(document).on('click', '.js-opt-folder-add', function (event) {
    event.stopPropagation();
    openFolderModal(String($(this).data('ns') || 'sys'), String($(this).data('parent') || ''), null);
  });
  $(document).on('click', '.js-opt-folder-edit', function (event) {
    event.stopPropagation();
    var folder = folderMap()[String($(this).data('id'))];
    if (folder) { openFolderModal(folder.namespace, folder.parentId || '', folder); }
  });
  $(document).on('click', '.js-opt-folder-del', function (event) {
    event.stopPropagation();
    var id = String($(this).data('id'));
    var folder = folderMap()[id];
    if (!folder || !confirm(t_('optionMgmt.folderDeleteConfirm'))) { return; }
    api(urls.folders + '/' + encodeURIComponent(id), 'DELETE').done(function () {
      if (treeScope.type === 'folder' && folderDescendants(id).indexOf(String(treeScope.folderId)) !== -1) {
        treeScope = folder.parentId
          ? { type: 'folder', namespace: folder.namespace, folderId: String(folder.parentId) }
          : { type: 'ns', namespace: folder.namespace, folderId: null };
        $('#opt-set-ns').val(folder.namespace);
      }
      loadSets();
    }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });

  $('#opt-folder-save').on('click', function () {
    var name = $.trim($('#opt-folder-name').val());
    if (!name) { return; }
    var ns = String($('#opt-folder-ns').val() || 'sys');
    var parentId = $('#opt-folder-parent').val() || null;
    var isCreate = !editingFolder;
    var req = editingFolder
      ? api(urls.folders + '/' + encodeURIComponent(editingFolder.id), 'PUT', { name: name, parentId: parentId })
      : api(urls.folders, 'POST', { namespace: ns, name: name, parentId: parentId });
    req.done(function (res) {
      var data = res && res.data ? res.data : null;
      var parent = parentId ? String(parentId) : '';
      closeFolderModal();
      if (parent) { expandedTree.folders[parent] = true; }
      if (data && data.id && isCreate) {
        var newNs = String(data.namespace || ns);
        expandedTree.ns[newNs] = true;
        treeScope = { type: 'folder', namespace: newNs, folderId: String(data.id) };
        $('#opt-set-ns').val(newNs);
      }
      loadSets();
    }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
  });

  // 树节点展开/折叠 & 目录/命名空间范围选择
  $('#opt-ns-body').on('click', '.js-tree-toggle', function (event) {
    event.stopPropagation();
    var kind = String($(this).data('kind'));
    var key = String($(this).data('key'));
    if (kind === 'ns') { expandedTree.ns[key] = expandedTree.ns[key] === false; }
    else { expandedTree.folders[key] = !expandedTree.folders[key]; }
    renderLeft();
  });
  $('#opt-ns-body').on('click', '.js-tree-scope', function (event) {
    event.stopPropagation();
    var kind = String($(this).data('kind'));
    var key = String($(this).data('key'));
    if (kind === 'all') {
      treeScope = { type: 'all', namespace: '', folderId: null };
      $('#opt-set-ns').val('');
    } else if (kind === 'ns') {
      treeScope = { type: 'ns', namespace: key, folderId: null };
      $('#opt-set-ns').val(key);
      expandedTree.ns[key] = true;
    } else {
      var folder = folderMap()[key];
      if (!folder) { return; }
      treeScope = { type: 'folder', namespace: folder.namespace, folderId: key };
      $('#opt-set-ns').val(folder.namespace);
      expandedTree.folders[key] = true;
    }
    renderLeft();
    applyFilters();
  });

  /* ---------------- drag & drop tree move ---------------- */

  var dragNode = null;
  var dropHint = null;

  function clearDropHint() {
    $('#opt-ns-body .is-drop-before, #opt-ns-body .is-drop-after, #opt-ns-body .is-drop-inside')
      .removeClass('is-drop-before is-drop-after is-drop-inside');
    dropHint = null;
  }

  function treeNodeInfo($el) {
    var kind = String($el.data('kind') || '');
    if (kind !== 'folder' && kind !== 'set') { return null; }
    return {
      type: kind,
      id: kind === 'folder' ? String($el.data('folder-id')) : String($el.data('id')),
      namespace: String($el.data('ns') || ''),
    };
  }

  function dropInfoFor($el, event) {
    var targetType = $el.hasClass('opt-tree-ns') ? 'namespace' : ($el.hasClass('opt-tree-folder') ? 'folder' : 'set');
    var rect = ($el[0] || event.currentTarget).getBoundingClientRect();
    var y = event.clientY - rect.top;
    if (targetType === 'namespace') {
      return { targetType: targetType, position: 'inside' };
    }
    if (targetType === 'set') {
      if (dragNode.type === 'folder') { return null; }
      return { targetType: targetType, position: y < rect.height / 2 ? 'before' : 'after' };
    }
    // 目录行：上/下边缘与同级排序，中间放入目录
    if (dragNode.type === 'set') {
      return y > rect.height * 0.3 && y < rect.height * 0.7
        ? { targetType: targetType, position: 'inside' }
        : null;
    }
    if (y < rect.height * 0.3) { return { targetType: targetType, position: 'before' }; }
    if (y > rect.height * 0.7) { return { targetType: targetType, position: 'after' }; }
    return { targetType: targetType, position: 'inside' };
  }

  function treeTargetId($el, targetType) {
    if (targetType === 'namespace') { return String($el.data('ns') || ''); }
    if (targetType === 'folder') { return String($el.data('folder-id') || ''); }
    return String($el.data('id') || '');
  }

  $('#opt-ns-body')
    .on('dragstart', '.opt-tree-folder, .opt-tree-set', function (event) {
      dragNode = treeNodeInfo($(this));
      if (!dragNode) { return; }
      event.stopPropagation();
      $(this).addClass('is-dragging');
      var dt = event.originalEvent && event.originalEvent.dataTransfer;
      if (dt) {
        dt.effectAllowed = 'move';
        try { dt.setData('text/plain', dragNode.type + ':' + dragNode.id); } catch (e) { /* ignore */ }
      }
    })
    .on('dragend', '.opt-tree-folder, .opt-tree-set', function () {
      $(this).removeClass('is-dragging');
      dragNode = null;
      clearDropHint();
    })
    .on('dragover', '.opt-tree-ns, .opt-tree-folder, .opt-tree-set', function (event) {
      if (!dragNode) { return; }
      var $el = $(this);
      if (dragNode.type === 'folder' && $el.hasClass('opt-tree-folder')) {
        var targetFolderId = String($el.data('folder-id') || '');
        if (targetFolderId === dragNode.id || folderDescendants(dragNode.id).indexOf(targetFolderId) !== -1) {
          return;
        }
      }
      event.preventDefault();
      var info = dropInfoFor($el, event.originalEvent);
      clearDropHint();
      if (!info) { return; }
      info.el = $el;
      info.targetId = treeTargetId($el, info.targetType);
      dropHint = info;
      $el.addClass('is-drop-' + info.position);
    })
    .on('dragleave', '.opt-tree-ns, .opt-tree-folder, .opt-tree-set', function (event) {
      var to = event.originalEvent && event.originalEvent.relatedTarget;
      if (to && this.contains(to)) { return; }
      $(this).removeClass('is-drop-before is-drop-after is-drop-inside');
    })
    .on('drop', '.opt-tree-ns, .opt-tree-folder, .opt-tree-set', function (event) {
      if (!dragNode) { return; }
      event.preventDefault();
      var info = dropHint;
      var node = dragNode;
      clearDropHint();
      if (!info) { return; }
      if (String(node.namespace) !== String(info.el.data('ns') || '')) {
        alert(t_('option.err.move_namespace'));
        return;
      }
      api(urls.treeMove, 'POST', {
        type: node.type,
        id: node.id,
        targetType: info.targetType,
        targetId: info.targetId,
        position: info.position,
      }).done(function () {
        if (info.targetType === 'folder') { expandedTree.folders[String(info.targetId)] = true; }
        if (info.targetType === 'namespace') { expandedTree.ns[String(info.targetId)] = true; }
        loadSets();
      }).fail(function (xhr) { fail(xhr, 'optionMgmt.err.save'); });
    });

  /* ---------------- create set ---------------- */

  function fillSetFolderSelect(ns, selected) {
    var html = '<option value="">' + t_('optionMgmt.folderRoot') + '</option>';
    folderOptionsFlat(ns || 'sys', null).forEach(function (f) {
      html += '<option value="' + f.id + '">' + '— '.repeat(f.depth) + esc(f.name) + '</option>';
    });
    $('#opt-set-folder').html(html).val(selected || '');
  }

  $('#opt-set-ns-input').on('change', function () {
    fillSetFolderSelect(String($(this).val() || 'sys'), '');
  });

  $('.js-opt-create').on('click', function () {
    editingSet = null;
    $('#opt-set-modal-title').text(t_('optionMgmt.create'));
    $('#opt-set-name').val(''); $('#opt-set-code').val('');
    $('#opt-set-code').prop('disabled', false);
    var defaultNs = 'sys';
    var defaultFolder = '';
    if (treeScope.type === 'ns') { defaultNs = treeScope.namespace; }
    else if (treeScope.type === 'folder') {
      var scopedFolder = folderMap()[String(treeScope.folderId)];
      if (scopedFolder) { defaultNs = scopedFolder.namespace; defaultFolder = String(scopedFolder.id); }
    }
    $('#opt-set-ns-input').val(defaultNs);
    fillSetFolderSelect(defaultNs, defaultFolder);
    $('#opt-set-type').val('string');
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
    fillSetFolderSelect(set.namespace, set.folderId || '');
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
      folderId: $('#opt-set-folder').val() || null,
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
    var create = { code: $.trim($('#opt-set-code').val()), name: data.name, namespace: data.namespace, valueType: data.valueType, cascade: data.cascade, folderId: data.folderId };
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

  $('#opt-set-q').on('input', applyFilters);
  $('#opt-set-ns').on('change', function () {
    var ns = String($(this).val() || '');
    treeScope = ns
      ? { type: 'ns', namespace: ns, folderId: null }
      : { type: 'all', namespace: '', folderId: null };
    if (ns) { expandedTree.ns[ns] = true; }
    renderLeft();
    applyFilters();
  });
  $('#opt-ns-q').on('input', renderLeft);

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

/**
 * 三栏宽度拖拽 / resizable three-column layout.
 *
 * 拖拽两条分隔条调整命名空间、选项列表、选项面板的宽度；宽度存 localStorage，
 * 双击或 Home 恢复默认，方向键微调（Shift 加速）。
 * Drag the two dividers to resize the namespace / sets / item panel; widths persist in
 * localStorage, double-click or Home resets, arrow keys nudge (Shift for a bigger step).
 */
$(function () {
  var $layout = $('#opt-app');
  if (!$layout.length) { return; }
  var $ns = $layout.children('.opt-ns');
  var $panel = $layout.children('.opt-panel');
  var $handles = $layout.children('.opt-resizer');
  if (!$ns.length || !$panel.length || !$handles.length) { return; }

  var STORE_KEY = 'ef.option.layout.v1';
  var DEFAULTS = { ns: 226, panel: 500 };
  var MIN = { ns: 168, panel: 400, main: 260 };
  var MAX = { ns: 420, panel: 860 };
  var state = load();
  var active = null;

  function load() {
    try {
      var raw = JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null');
      if (raw && isFinite(raw.ns) && isFinite(raw.panel)) {
        return { ns: Number(raw.ns), panel: Number(raw.panel) };
      }
    } catch (err) { /* ignore */ }
    return { ns: DEFAULTS.ns, panel: DEFAULTS.panel };
  }

  function persist() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
  }

  function layoutWidth() {
    return $layout[0].clientWidth || $layout.width() || 0;
  }

  function clampNs(px) {
    var maxByMain = layoutWidth() - state.panel - MIN.main - 12;
    var max = Math.min(MAX.ns, Math.max(MIN.ns, maxByMain));
    return Math.round(Math.min(Math.max(px, MIN.ns), max));
  }

  function clampPanel(px) {
    var maxByMain = layoutWidth() - state.ns - MIN.main - 12;
    var max = Math.min(MAX.panel, Math.max(MIN.panel, maxByMain));
    return Math.round(Math.min(Math.max(px, MIN.panel), max));
  }

  function apply() {
    state.ns = clampNs(state.ns);
    state.panel = clampPanel(state.panel);
    $layout[0].style.setProperty('--opt-ns-w', state.ns + 'px');
    $layout[0].style.setProperty('--opt-panel-w', state.panel + 'px');
    $handles.each(function () {
      var key = $(this).attr('data-resize');
      $(this).attr('aria-valuenow', state[key]);
    });
  }

  function setWidth(key, px) {
    if (key === 'ns') { state.ns = clampNs(px); } else { state.panel = clampPanel(px); }
    apply();
  }

  function setActive(handle) {
    $handles.removeClass('is-dragging');
    if (handle) { $(handle).addClass('is-dragging'); }
    $layout.toggleClass('is-resizing', !!handle);
    $('body').toggleClass('opt-col-resizing', !!handle);
  }

  function onMove(event) {
    if (!active) { return; }
    event.preventDefault();
    var dx = event.clientX - active.startX;
    if (active.key === 'ns') { setWidth('ns', active.startNs + dx); }
    else { setWidth('panel', active.startPanel - dx); }
  }

  function onEnd() {
    if (!active) { return; }
    setActive(null);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onEnd);
    document.removeEventListener('pointercancel', onEnd);
    active = null;
    persist();
  }

  $handles.on('pointerdown', function (event) {
    if (event.button !== undefined && event.button !== 0) { return; }
    event.preventDefault();
    active = {
      key: $(this).attr('data-resize'),
      startX: event.clientX,
      startNs: $ns[0].getBoundingClientRect().width,
      startPanel: $panel[0].getBoundingClientRect().width
    };
    setActive(this);
    if (this.setPointerCapture) {
      try { this.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    }
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onEnd);
    document.addEventListener('pointercancel', onEnd);
  });

  $handles.on('keydown', function (event) {
    var key = $(this).attr('data-resize');
    var step = event.shiftKey ? 48 : 16;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      var dir = event.key === 'ArrowLeft' ? -1 : 1;
      if (key === 'ns') { setWidth('ns', state.ns + dir * step); }
      else { setWidth('panel', state.panel - dir * step); }
      persist();
    } else if (event.key === 'Home') {
      event.preventDefault();
      state[key] = DEFAULTS[key];
      apply();
      persist();
    }
  });

  $handles.on('dblclick', function () {
    var key = $(this).attr('data-resize');
    state[key] = DEFAULTS[key];
    apply();
    persist();
  });

  var resizeTimer = null;
  $(window).on('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(apply, 100);
  });

  apply();
});
