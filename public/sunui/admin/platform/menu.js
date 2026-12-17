$(document).ready(async function () {
  /**
   * 选中的菜单，数据形式为对象数组
   * 对象内存储id, name
   */
  let choseMenus = [];

  const emptyRightHtml = $('.right-content').html();
  const treeUrl = $('#leftTree').attr('data-menu-tree-url') || '/api/admin/platform/menu/tree';
  const sidebarUrl = $('#leftTree').attr('data-menu-sidebar-url') || '/api/admin/platform/menu/sidebar';

  // 菜单拖拽排序自动保存 / persist menu tree after drag & drop
  const reorderUrl = $('#leftTree').attr('data-menu-reorder-url') || '/api/admin/platform/menu/reorder';
  const reorderToken = $('#leftTree').attr('data-menu-reorder-token') || '';

  /** 读取当前 DOM 菜单树（根菜单的子节点）/ read the current menu tree below the root */
  function collectMenuTree() {
    var seen = {};
    function walk($ol) {
      var nodes = [];
      $ol.children('li').each(function () {
        var $li = $(this);
        var $content = $li.children('.item-content').first();
        var id = String($content.find('.tree-text-content').first().attr('id') || '');
        if (!id || seen[id]) { return; }
        seen[id] = true;
        var $sub = $li.children('ol.sub-tree-content').first();
        nodes.push({ id: id, children: $sub.length ? walk($sub) : [] });
      });
      return nodes;
    }
    var $root = $('.ol-left-tree').children('li').first();
    var $sub = $root.children('ol.sub-tree-content').first();
    return $sub.length ? walk($sub) : [];
  }

  let lastTreeJson = JSON.stringify(collectMenuTree());
  let saving = false;
  let pendingSave = false;
  let saveTimer = null;

  function saveMenuOrder() {
    var tree = collectMenuTree();
    var json = JSON.stringify(tree);
    if (json === lastTreeJson) { return; }
    if (saving) { pendingSave = true; return; }
    saving = true;
    $.ajax({
      url: reorderUrl,
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      headers: { 'X-CSRF-Token': reorderToken },
      data: JSON.stringify({ tree: tree })
    }).done(function (res) {
      if (res && res.ok) {
        lastTreeJson = json;
        $.alert.success(t('menuJs.js5'));
        scheduleMenuUiRefresh();
      } else {
        $.alert.error(t('menuJs.js6'));
        window.setTimeout(function () { window.location.reload(); }, 1500);
      }
    }).fail(function () {
      $.alert.error(t('menuJs.js6'));
      window.setTimeout(function () { window.location.reload(); }, 1500);
    }).always(function () {
      saving = false;
      if (pendingSave) {
        pendingSave = false;
        saveMenuOrder();
      }
    });
  }

  function scheduleMenuSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveMenuOrder, 120);
  }

  /**
   * 记录当前展开的菜单节点，局部刷新后恢复展开状态
   * Remember expanded menu nodes so a partial refresh keeps them open.
   */
  function collectOpenMenuIds() {
    var open = {};
    $('.department-tree-wrapper li').each(function () {
      var $li = $(this);
      var $sub = $li.children('ol.sub-tree-content').first();
      if (!$sub.length || $sub.css('display') === 'none') { return; }
      var id = String($li.children('.item-content').find('.tree-text-content').first().attr('id') || '');
      if (id) { open[id] = true; }
    });
    return open;
  }

  function restoreOpenMenuIds(open) {
    Object.keys(open).forEach(function (id) {
      var $li = $('.department-tree-wrapper .tree-text-content')
        .filter(function () { return String($(this).attr('id')) === id; })
        .closest('li');
      if (!$li.length) { return; }
      $li.children('.tree-indent').show();
      $li.children('ol.sub-tree-content').show();
      $li.children('.item-content').find('.arrow-icon i')
        .removeClass('fa-caret-right').addClass('fa-caret-down');
    });
  }

  let refreshingTree = false;
  let pendingTreeRefresh = false;

  /**
   * 通过局部 AJAX 请求刷新左侧菜单树（SSE 通知或菜单保存后调用）
   * Refresh the left menu tree partially (triggered by SSE or after saving a menu).
   */
  function refreshMenuTree() {
    if (refreshingTree) { pendingTreeRefresh = true; return; }
    refreshingTree = true;
    var openIds = collectOpenMenuIds();
    $.ajax({ url: treeUrl, method: 'GET', dataType: 'html', cache: false })
      .done(function (html) {
        $('.department-tree-wrapper').html(html);
        choseMenus = [];
        restoreOpenMenuIds(openIds);
        initMenuSortable();
        lastTreeJson = JSON.stringify(collectMenuTree());
      })
      .fail(function () {
        $.alert.error(t('menuJs.js9'));
      })
      .always(function () {
        refreshingTree = false;
        if (pendingTreeRefresh) {
          pendingTreeRefresh = false;
          refreshMenuTree();
        }
      });
  }

  let refreshingSidebar = false;
  let pendingSidebarRefresh = false;

  /**
   * 局部刷新系统左侧导航（静态菜单），保留用户折叠状态与当前菜单高亮
   * Refresh the system left sidebar partially, keeping collapse state and active highlight.
   */
  function refreshSidebar() {
    var $content = $('.app-side-menu.system-menu .side-menu-content').first();
    if (!$content.length) { return; }
    if (refreshingSidebar) { pendingSidebarRefresh = true; return; }
    refreshingSidebar = true;

    var collapsed = [];
    $content.children('.parent-menu').each(function (index) {
      var $sub = $(this).children('.sub-menu-content').first();
      if ($sub.length && $sub.css('display') === 'none') { collapsed.push(index); }
    });

    $.ajax({
      url: sidebarUrl,
      data: { uri: window.location.pathname },
      method: 'GET',
      dataType: 'html',
      cache: false
    }).done(function (html) {
      var $new = $('<div>').html(html);
      var inner = $new.find('.side-menu-content').first().html();
      if (!inner) { return; }
      $content.html(inner);
      $content.children('.parent-menu').each(function (index) {
        if (collapsed.indexOf(index) === -1) { return; }
        $(this).children('.sub-menu-content').hide();
        $(this).find('.link-text i')
          .removeClass('fa-chevron-down').addClass('fa-chevron-up');
      });
      var currentPath = window.location.pathname.replace(/\/+$/, '');
      $content.find('.item-menu-content.link').each(function () {
        var href = ($(this).attr('href') || '').replace(/\/+$/, '');
        if (href && href !== '#' && href === currentPath) { $(this).addClass('current'); }
      });
    }).always(function () {
      refreshingSidebar = false;
      if (pendingSidebarRefresh) {
        pendingSidebarRefresh = false;
        refreshSidebar();
      }
    });
  }

  let refreshUiTimer = null;
  /** 同时刷新左侧菜单树与系统侧边导航（合并短时间内的多次触发） */
  function scheduleMenuUiRefresh() {
    window.clearTimeout(refreshUiTimer);
    refreshUiTimer = window.setTimeout(function () {
      refreshMenuTree();
      refreshSidebar();
    }, 80);
  }

  /** 初始化菜单树拖拽 / initialize sortable on the current tree (re-run after refresh) */
  function initMenuSortable() {
    $(".sub-tree-content").sortable({
      connectWith: ".sub-tree-content", // 允许在树之间拖动
      handle: ".ef-group-filed-handler-wrapper", // 限定只能通过handle拖动
      placeholder: "sortable-placeholder", // 拖动时显示的占位符
      tolerance: "pointer", // 以鼠标指针为准
      items: "> li", // 只允许拖动直接子元素li
      start: function (event, ui) {
        // 获取最近的祖先级 .sub-tree-content 的宽度
        var parentWidth = ui.item.closest('.sub-tree-content').width();
        ui.placeholder.css({
          'min-width': parentWidth,
          'min-height': '20px'
        });
        // 同样应用到被拖动的项上
        ui.item.css('min-width', parentWidth);

        ui.item.addClass("dragging");
        $(".sortable-placeholder").css({
          "height": ui.helper.outerHeight() // 占位符的高度与拖动项一致
        });
      },
      stop: function (event, ui) {
        ui.item.removeClass("dragging");
        scheduleMenuSave();
      },
      update: function (event, ui) {
        scheduleMenuSave();
      },
      receive: function (event, ui) {
        scheduleMenuSave();
      }
    }).disableSelection();
  }

  initMenuSortable();

  // SSE：监听菜单变更并局部刷新左侧菜单树 / subscribe to menu updates via Mercure (SSE)
  if (window.EF && window.EF.Mercure && window.top === window.self) {
    window.EF.Mercure.subscribe('/menu');
    window.EF.Mercure.on('menu-updated', function () {
      scheduleMenuUiRefresh();
    });
  }

  // 新建/编辑菜单表单：AJAX 提交，成功后局部刷新左侧菜单（不整页刷新）
  // Create/edit menu forms: submit via AJAX and refresh the left tree partially.
  $(document).on('submit', '.right-content form', function (e) {
    e.preventDefault();
    var $form = $(this);
    $.ajax({
      url: $form.attr('action') || window.location.href,
      method: 'POST',
      data: $form.serialize(),
      dataType: 'json',
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    }).done(function (res) {
      if (res && res.ok) {
        $.alert.success(t('menuJs.js7'));
        $('.right-content').html(emptyRightHtml);
        scheduleMenuUiRefresh();
      } else if (res && res.html) {
        $('.right-content').html(res.html);
      }
    }).fail(function (xhr) {
      var res = xhr.responseJSON;
      if (res && res.html) {
        $('.right-content').html(res.html);
      } else {
        $.alert.error(t('menuJs.js8'));
      }
    });
  });

  // 「返回」按钮：清空右侧表单回到空状态 / back button clears the right panel
  $(document).on('click', '.js-menu-form-cancel', function (e) {
    e.preventDefault();
    $('.right-content').html(emptyRightHtml);
  });

  $('.menu-title-button').on("click", function (e) {
    e.stopPropagation();
    let titleMenuId = $(this).attr('titleMenuId');
    $("#" + titleMenuId).show();
  });

  $("body").on("click", ".sub-tree-content .node-name", function (e) {
    $(this).siblings(".org-icon").find(".ef-checkbox").trigger("click");
  })

  // 监听复选框的状态更改
  $("body").on("change", ".ef-checkbox-target", function () {
    const $checkbox = $(this);
    const $nodeName = $checkbox.closest(".item-original").find(".tree-text-content");
    const menuId = $nodeName.attr('id');
    const menuName = $nodeName.text();

    // 根据复选框状态来添加或移除菜单信息
    if ($checkbox.is(':checked')) {
        // 添加选中的菜单信息
        choseMenus.push({ id: menuId, name: menuName });
    } else {
        // 移除取消选中的菜单信息
        choseMenus = choseMenus.filter(menu => menu.id !== menuId);
    }
  });

  const route = new Route();
  let menu = await route.generate("platform_menu_new_cache");
  $("#create").on("click", function() {
    $.ajax({
      url: menu.path,
      type: menu.methods[0],
      async: false,
      dataType: "html",
      success: function(data) {
        $(".right-content").html(data);
      }
    })
  })

  $("#modify").on("click", async function() {
    if (choseMenus.length === 0) {
      $.alert.warning(t('menuJs.js2'), { title: t('menuJs.js3') });
      return;
    }
    if (choseMenus.length > 1) {
      $.alert.warning(t('menuJs.js4'), { title: t('menuJs.js3') });
      return;
    }
    const menuId = choseMenus[0].id;
    const editRoute = await route.generate("platform_menu_edit", { id: menuId });
    $.ajax({
      url: editRoute.path,
      type: editRoute.methods[0],
      async: false,
      dataType: "html",
      success: function(data) {
        $(".right-content").html(data);
      }
    })
  })
});
