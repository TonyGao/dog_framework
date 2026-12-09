/**
 * 组织控件（人员/部门/公司）已选值的链接抽屉 / Link drawer for selected org values.
 *
 * 点击人员/部门标签、公司标签时，不再跳转页面，而是在右侧弹出抽屉展示该对象的组织信息。
 * Clicking a user/department/company tag opens a right-side drawer with the entity's org info
 * instead of navigating away.
 */
(function (window, document) {
  'use strict';
  var $ = window.jQuery;
  if (!$) { return; }

  var DRAWER_ID = 'efEntityLinkDrawer';
  var DRAWER_WIDTH = 420;

  function t(key) { return (typeof window.t === 'function') ? window.t(key) : key; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function ensureDrawer() {
    if (document.getElementById(DRAWER_ID)) { return; }
    var html = ''
      + '<div class="ef-drawer-container" id="' + DRAWER_ID + '" style="z-index: 1200; display: none;">'
      + '  <div class="ef-drawer-mask" maskid="' + DRAWER_ID + '"></div>'
      + '  <div class="ef-drawer" style="right: -' + DRAWER_WIDTH + 'px; width: ' + DRAWER_WIDTH + 'px; max-width: 92vw;">'
      + '    <div class="ef-drawer-header">'
      + '      <div class="ef-drawer-title" data-ef-entity-title></div>'
      + '      <div tabindex="-1" role="button" aria-label="Close" class="ef-drawer-close-btn">'
      + '        <span class="ef-icon-hover"><svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-close" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter"><path d="M9.857 9.858 24 24m0 0 14.142 14.142M24 24 38.142 9.858M24 24 9.857 38.142"></path></svg></span>'
      + '      </div>'
      + '    </div>'
      + '    <div class="ef-drawer-body">'
      + '      <div class="ef-entity-link-subtitle" data-ef-entity-subtitle></div>'
      + '      <div class="ef-entity-link-fields" data-ef-entity-fields></div>'
      + '    </div>'
      + '  </div>'
      + '</div>';
    document.body.insertAdjacentHTML('beforeend', html);
  }

  function show() {
    ensureDrawer();
    var $d = $('#' + DRAWER_ID);
    if (typeof $().showDrawer === 'function') { $().showDrawer(DRAWER_ID); return; }
    $d.show();
    $d.find('.ef-drawer').stop().animate({ right: 0 }, 280);
  }

  function render(data) {
    ensureDrawer();
    var $d = $('#' + DRAWER_ID);
    $d.find('[data-ef-entity-title]').text(data.title || t('orgDetail.drawerTitle'));
    var $sub = $d.find('[data-ef-entity-subtitle]');
    if (data.subtitle) { $sub.text(data.subtitle).show(); } else { $sub.hide().text(''); }
    var html = '';
    (data.fields || []).forEach(function (f) {
      html += '<div class="ef-entity-link-row">'
        + '<span class="ef-entity-link-label">' + esc(t(f.labelKey)) + '</span>'
        + '<span class="ef-entity-link-value">' + esc(f.value) + '</span>'
        + '</div>';
    });
    $d.find('[data-ef-entity-fields]').html(html || '<div class="ef-entity-link-loading">-</div>');
  }

  function open(type, id, fields) {
    if (!type || !id) { return; }
    ensureDrawer();
    var $d = $('#' + DRAWER_ID);
    $d.find('[data-ef-entity-title]').text(t('orgDetail.drawerTitle'));
    $d.find('[data-ef-entity-subtitle]').hide().text('');
    $d.find('[data-ef-entity-fields]').html('<div class="ef-entity-link-loading">…</div>');
    show();
    var params = { type: type, id: id };
    // 只展示设计器里勾选的属性 / only the attributes picked in the designer
    if (fields && fields.length) { params.fields = fields.join(','); }
    $.get('/api/admin/org/entity-detail', params)
      .done(function (res) {
        var data = (res && res.data) || null;
        if (data) { render(data); }
      })
      .fail(function (xhr) {
        var msg = (window.apiMsg ? window.apiMsg(xhr) : t('orgDetail.notFound'));
        $d.find('[data-ef-entity-fields]').html('<div class="ef-entity-link-error">' + esc(msg) + '</div>');
      });
  }

  // 解析被点击标签对应的类型与 id / resolve type+id from the clicked tag
  function resolveTarget(el) {
    var $w = $(el).closest('.ef-form-widget[data-field-type]');
    if (!$w.length) { return null; }
    var type = $w.attr('data-field-type');
    if (type === 'user' || type === 'department') {
      var id = $(el).attr('id');
      return id ? { type: type, id: String(id) } : null;
    }
    return null;
  }

  // 范围选择器标签（公司/职务级别/岗位）的类型与 id 取自控件的隐藏域 JSON
  // Resolve a scope tag's type & id from the control's hidden JSON value.
  function resolveScopeTarget($tag) {
    var $w = $tag.closest('.ef-form-widget[data-field-type]');
    if (!$w.length) { return null; }
    var idx = $tag.parent().children('.scope-tag').index($tag);
    var raw = $w.find('input[type="hidden"]').last().val() || '';
    try {
      var arr = JSON.parse(raw);
      if (arr && arr[idx] && arr[idx].id) {
        return { type: String(arr[idx].type || $w.attr('data-field-type')), id: String(arr[idx].id) };
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function fieldsOf($w) {
    return String($w.attr('data-entity-link-fields') || '')
      .split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /**
   * 应用「超链接」属性 / apply the entity-link setting.
   * 关闭时已选值按纯文本展示（不加链接样式、不弹抽屉）。
   * When off, selected values render as plain text (no link styling, no drawer).
   */
  function refresh(root) {
    var $root = root ? (root.jquery ? root : $(root)) : $(document);
    var $widgets = $root.find('.ef-form-widget[data-field-type]');
    if ($root.is && $root.is('.ef-form-widget[data-field-type]')) { $widgets = $widgets.addBack(); }
    $widgets.each(function () {
      var $w = $(this);
      $w.toggleClass('ef-widget-no-entity-link', $w.attr('data-entity-link') !== 'true');
      // 范围选择器的标签在绘制时读取该属性，切换后重绘 / repaint scope tags
      $w.find('.ef-org-selector').each(function () {
        var inst = $(this).data('efScopeInstance');
        if (inst && typeof inst.paintTags === 'function') { inst.paintTags(); }
      });
    });
  }
  window.efRefreshEntityLink = refresh;

  // 人员/部门标签：body 委托，命中 a.ef-link 的处理先于其祖先的 .ef-…-selection-li-content
  // （后者 stopPropagation），因此必须与它们同级绑定在 body 上。
  // User/department tags: delegated on body so the handler matching a.ef-link runs before the
  // ancestor .ef-…-selection-li-content handler (which stops propagation).
  $(function () {
    $('body').on('click', '.ef-form-widget[data-field-type="user"] a.ef-link, .ef-form-widget[data-field-type="department"] a.ef-link', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if ($(this).closest('#canvas').length) { return; } // 编辑器画布内不弹抽屉 / skip inside the editor canvas
      var $w = $(this).closest('.ef-form-widget[data-field-type]');
      if ($w.attr('data-entity-link') !== 'true') { return; }
      var target = resolveTarget(this);
      if (target) { open(target.type, target.id, fieldsOf($w)); }
    });
    refresh(document);
  });

  // 范围选择器标签（公司/职务级别/岗位）：标签在 .scope-selector 上 stopPropagation，
  // 会拦截冒泡阶段，因此使用捕获阶段处理；跳过关闭图标（i）。
  // Scope tags (company / position level / position): the scope selector stops propagation, so
  // handle in the capture phase; skip the close icon (i).
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) { return; }
    if (t.tagName === 'I' && t.parentElement && t.parentElement.classList.contains('scope-tag')) { return; }
    var $tag = $(t).closest('.ef-form-widget[data-field-type] .scope-tag');
    if (!$tag.length) { return; }
    if ($(t).closest('#canvas').length) { return; }
    e.preventDefault();
    var $w = $tag.closest('.ef-form-widget[data-field-type]');
    if ($w.attr('data-entity-link') !== 'true') { return; }
    var target = resolveScopeTarget($tag);
    if (target) { open(target.type, target.id, fieldsOf($w)); }
  }, true);

  window.efOpenEntityDrawer = open;
})(window, document);
