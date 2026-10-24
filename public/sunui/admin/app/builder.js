/**
 * 应用构建器 / App builder（钉钉四步式 + Dify 风格流程图）。
 */
$(function () {
  var APP = window.__APP__ || {};
  var spec = APP.spec || { nodes: [] };
  spec.nodes = spec.nodes || [];
  spec.settings = spec.settings || {};

  function setStatus(sel, key, ok) {
    $(sel).text(t(key)).css('color', ok === false ? '#dc2626' : '#16a34a');
  }
  function post(url, data) {
    return $.ajax({ url: url, method: 'POST', contentType: 'application/json', data: JSON.stringify(data || {}) });
  }
  function fail(xhr, key) {
    return window.apiMsg ? window.apiMsg(xhr) : t(key);
  }

  // 标签页为普通链接（服务端按 ?tab= 渲染），无需前端切换 /
  // tabs are plain links rendered server-side via ?tab=, no client-side switching needed

  // ---- ② 表单设计：iframe 内隐藏 app-header / hide app-header inside the editor iframe ----
  function embedEditorStyle(iframe) {
    try {
      var doc = iframe.contentDocument;
      if (!doc || !doc.head || doc.getElementById('ef-builder-embed')) { return; }
      var style = doc.createElement('style');
      style.id = 'ef-builder-embed';
      style.textContent = '.app-header{display:none !important;}'
        + '.layout-container{height:100vh !important;}'
        + '.app-body{height:100vh !important;}';
      doc.head.appendChild(style);
    } catch (e) {
      // 跨域或未就绪时忽略 / ignore if not ready
    }
  }
  var $iframe = $('.builder-iframe');
  if ($iframe.length) {
    $iframe.on('load', function () { embedEditorStyle(this); });
    embedEditorStyle($iframe[0]);
  }

  // 表单设计保存：代理到 iframe 内视图编辑器的保存按钮，并监听其保存结果 / proxy to the editor's save
  $('.js-form-save').on('click', function () {
    var iframe = document.querySelector('.builder-iframe');
    var doc = iframe && iframe.contentDocument;
    var btn = doc ? doc.getElementById('save-view-button') : null;
    if (btn) {
      btn.click();
    } else {
      setStatus('#form-save-status', 'app.builder.save_failed', false);
    }
  });
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'ef-view-saved') { $('#form-save-status').text(''); } // 保存成功不再显示绿字 / no green text on success
    else if (d.type === 'ef-view-save-failed') { setStatus('#form-save-status', 'app.builder.save_failed', false); }
  });

  // ---- ① 基础设置 / basic ----
  // 通用范围选择器（集团/公司/部门/人员）/ generic scope selector
  function initScopePicker(role, containerSel) {
    var initial = (APP.members || []).filter(function (m) { return m.role === role; })
      .map(function (m) { return { type: m.type || 'employee', id: m.id, name: m.name }; });
    var holder = document.createElement('div');
    $(containerSel).empty().append(holder);
    var selector = new EfScopeSelector(holder, {
      types: ['company', 'department', 'employee'],
      value: initial
    });
    $(containerSel).data('picker', function () { return selector.getValue(); });
  }

  initScopePicker('viewer', '#b-initiator-members');
  initScopePicker('owner', '#b-admin-members');

  function bindScope(radioName, containerSel) {
    $('input[name="' + radioName + '"]').on('change', function () {
      $(containerSel).toggle($('input[name="' + radioName + '"]:checked').val() === 'specified');
    });
  }
  bindScope('b-initiator', '#b-initiator-members');
  bindScope('b-admin', '#b-admin-members');

  function presetScope(radioName, role, containerSel) {
    if ((APP.members || []).some(function (m) { return m.role === role; })) {
      $('input[name="' + radioName + '"][value="specified"]').prop('checked', true);
      $(containerSel).show();
    }
  }
  presetScope('b-initiator', 'viewer', '#b-initiator-members');
  presetScope('b-admin', 'owner', '#b-admin-members');

  // 单选可视化同步（radio.js 按 radioId 分组，这里按 name 分组）/ sync radio visual by input name
  function syncRadioVisual(name) {
    $('.builder-radios input[name="' + name + '"]').each(function () {
      $(this).closest('.ef-radio').toggleClass('ef-radio-checked', this.checked);
    });
  }
  $('.builder-radios').on('click', '.ef-radio', function () {
    var name = $(this).find('input[type="radio"]').attr('name');
    setTimeout(function () { syncRadioVisual(name); }, 0);
  });
  syncRadioVisual('b-initiator');
  syncRadioVisual('b-admin');

  // 图标选择器 / icon picker
  var ICONS = ['fa-cube', 'fa-file-lines', 'fa-file-invoice', 'fa-receipt', 'fa-calendar-check', 'fa-user', 'fa-users',
    'fa-building', 'fa-cart-shopping', 'fa-clipboard-list', 'fa-folder-open', 'fa-chart-simple', 'fa-gear',
    'fa-truck-fast', 'fa-headset', 'fa-shield-halved', 'fa-briefcase', 'fa-id-card', 'fa-money-bill-wave', 'fa-box', 'fa-pen-to-square'];
  var $iconPop = $('#b-icon-pop');
  if ($iconPop.length) {
    ICONS.forEach(function (ic) {
      $('<button type="button" class="builder-icon-option">').append($('<i class="fa-solid ' + ic + '">')).attr('data-icon', ic)
        .on('click', function () {
          $('#b-icon').val(ic);
          $('#b-icon-trigger i').attr('class', 'fa-solid ' + ic);
          $iconPop.hide();
        }).appendTo($iconPop);
    });
    $('#b-icon-trigger').on('click', function (e) { e.stopPropagation(); $iconPop.toggle(); });
    $(document).on('click', function () { $iconPop.hide(); });
  }

  // 描述回填 / description
  if ($('#b-desc').length) { $('#b-desc').val(APP.description || ''); }

  // 编号规则：方案预设 + 重置规则 + 图形化自定义 + 预览 / numbering: presets + reset + composer
  var PRESET_SEGMENTS = {
    plain_seq: ['seq'],
    prefix_seq: ['prefix', 'seq'],
    date_seq: ['yyyymmdd', 'seq'],
    prefix_date_seq: ['prefix', 'yyyymmdd', 'seq'],
    prefix_ym_seq: ['prefix', 'yyyymm', 'seq'],
    prefix_y_seq: ['prefix', 'yyyy', 'seq'],
    datetime_seq: ['yyyymmddhhmmss', 'seq'],
    yymmdd_seq: ['yymmdd', 'seq'],
    seq_date: ['seq', 'yyyymmdd']
  };
  var PRESET_RESET = {
    date_seq: 'day', prefix_date_seq: 'day', prefix_ym_seq: 'month', prefix_y_seq: 'year', yymmdd_seq: 'day', seq_date: 'day'
  };
  var NUMBER_ELEMENTS = [
    { seg: 'prefix', label: 'app.builder.basic.elPrefix' },
    { seg: 'yyyy', label: 'app.builder.basic.elYear' },
    { seg: 'yy', label: 'app.builder.basic.elYearShort' },
    { seg: 'yyyymm', label: 'app.builder.basic.elYearMonth' },
    { seg: 'yyyymmdd', label: 'app.builder.basic.elDate' },
    { seg: 'yyyymmddhhmmss', label: 'app.builder.basic.elDatetime' },
    { seg: 'hhmmss', label: 'app.builder.basic.elTime' },
    { seg: 'seq', label: 'app.builder.basic.elSeq' }
  ];
  var customSegments = (APP.numberRule && APP.numberRule.segments) ? APP.numberRule.segments.slice() : [];

  function segValue(seg) {
    var d = new Date();
    var y = String(d.getFullYear());
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    switch (seg) {
      case 'prefix': return $.trim($('#b-number-prefix').val());
      case 'yyyy': return y;
      case 'yy': return y.slice(2);
      case 'yyyymm': return y + m;
      case 'yymm': return y.slice(2) + m;
      case 'yyyymmdd': return y + m + day;
      case 'yymmdd': return y.slice(2) + m + day;
      case 'yyyymmddhhmmss': return y + m + day + hh + mi + ss;
      case 'hhmmss': return hh + mi + ss;
      case 'seq':
        var n = parseInt($('#b-number-seq').val(), 10) || 0;
        return n > 0 ? String(1).padStart(n, '0') : '';
      default: return '';
    }
  }
  function currentSegments() {
    var preset = $('#b-number-preset').val() || 'prefix_date_seq';
    if (preset && preset !== 'custom') { return PRESET_SEGMENTS[preset] || []; }
    return customSegments.slice();
  }
  function renderNumberPreview() {
    var sep = $('#b-number-sep').val();
    if (sep == null) { sep = '-'; }
    var parts = currentSegments().map(segValue).filter(function (x) { return x !== ''; });
    var preview = parts.join(sep);
    var reset = $('#b-number-reset').val() || 'none';
    var resetLabel = {
      year: t('app.builder.basic.resetYear'),
      quarter: t('app.builder.basic.resetQuarter'),
      month: t('app.builder.basic.resetMonth'),
      day: t('app.builder.basic.resetDay')
    }[reset] || '';
    $('#b-number-preview').text(preview ? (t('app.builder.basic.numberPreview') + ' ' + preview + (resetLabel ? '\u3000' + resetLabel : '')) : '');
  }
  function segLabel(seg) {
    var el = NUMBER_ELEMENTS.filter(function (e) { return e.seg === seg; })[0];
    return el ? t(el.label) : seg;
  }
  function renderComposer() {
    var html = '';
    NUMBER_ELEMENTS.forEach(function (el) {
      html += '<button type="button" class="num-el' + (customSegments.indexOf(el.seg) >= 0 ? ' is-active' : '') + '" data-seg="' + el.seg + '">' + t(el.label) + '</button>';
    });
    $('#b-number-elements').html(html);
    var seqHtml = '';
    customSegments.forEach(function (seg) {
      seqHtml += '<span class="num-chip" data-seg="' + seg + '"><i class="fa-solid fa-grip-vertical"></i>' + segLabel(seg) + '<i class="fa-solid fa-xmark num-chip-del"></i></span>';
    });
    $('#b-number-sequence').html(seqHtml);
  }
  function applyNumberPreset(preset) {
    if (preset !== 'custom') {
      customSegments = (PRESET_SEGMENTS[preset] || []).slice();
      if (PRESET_RESET[preset]) { $('#b-number-reset').val(PRESET_RESET[preset]); }
    }
    $('#b-number-composer').toggle(preset === 'custom');
    renderComposer();
    renderNumberPreview();
  }
  if ($('#b-number-preview').length) {
    $('#b-number-prefix, #b-number-seq').on('input', renderNumberPreview);
    // 预设/重置/分隔符变化（隐藏 select 触发 change）：自定义时展示组成器
    // preset/reset/separator change: show the composer when preset is custom
    $('#b-number-preset').on('change', function () { applyNumberPreset($(this).val() || 'custom'); });
    $('#b-number-reset, #b-number-sep').on('change', renderNumberPreview);
    // 选项点击兜底：下拉弹层是选择器的兄弟节点，需经 parentId 取选择器 id
    // option-click fallback: popup is a sibling, so resolve the select id via parentId
    $(document).on('click', '.ef-select-option', function () {
      var sid = $(this).closest('.ef-trigger-popup').attr('parentId')
        || $(this).closest('.ef-select-view-single').attr('id');
      setTimeout(function () {
        if (sid === 'b-number-preset_select') { applyNumberPreset($('#b-number-preset').val() || 'custom'); } else { renderNumberPreview(); }
      }, 0);
    });
    $('#b-number-elements').on('click', '.num-el', function () {
      var seg = String($(this).data('seg'));
      var i = customSegments.indexOf(seg);
      if (i >= 0) { customSegments.splice(i, 1); } else { customSegments.push(seg); }
      renderComposer(); renderNumberPreview();
    });
    $('#b-number-sequence').on('click', '.num-chip-del', function (e) {
      e.stopPropagation();
      var seg = String($(this).closest('.num-chip').data('seg'));
      var i = customSegments.indexOf(seg);
      if (i >= 0) { customSegments.splice(i, 1); }
      renderComposer(); renderNumberPreview();
    });
    var seqEl = document.getElementById('b-number-sequence');
    if (seqEl && window.Sortable) {
      new Sortable(seqEl, { handle: 'i.fa-grip-vertical', animation: 150, onEnd: function () {
        var order = [];
        $('#b-number-sequence .num-chip').each(function () { order.push(String($(this).data('seg'))); });
        customSegments = order;
        renderNumberPreview();
      } });
    }
    applyNumberPreset($('#b-number-preset').val() || 'prefix_date_seq');
  }

  // 状态开关文案 / status switch text
  function renderStatusText() {
    var on = $('#b-status').attr('aria-checked') === 'true';
    $('#b-status-text').text(on ? t('app.builder.status.enabled') : t('app.builder.status.disabled'));
  }
  if ($('#b-status').length) {
    $('#b-status').on('click', function () { setTimeout(renderStatusText, 0); });
    renderStatusText();
  }

  $('.js-basic-save').on('click', function () {
    var payload = {
      name: $.trim($('#b-name').val()),
      shortName: $.trim($('#b-short-name').val()),
      category: $('#b-category').val(),
      icon: $('#b-icon').val(),
      numberRule: {
        preset: $('#b-number-preset').val() || 'custom',
        segments: currentSegments(),
        separator: $('#b-number-sep').val() || '',
        prefix: $.trim($('#b-number-prefix').val()),
        seqDigits: parseInt($('#b-number-seq').val(), 10) || 0,
        reset: $('#b-number-reset').val() || 'none'
      },
      description: $.trim($('#b-desc').val()),
      status: $('#b-status').attr('aria-checked') === 'true'
        ? (APP.status === 'published' ? 'published' : 'draft')
        : 'archived'
    };
    if (!payload.name) { setStatus('#b-save-status', 'app.builder.basic.name_required', false); return; }

    post('/api/admin/app/' + APP.id + '/update', payload).done(function () {
      APP.status = payload.status;
      syncMembers('viewer', '#b-initiator-members', 'b-initiator');
      syncMembers('owner', '#b-admin-members', 'b-admin');
      setStatus('#b-save-status', 'app.builder.save_ok', true);
    }).fail(function (xhr) {
      setStatus('#b-save-status', 'app.builder.save_failed', false);
      alert(fail(xhr, 'app.builder.save_failed'));
    });
  });

  function syncMembers(role, containerSel, radioName) {
    var specified = $('input[name="' + radioName + '"]:checked').val() === 'specified';
    var picker = $(containerSel).data('picker');
    var subjects = specified && picker ? picker().map(function (m) { return { type: m.type, id: m.id }; }) : [];
    return post('/api/admin/app/' + APP.id + '/members/sync', { role: role, subjects: subjects });
  }

  $('.js-create-form').on('click', function () {
    post('/api/admin/app/' + APP.id + '/create-form', {}).done(function () { location.reload(); })
      .fail(function (xhr) { alert(fail(xhr, 'app.builder.save_failed')); });
  });
  $('.js-create-workflow').on('click', function () {
    post('/api/admin/app/' + APP.id + '/create-workflow', {}).done(function () { location.reload(); })
      .fail(function (xhr) { alert(fail(xhr, 'app.builder.save_failed')); });
  });

  // ---- ③ 流程设计（Dify 风格）/ flow canvas ----
  var NODE_META = {
    start: { icon: 'fa-play', key: 'app.builder.node.type.start', color: '#10b981' },
    approval: { icon: 'fa-user-check', key: 'app.builder.node.type.approval', color: '#155eef' },
    submit: { icon: 'fa-paper-plane', key: 'app.builder.node.type.submit', color: '#0ea5e9' },
    handle: { icon: 'fa-briefcase', key: 'app.builder.node.type.handle', color: '#f59e0b' },
    cc: { icon: 'fa-share', key: 'app.builder.node.type.cc', color: '#0ea5e9' },
    condition: { icon: 'fa-code-branch', key: 'app.builder.node.type.condition', color: '#8b5cf6' },
    router: { icon: 'fa-diagram-project', key: 'app.builder.node.type.router', color: '#8b5cf6' },
    parallel: { icon: 'fa-code-fork', key: 'app.builder.node.type.parallel', color: '#8b5cf6' },
    join: { icon: 'fa-object-group', key: 'app.builder.node.type.join', color: '#8b5cf6' },
    auto: { icon: 'fa-bolt', key: 'app.builder.node.type.auto', color: '#64748b' },
    end: { icon: 'fa-flag-checkered', key: 'app.builder.node.type.end', color: '#64748b' },
    archive: { icon: 'fa-flag-checkered', key: 'app.builder.node.type.archive', color: '#64748b' }
  };
  var ASSIGNEE_LABEL = {
    applicant: 'app.builder.node.assignee.applicant',
    department_manager_of: 'app.builder.node.assignee.manager',
    user: 'app.builder.node.assignee.user',
    role: 'app.builder.node.assignee.role',
    position: 'app.builder.node.assignee.position',
    positionLevel: 'app.builder.node.assignee.positionLevel',
    field: 'app.builder.node.assignee.field'
  };
  var COND_OPS = ['eq', 'ne', 'in', 'notIn', 'contains', 'gt', 'ge', 'lt', 'le', 'empty', 'notEmpty', 'true', 'false'];
  var NODE_W = 220, NODE_H = 58, GAP_X = 80, GAP_Y = 36, PAD = 48;
  var zoom = 1;

  function nodeByKey(key) {
    for (var i = 0; i < spec.nodes.length; i++) { if (spec.nodes[i].key === key) { return spec.nodes[i]; } }
    return null;
  }
  function nodeSubtitle(node) {
    if (node.type === 'condition') { return node.expr || ''; }
    var parts = [];
    if (node.routes && node.routes.length) { parts.push(node.routes.length + ' ' + t('app.builder.node.routesUnit')); }
    if (node.exits && node.exits.length) { parts.push(node.exits.length + ' ' + t('app.builder.node.exitsUnit')); }
    if (!parts.length && (node.type === 'approval' || node.type === 'submit' || node.type === 'handle' || node.type === 'cc')) {
      var by = (node.assignee && node.assignee.by) || 'applicant';
      parts.push(t(ASSIGNEE_LABEL[by] || by));
    }
    return parts.join(' · ');
  }
  function exitLabel(ex) {
    if (ex.name) { return ex.name; }
    if (ex.reject) { return t('app.builder.node.reject'); }
    if (ex.condition && ex.condition.result) { return ex.condition.result; }
    if (ex.condition && ex.condition.field) { return ex.condition.field + ' ' + (ex.condition.op || 'eq'); }
    return t('app.builder.node.defaultExit');
  }
  function difyNode(node) {
    var meta = NODE_META[node.type] || NODE_META.approval;
    var $n = $('<div class="dify-node">').addClass('dify-node-' + node.type).attr('data-key', node.key);
    $n.append('<span class="dify-port dify-port-in"></span><span class="dify-port dify-port-out"></span>');
    var $icon = $('<span class="dify-node-icon">').css('background', meta.color)
      .append($('<i class="fa-solid ' + meta.icon + '">'));
    var $body = $('<div class="dify-node-body">');
    $body.append($('<div class="dify-node-title">').text(node.name || t(meta.key)));
    var sub = nodeSubtitle(node);
    if (sub) { $body.append($('<div class="dify-node-sub">').text(sub)); }
    $n.append($icon).append($body);
    return $n;
  }

  function computeLayout() {
    var byKey = {};
    spec.nodes.forEach(function (n) { byKey[n.key] = n; });

    var pos = {}, edges = [], visited = {};
    var minRow = 0, maxRow = 0, maxCol = 0;

    function place(key, col, row) {
      if (!key || visited[key] || !byKey[key]) { return; }
      visited[key] = true;
      pos[key] = { col: col, row: row };
      minRow = Math.min(minRow, row);
      maxRow = Math.max(maxRow, row);
      maxCol = Math.max(maxCol, col);
      var node = byKey[key];
      if (node.type === 'end' || node.type === 'archive') { return; }
      if (node.exits && node.exits.length) {
        node.exits.forEach(function (ex, i) {
          if (!byKey[ex.target]) { return; }
          edges.push({ from: key, to: ex.target, label: exitLabel(ex) });
          place(ex.target, col + 1, row + i);
        });
        return;
      }
      if (node.type === 'condition') {
        if (node.then) { edges.push({ from: key, to: node.then, label: '是' }); place(node.then, col + 1, row - 1); }
        if (node.else) { edges.push({ from: key, to: node.else, label: '否' }); place(node.else, col + 1, row + 1); }
        return;
      }
      var idx = spec.nodes.indexOf(node);
      var next = spec.nodes[idx + 1];
      if (next) { edges.push({ from: key, to: next.key }); place(next.key, col + 1, row); }
    }

    var start = spec.nodes.filter(function (n) { return n.type === 'start'; })[0] || spec.nodes[0];
    if (start) { place(start.key, 0, 0); }

    var rowShift = -minRow;
    var W = (maxCol + 1) * (NODE_W + GAP_X) - GAP_X + PAD * 2;
    var H = (maxRow + rowShift + 1) * (NODE_H + GAP_Y) - GAP_Y + PAD * 2;

    function xy(key) {
      var p = pos[key];
      return {
        x: PAD + p.col * (NODE_W + GAP_X),
        y: PAD + (p.row + rowShift) * (NODE_H + GAP_Y)
      };
    }

    return { pos: pos, edges: edges, W: W, H: H, xy: xy };
  }

  function renderFlow() {
    var $canvas = $('#flow-canvas');
    if (!$canvas.length) { return; }
    $canvas.empty();
    if (!spec.nodes.length) { return; }

    var layout = computeLayout();
    var W = layout.W, H = layout.H;

    var paths = '';
    layout.edges.forEach(function (e) {
      if (!layout.pos[e.from] || !layout.pos[e.to]) { return; }
      var a = layout.xy(e.from), b = layout.xy(e.to);
      var x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2;
      var x2 = b.x, y2 = b.y + NODE_H / 2;
      var mx = (x1 + x2) / 2;
      paths += '<path d="M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ', ' + mx + ' ' + y2 + ', ' + x2 + ' ' + y2 + '" class="dify-edge" marker-end="url(#dify-arrow)"/>';
      if (e.label) {
        paths += '<text x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 - 6) + '" class="dify-edge-label">' + e.label + '</text>';
      }
    });
    var svg = '<svg class="dify-edges" width="' + W + '" height="' + H + '">'
      + '<defs><marker id="dify-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">'
      + '<path d="M0,0 L10,5 L0,10 z" fill="#9aa4b2"/></marker></defs>' + paths + '</svg>';

    var $inner = $('<div class="dify-inner">').css({ width: W, height: H }).append(svg);
    spec.nodes.forEach(function (n) {
      if (!layout.pos[n.key]) { return; }
      var p = layout.xy(n.key);
      $inner.append(difyNode(n).css({ left: p.x, top: p.y, width: NODE_W, height: NODE_H }));
    });

    var $wrap = $('<div class="dify-scale-wrap">').append($inner);
    var $zoom = $('<div class="dify-zoom">'
      + '<button type="button" class="dify-zoom-btn" data-zoom="out"><i class="fa-solid fa-minus"></i></button>'
      + '<span class="dify-zoom-value">100%</span>'
      + '<button type="button" class="dify-zoom-btn" data-zoom="in"><i class="fa-solid fa-plus"></i></button>'
      + '</div>');

    $canvas.append($wrap).append($zoom);

    function applyZoom() {
      $inner.css('transform', 'scale(' + zoom + ')');
      $wrap.css({ width: W * zoom, height: H * zoom });
      $zoom.find('.dify-zoom-value').text(Math.round(zoom * 100) + '%');
    }
    applyZoom();

    $zoom.on('click', '.dify-zoom-btn', function () {
      var dir = $(this).data('zoom');
      zoom = Math.min(1.6, Math.max(0.5, zoom + (dir === 'in' ? 0.1 : -0.1)));
      applyZoom();
    });
  }

  if (APP.workflowId && $('.builder-panel[data-panel="flow"].is-active').length) { renderFlow(); }

  // 节点抽屉 / node drawer
  var editingKey = null;
  var $nodeDrawer = $('#flow-node-drawer');

  function opOptions(sel) {
    return COND_OPS.map(function (o) { return '<option value="' + o + '"' + (o === sel ? ' selected' : '') + '>' + o + '</option>'; }).join('');
  }
  function assigneeOptions(sel) {
    return ['applicant', 'department_manager_of', 'user', 'role', 'position', 'positionLevel', 'field'].map(function (a) {
      return '<option value="' + a + '"' + (a === sel ? ' selected' : '') + '>' + t(ASSIGNEE_LABEL[a] || a) + '</option>';
    }).join('');
  }
  var SIGN_MODES = [
    { v: 'any', k: 'app.builder.node.sign.any' },
    { v: 'all', k: 'app.builder.node.sign.all' },
    { v: 'seq', k: 'app.builder.node.sign.seq' },
    { v: 'votes', k: 'app.builder.node.sign.votes' },
    { v: 'percent', k: 'app.builder.node.sign.percent' }
  ];
  function signOptions(sel) {
    return SIGN_MODES.map(function (m) {
      return '<option value="' + m.v + '"' + (m.v === sel ? ' selected' : '') + '>' + t(m.k) + '</option>';
    }).join('');
  }
  function parseCondValue(op, raw) {
    raw = $.trim(raw);
    if (op === 'empty' || op === 'notEmpty' || op === 'true' || op === 'false') { return undefined; }
    if (op === 'in' || op === 'notIn') { return raw === '' ? [] : raw.split(',').map(function (s) { return $.trim(s); }); }
    if (['gt', 'ge', 'lt', 'le'].indexOf(op) >= 0) { return raw === '' ? null : Number(raw); }
    return raw;
  }

  function routeRow(r) {
    r = r || {};
    var c = r.condition || {};
    var a = r.assignee || {};
    var s = r.sign || {};
    var extra = (s.mode === 'votes' || s.mode === 'percent') ? (s.votes || s.percent || '') : '';
    return $('<div class="fn-row fn-route-row">'
      + '<div class="fn-row-head"><input class="fr-name" placeholder="' + t('app.builder.node.routeName') + '" value="' + (r.name || '') + '"><button type="button" class="fr-del" title="' + t('app.builder.node.remove') + '">&times;</button></div>'
      + '<div class="fn-row-line"><input class="fr-field" placeholder="' + t('app.builder.node.field') + '" value="' + (c.field || '') + '">'
      + '<select class="fr-op">' + opOptions(c.op || 'eq') + '</select>'
      + '<input class="fr-value" placeholder="' + t('app.builder.node.value') + '" value="' + (c.value == null ? '' : c.value) + '"></div>'
      + '<div class="fn-row-line"><select class="fr-assignee">' + assigneeOptions(a.by || 'role') + '</select>'
      + '<input class="fr-assignee-value" placeholder="' + t('app.builder.node.assigneeValue') + '" value="' + (a.id || a.field || a.role || '') + '"></div>'
      + '<div class="fn-row-line"><select class="fr-sign">' + signOptions(s.mode || 'any') + '</select>'
      + '<input type="number" class="fr-sign-value" placeholder="' + t('app.builder.node.signValue') + '" value="' + extra + '" style="display:' + (extra !== '' ? 'inline-block' : 'none') + '"></div>'
      + '</div>');
  }

  function exitRow(ex) {
    ex = ex || {};
    var c = ex.condition || {};
    var act = (ex.actions && ex.actions[0]) ? ex.actions[0] : {};
    var actType = act.type || '';
    var mode = (ex.reject || c.result === 'rejected') ? 'rejected' : (c.result ? 'approved' : (c.field ? 'field' : 'default'));
    var targets = spec.nodes.map(function (n) {
      return '<option value="' + n.key + '"' + (n.key === ex.target ? ' selected' : '') + '>' + (n.name || t((NODE_META[n.type] || {}).key || n.type)) + '</option>';
    }).join('');
    return $('<div class="fn-row fn-exit-row">'
      + '<div class="fn-row-head"><input class="fe-name" placeholder="' + t('app.builder.node.exitName') + '" value="' + (ex.name || '') + '"><button type="button" class="fe-del" title="' + t('app.builder.node.remove') + '">&times;</button></div>'
      + '<div class="fn-row-line"><select class="fe-cond">'
      + '<option value="default"' + (mode === 'default' ? ' selected' : '') + '>' + t('app.builder.node.condDefault') + '</option>'
      + '<option value="approved"' + (mode === 'approved' ? ' selected' : '') + '>' + t('app.builder.node.condApproved') + '</option>'
      + '<option value="rejected"' + (mode === 'rejected' ? ' selected' : '') + '>' + t('app.builder.node.condRejected') + '</option>'
      + '<option value="field"' + (mode === 'field' ? ' selected' : '') + '>' + t('app.builder.node.condField') + '</option>'
      + '</select>'
      + '<select class="fe-target">' + targets + '</select></div>'
      + '<div class="fn-row-line fe-field-line" style="display:' + (mode === 'field' ? 'flex' : 'none') + '">'
      + '<input class="fe-field" placeholder="' + t('app.builder.node.field') + '" value="' + (c.field || '') + '">'
      + '<select class="fe-op">' + opOptions(c.op || 'eq') + '</select>'
      + '<input class="fe-value" placeholder="' + t('app.builder.node.value') + '" value="' + (c.value == null ? '' : c.value) + '"></div>'
      + '<div class="fn-row-line"><select class="fe-action">'
      + '<option value=""' + (actType === '' ? ' selected' : '') + '>' + t('app.builder.node.actionNone') + '</option>'
      + '<option value="setField"' + (actType === 'setField' ? ' selected' : '') + '>' + t('app.builder.node.actionSetField') + '</option>'
      + '<option value="notify"' + (actType === 'notify' ? ' selected' : '') + '>' + t('app.builder.node.actionNotify') + '</option>'
      + '</select>'
      + '<input class="fe-action-field" placeholder="' + t('app.builder.node.field') + '" value="' + (actType === 'setField' ? (act.field || '') : '') + '" style="display:' + (actType === 'setField' ? 'inline-block' : 'none') + '">'
      + '<input class="fe-action-value" placeholder="' + t('app.builder.node.value') + '" value="' + (actType === 'setField' && act.value != null ? act.value : '') + '" style="display:' + (actType === 'setField' ? 'inline-block' : 'none') + '"></div>'
      + '</div>');
  }

  function renderRoutes(list) {
    var $box = $('#fn-routes').empty();
    (list || []).forEach(function (r) { $box.append(routeRow(r)); });
  }
  function renderExits(list) {
    var $box = $('#fn-exits').empty();
    (list || []).forEach(function (ex) { $box.append(exitRow(ex)); });
  }
  function collectRoutes() {
    var out = [];
    $('#fn-routes .fn-route-row').each(function () {
      var $r = $(this);
      var by = $r.find('.fr-assignee').val();
      var val = $.trim($r.find('.fr-assignee-value').val());
      var assignee = { by: by };
      if (by === 'user') { assignee.id = val; }
      else if (by === 'role') { assignee.role = val; }
      else if (by === 'position' || by === 'positionLevel') { assignee.id = val; }
      else if (by === 'department_manager_of' || by === 'field') { assignee.field = val; }
      var op = $r.find('.fr-op').val();
      var route = { key: 'r_' + Date.now() + '_' + out.length, name: $.trim($r.find('.fr-name').val()), condition: { field: $.trim($r.find('.fr-field').val()), op: op, value: parseCondValue(op, $r.find('.fr-value').val()) }, assignee: assignee };
      var smode = $r.find('.fr-sign').val();
      if (smode) {
        var sign = { mode: smode };
        var extra = parseInt($r.find('.fr-sign-value').val(), 10);
        if (smode === 'votes') { sign.votes = extra || 1; }
        if (smode === 'percent') { sign.percent = extra || 100; }
        route.sign = sign;
      }
      out.push(route);
    });
    return out;
  }
  function collectExits() {
    var out = [];
    $('#fn-exits .fn-exit-row').each(function () {
      var $r = $(this);
      var cond = $r.find('.fe-cond').val();
      var ex = { key: 'e_' + Date.now() + '_' + out.length, name: $.trim($r.find('.fe-name').val()), target: $r.find('.fe-target').val() };
      if (cond === 'approved') { ex.condition = { result: 'approved' }; }
      else if (cond === 'rejected') { ex.condition = { result: 'rejected' }; ex.reject = true; }
      else if (cond === 'field') {
        var op = $r.find('.fe-op').val();
        ex.condition = { field: $.trim($r.find('.fe-field').val()), op: op, value: parseCondValue(op, $r.find('.fe-value').val()) };
      }
      var act = $r.find('.fe-action').val();
      if (act === 'setField') {
        ex.actions = [{ type: 'setField', field: $.trim($r.find('.fe-action-field').val()), value: $r.find('.fe-action-value').val() }];
      } else if (act === 'notify') {
        ex.actions = [{ type: 'notify', assignee: { by: 'applicant' } }];
      }
      out.push(ex);
    });
    return out;
  }

  $nodeDrawer.on('click', '.fn-tab', function () {
    var tab = $(this).data('tab');
    $nodeDrawer.find('.fn-tab').removeClass('is-active');
    $(this).addClass('is-active');
    $nodeDrawer.find('.fn-panel').hide();
    $nodeDrawer.find('.fn-panel[data-panel="' + tab + '"]').show();
  });
  function switchTab(tab) { $nodeDrawer.find('.fn-tab[data-tab="' + tab + '"]').trigger('click'); }

  $('#fn-route-add').on('click', function () { $('#fn-routes').append(routeRow({})); });
  $('#fn-exit-add').on('click', function () { $('#fn-exits').append(exitRow({})); });
  $nodeDrawer.on('click', '.fr-del', function () { $(this).closest('.fn-route-row').remove(); });
  $nodeDrawer.on('click', '.fe-del', function () { $(this).closest('.fn-exit-row').remove(); });
  $nodeDrawer.on('change', '.fr-sign', function () {
    $(this).closest('.fn-row-line').find('.fr-sign-value').toggle(['votes', 'percent'].indexOf($(this).val()) >= 0);
  });
  $nodeDrawer.on('change', '.fe-cond', function () {
    $(this).closest('.fn-exit-row').find('.fe-field-line').toggle($(this).val() === 'field');
  });
  $nodeDrawer.on('change', '.fe-action', function () {
    var isSet = $(this).val() === 'setField';
    $(this).closest('.fn-row-line').find('.fe-action-field, .fe-action-value').toggle(isSet);
  });

  $('#flow-canvas').on('click', '.dify-node', function () {
    var node = nodeByKey(String($(this).data('key')));
    if (!node) { return; }
    editingKey = node.key;
    $('#fn-name').val(node.name || '');
    var ty = node.type === 'end' ? 'archive' : node.type;
    if (['approval', 'submit', 'handle', 'cc', 'router', 'parallel', 'join', 'auto'].indexOf(ty) < 0) { ty = 'approval'; }
    $('#fn-type').val(ty);
    $('#fn-type').prop('disabled', node.type === 'start' || node.type === 'end' || node.type === 'archive');
    $('#fn-expr').val(node.expr || '');
    var by = (node.assignee && node.assignee.by) || 'applicant';
    $('#fn-assignee').val(by);
    $('#fn-assignee-value').val((node.assignee && (node.assignee.id || node.assignee.field || node.assignee.role)) || '');
    var signMode = (node.sign && node.sign.mode) || 'any';
    $('#fn-sign').val(signMode);
    $('#fn-sign-value').val((node.sign && (node.sign.votes || node.sign.percent)) || '').toggle(signMode === 'votes' || signMode === 'percent');
    $('#fn-needs').val(node.needs || 1);
    $('#fn-timeout').val(node.timeoutHours || 0);
    $('#fn-timeout-action').val(node.timeoutAction || 'remind');
    toggleNodeFields();
    renderRoutes(node.routes || []);
    renderExits(node.exits || []);
    switchTab('basic');
    $().showDrawer('flow-node-drawer');
  });

  function toggleNodeFields() {
    var type = $('#fn-type').val();
    var isAssignable = ['approval', 'submit', 'handle', 'cc'].indexOf(type) >= 0;
    $('.fn-assignee').toggle(isAssignable);
    $('#fn-sign-field').toggle(['approval', 'submit', 'handle'].indexOf(type) >= 0);
    $('#fn-timeout-field').toggle(['approval', 'submit', 'handle'].indexOf(type) >= 0);
    $('#fn-needs-field').toggle(type === 'join');
    $('.fn-condition').hide();
  }
  $('#fn-type').on('change', toggleNodeFields);
  $('#fn-sign').on('change', function () {
    $('#fn-sign-value').toggle(['votes', 'percent'].indexOf($(this).val()) >= 0);
  });

  // 条件取值助手：从绑定选项集里取字段可选值，避免手输 / option-value helper for condition exprs
  var optFieldsLoaded = false;
  function loadOptionFields() {
    if (optFieldsLoaded || !APP.formViewId) { return; }
    $.get('/api/admin/option/views/' + APP.formViewId + '/fields').done(function (res) {
      var html = '<option value="">' + t('app.builder.node.pickField') + '</option>';
      (res.data || []).forEach(function (f) {
        if (f.optionMode !== 'ref' || !f.optionSetCode) { return; }
        html += '<option value="' + f.fieldName + '">' + (f.fieldLabel || f.fieldName) + '</option>';
      });
      $('#fn-field').html(html);
      optFieldsLoaded = true;
    });
  }
  $('#fn-field').on('change', function () {
    var fieldName = String($(this).val());
    var html = '<option value="">' + t('app.builder.node.pickValue') + '</option>';
    $('#fn-field-value').html(html).data('field', fieldName);
    if (!fieldName || !APP.formViewId) { return; }
    $.get('/api/admin/option/field-options', { viewId: APP.formViewId, fieldName: fieldName }).done(function (res) {
      var list = ((res.data || {}).values) || [];
      list.forEach(function (v) { html += '<option value="' + v.value + '">' + v.label + '</option>'; });
      $('#fn-field-value').html(html).data('field', fieldName);
    });
  });
  $('#fn-field-value').on('change', function () {
    var value = String($(this).val());
    var field = $(this).data('field');
    if (!value || !field) { return; }
    var token = field + " == '" + value + "'";
    var $expr = $('#fn-expr');
    var cur = $.trim($expr.val());
    $expr.val(cur ? (cur + ' && ' + token) : token);
  });

  $('.js-node-save').on('click', function () {
    var node = nodeByKey(editingKey);
    if (!node) { return; }
    node.name = $.trim($('#fn-name').val());
    if (node.type !== 'start' && node.type !== 'end' && node.type !== 'archive') {
      var type = $('#fn-type').val();
      node.type = type;
      var routes = collectRoutes();
      var exits = collectExits();
      if (routes.length) {
        node.routes = routes;
        delete node.assignee;
      } else if (['approval', 'submit', 'handle', 'cc'].indexOf(type) >= 0) {
        var by = $('#fn-assignee').val();
        var rule = { by: by };
        var value = $.trim($('#fn-assignee-value').val());
        if (by === 'user') { rule.id = value; }
        else if (by === 'role') { rule.role = value; }
        else if (by === 'position' || by === 'positionLevel') { rule.id = value; }
        else if (by === 'department_manager_of' || by === 'field') { rule.field = value || 'applicant'; }
        node.assignee = rule;
        delete node.routes;
      }
      var signMode = $('#fn-sign').val();
      if (node.assignee && signMode && signMode !== 'any') {
        var sign = { mode: signMode };
        var sv = parseInt($('#fn-sign-value').val(), 10);
        if (signMode === 'votes') { sign.votes = sv || 1; }
        if (signMode === 'percent') { sign.percent = sv || 100; }
        node.sign = sign;
      } else { delete node.sign; }
      if (exits.length) { node.exits = exits; } else { delete node.exits; }
      if (type === 'join') { node.needs = parseInt($('#fn-needs').val(), 10) || 1; } else { delete node.needs; }
      var th = parseInt($('#fn-timeout').val(), 10) || 0;
      if (th > 0 && ['approval', 'submit', 'handle'].indexOf(type) >= 0) {
        node.timeoutHours = th;
        node.timeoutAction = $('#fn-timeout-action').val() || 'remind';
      } else { delete node.timeoutHours; delete node.timeoutAction; }
      delete node.expr;
    }
    $().hideDrawer('flow-node-drawer');
    renderFlow();
  });

  $('.js-node-delete').on('click', function () {
    if (!editingKey) { return; }
    spec.nodes = spec.nodes.filter(function (n) { return n.key !== editingKey; });
    spec.nodes.forEach(function (n) {
      if (n.then === editingKey) { delete n.then; }
      if (n.else === editingKey) { delete n.else; }
      if (n.exits && n.exits.length) {
        n.exits = n.exits.filter(function (ex) { return ex.target !== editingKey; });
        if (!n.exits.length) { delete n.exits; }
      }
    });
    $().hideDrawer('flow-node-drawer');
    renderFlow();
  });

  $('.js-flow-add').on('click', function () {
    var endIdx = -1;
    spec.nodes.forEach(function (n, i) { if (n.type === 'end' || n.type === 'archive') { endIdx = i; } });
    var node = {
      key: 'node_' + Date.now(),
      type: 'approval',
      name: t('app.builder.node.type.approval'),
      assignee: { by: 'applicant' }
    };
    if (endIdx >= 0) { spec.nodes.splice(endIdx, 0, node); } else { spec.nodes.push(node); }
    renderFlow();
  });

  $('.js-flow-save').on('click', function () {
    post('/api/admin/workflow/' + APP.workflowId + '/spec', { spec: spec }).done(function (res) {
      setStatus('#f-save-status', res && res.code === 200 ? 'app.builder.save_ok' : 'app.builder.save_failed', res && res.code === 200);
    }).fail(function (xhr) {
      setStatus('#f-save-status', 'app.builder.save_failed', false);
      alert(fail(xhr, 'app.builder.save_failed'));
    });
  });

  $('.js-flow-validate').on('click', function () {
    post('/api/admin/workflow/' + APP.workflowId + '/validate', { spec: spec }).done(function (res) {
      if (res && res.code === 200) {
        alert.success(t('app.builder.flow.validateOk'));
      } else {
        alert.error((res && res.message) ? res.message : t('app.builder.save_failed'));
      }
    }).fail(function (xhr) { alert(fail(xhr, 'app.builder.save_failed')); });
  });

  $('.js-flow-simulate').on('click', function () {
    $('#flow-sim-result').text('');
    if (typeof openModal === 'function') { openModal('flow-sim-modal'); } else { $('#flow-sim-modal').show(); }
  });
  $('#flow-sim-run').on('click', function () {
    var data;
    try { data = JSON.parse($('#flow-sim-data').val() || '{}'); } catch (e) { alert.error('JSON'); return; }
    post('/api/admin/workflow/' + APP.workflowId + '/simulate', { spec: spec, data: data }).done(function (res) {
      var path = (res && res.data && res.data.path) ? res.data.path : [];
      var lines = path.map(function (s, i) { return (i + 1) + '. ' + (s.name || s.key) + '  [' + s.type + ']'; });
      $('#flow-sim-result').text(lines.join('\n'));
    }).fail(function (xhr) { alert(fail(xhr, 'app.builder.save_failed')); });
  });

  $('.js-flow-report').on('click', function () {
    $('#flow-report-result').text('…');
    if (typeof openModal === 'function') { openModal('flow-report-modal'); } else { $('#flow-report-modal').show(); }
    $.get('/api/admin/workflow/' + APP.workflowId + '/report').done(function (res) {
      $('#flow-report-result').text(JSON.stringify(res && res.data ? res.data : {}, null, 2));
    });
  });

  // ---- ④ 高级设置 / advanced ----
  (function hydrateAdvanced() {
    $('[data-setting]').each(function () {
      if (spec.settings && spec.settings[$(this).data('setting')]) { $(this).prop('checked', true); }
    });
    if (spec.settings && spec.settings.opinion) {
      $('input[name="adv-opinion"][value="' + spec.settings.opinion + '"]').prop('checked', true);
    }
  })();

  $('.js-advanced-save').on('click', function () {
    var settings = {};
    $('[data-setting]').each(function () {
      if ($(this).is(':checked')) { settings[$(this).data('setting')] = true; }
    });
    settings.opinion = $('input[name="adv-opinion"]:checked').val() || 'optional';
    spec.settings = settings;
    post('/api/admin/workflow/' + APP.workflowId + '/spec', { spec: spec }).done(function (res) {
      setStatus('#a-save-status', res && res.code === 200 ? 'app.builder.save_ok' : 'app.builder.save_failed', res && res.code === 200);
    }).fail(function (xhr) {
      setStatus('#a-save-status', 'app.builder.save_failed', false);
      alert(fail(xhr, 'app.builder.save_failed'));
    });
  });

  // ---- 发布 / 预览 ----
  $('.js-builder-publish').on('click', function () {
    post('/api/admin/app/' + APP.id + '/publish', {}).done(function (res) {
      alert(res && res.code === 200 ? t('app.builder.publish_ok') : t('app.builder.publish_failed'));
    }).fail(function (xhr) { alert(fail(xhr, 'app.builder.publish_failed')); });
  });
  $('.js-builder-preview').on('click', function () {
    if (APP.formViewId) { window.open('/views/' + APP.formViewId + '/preview', '_blank'); }
    else { alert(t('app.builder.preview_unavailable')); }
  });

  // ---- 字段选项绑定 / field option binding ----
  function jsEsc(s) { return $('<div>').text(s == null ? '' : s).html(); }
  var bindSets = [];

  $('.js-app-field-bind').on('click', function () {
    if (!APP.formViewId) { return; }
    $.get('/api/admin/option/sets').done(function (res) {
      bindSets = res.data || [];
      renderAppFields();
      openModal('app-field-bind-modal');
    });
  });

  function renderAppFields() {
    $.get('/api/admin/option/views/' + APP.formViewId + '/fields').done(function (res) {
      var rows = '';
      (res.data || []).forEach(function (f) {
        var isRef = f.optionMode === 'ref';
        var opts = '<option value="">—</option>';
        bindSets.forEach(function (s) {
          opts += '<option value="' + jsEsc(s.code) + '"' + (s.code === f.optionSetCode ? ' selected' : '') + '>' + jsEsc(s.name) + ' (' + jsEsc(s.code) + ')</option>';
        });
        rows += '<tr data-id="' + f.id + '">'
          + '<td>' + jsEsc(f.fieldLabel || f.fieldName) + '</td>'
          + '<td>' + (isRef ? '<span class="opt-ns-tag">' + t('optionMgmt.fields.ref') + '</span>' : '<span class="opt-type-tag">' + t('optionMgmt.fields.inline') + ' (' + f.choiceCount + ')</span>') + '</td>'
          + '<td><select class="opt-field-set">' + opts + '</select></td>'
          + '<td class="opt-item-op">'
          + '<button class="btn secondary small js-app-ff-bind">' + t('optionMgmt.fields.bind') + '</button> '
          + (!isRef && f.choiceCount > 0 ? '<button class="btn secondary small js-app-ff-promote">' + t('optionMgmt.fields.promote') + '</button>' : '')
          + '</td></tr>';
      });
      $('#app-field-bind-body').html(rows || '<tr><td colspan="4" class="opt-empty">' + t('optionMgmt.fields.none') + '</td></tr>');
    });
  }

  $('#app-field-bind-body').on('click', '.js-app-ff-bind', function () {
    var $tr = $(this).closest('tr');
    var code = $tr.find('.opt-field-set').val();
    if (!code) { return; }
    post('/api/admin/option/fields/' + encodeURIComponent(String($tr.data('id'))) + '/bind', { optionMode: 'ref', optionSetCode: code })
      .done(renderAppFields).fail(function (xhr) { alert(fail(xhr, 'optionMgmt.err.save')); });
  });
  $('#app-field-bind-body').on('click', '.js-app-ff-promote', function () {
    post('/api/admin/option/fields/' + encodeURIComponent(String($(this).closest('tr').data('id'))) + '/promote', {})
      .done(function () { $.get('/api/admin/option/sets').done(function (res) { bindSets = res.data || []; renderAppFields(); }); })
      .fail(function (xhr) { alert(fail(xhr, 'optionMgmt.err.save')); });
  });
  $('#app-field-upgrade').on('click', function () {
    post('/api/admin/option/views/' + APP.formViewId + '/upgrade', {})
      .done(renderAppFields).fail(function (xhr) { alert(fail(xhr, 'optionMgmt.err.save')); });
  });
});
