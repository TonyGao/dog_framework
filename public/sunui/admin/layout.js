$(document).ready(async function () {
  $(".hPerson-avatar-box").on("click", function () {
    $(".dropdown-menu.hidden").toggle("slow", "swing");
  });

  // 事件委托：菜单 SSE 局部刷新后新渲染的侧边菜单仍可展开/折叠
  // Delegated so sidebar items still toggle after an SSE partial refresh.
  $(document).on("click", ".app-side-menu .parent-menu .scroll-item", function (event) {
    $(this).next().toggle("fast");
    var icon = $(this).find('.link-text i');
    icon.toggleClass(function() {
      if (icon.hasClass("fa-chevron-down")) {
        icon.removeClass("fa-chevron-down");
        return "fa-chevron-up";
      } else {
        icon.removeClass("fa-chevron-up");
        return "fa-chevron-down";
      }
    })
  })

  $('#toggle-header-button').on('click', async function() {
    let isShrunk = $('.app-header').hasClass('shrunk');
    document.cookie = "headerState=" + (isShrunk ? 'expanded' : 'shrunk') + "; path=/";
    $('.admin-logo').toggleClass('shrunk');
    $('.logo-image').toggleClass('shrunk');
    $('.hPerson-avatar-box').toggleClass('shrunk');
    $('.module-icon-container').toggleClass('shrunk');
    $('.hPerson-avatar').toggle();
    $('.app-header').toggleClass('shrunk');
  });

  const $adminAside = $('.admin-aside-outer'); // 获取 admin-aside-outer 容器
  const $toggleBtn = $('.system-menu-toggle-btn');   // 获取折叠/展开按钮

  // 侧栏整体收起/展开：localStorage 持久化（系统菜单与编辑器「组件库」分别记忆）
  // overall sidebar collapse: persisted in localStorage (system menu vs editor palette separately)
  var SIDE_KEY = (window.self !== window.top) ? 'ef_side_menu_palette' : 'ef_side_menu_sys';

  function applySideCollapsed(collapsed) {
    var $resizer = $('.app-side-menu .side-menu-resizer');
    if (collapsed) {
      $('.admin-aside-outer').hide();
      $('.app-side-menu').addClass('collapsed');
      $('.app-side-menu-scroll-btn').css('display', 'flex');
      $resizer.css('display', 'none');
    } else {
      $('.admin-aside-outer').show();
      $('.app-side-menu').removeClass('collapsed');
      $('.app-side-menu-scroll-btn').hide();
      $resizer.css('display', '');
      // 展开后让编辑器恢复其保存的侧栏宽度 / re-apply the editor sidebar width after expanding
      if (typeof window.efRestoreEditorSideWidth === 'function') {
        window.efRestoreEditorSideWidth();
      }
    }
  }

  // 恢复保存的收起/展开状态 / restore saved state
  var savedSide = null;
  try { savedSide = localStorage.getItem(SIDE_KEY); } catch (e) { savedSide = null; }
  if (savedSide) { applySideCollapsed(savedSide === 'shrunk'); }

  $toggleBtn.on('click', function () {
    applySideCollapsed(true);
    try { localStorage.setItem(SIDE_KEY, 'shrunk'); } catch (e) {}
    document.cookie = "sideMenuState=shrunk; path=/";
  });

  $(".app-side-menu-scroll-btn").on("click", function () {
    applySideCollapsed(false);
    try { localStorage.setItem(SIDE_KEY, 'expanded'); } catch (e) {}
    document.cookie = "sideMenuState=expanded; path=/";
  })

  // 当前菜单项激活（JS 兜底：兼容尾部斜杠差异）
  const currentPath = window.location.pathname.replace(/\/+$/, '');
  $('.item-menu-content.link').each(function () {
    const href = ($(this).attr('href') || '').replace(/\/+$/, '');
    if (href && href !== '#' && href === currentPath) {
      $(this).addClass('current');
    }
  });

  // 首页默认展开所有菜单
  if (currentPath === '/admin/index') {
    $('.parent-menu .sub-menu-content').show();
    $('.parent-menu .link-text i.fa-chevron-down').removeClass('fa-chevron-down').addClass('fa-chevron-up');
  }

  // 系统菜单右缘拖拽调整宽度（localStorage 记忆，pointer capture 防中断）
  // system menu width resizer (pointer capture so the drag never sticks)
  (function initSystemMenuResizer() {
    var resizer = document.getElementById('system-menu-resizer');
    if (!resizer) return;
    var $menu = $('.app-side-menu.system-menu');
    var aside = document.querySelector('.app-side-menu.system-menu .admin-aside-outer');
    var sideTwo = document.querySelector('.app-side-menu.system-menu .side-menu-two');
    var KEY = 'ef_system_menu_width';
    var MIN = 160, MAX = 600;

    function clamp(w) { return Math.max(MIN, Math.min(MAX, Math.round(w))); }
    function apply(w) {
      w = clamp(w);
      if (aside) aside.style.width = w + 'px';
      if (sideTwo) sideTwo.style.width = w + 'px';
      return w;
    }

    var saved = parseInt(localStorage.getItem(KEY) || '', 10);
    if (saved >= MIN && saved <= MAX) { apply(saved); }

    var dragging = false, startX = 0, startW = 240;
    resizer.addEventListener('pointerdown', function (e) {
      dragging = true;
      startX = e.clientX;
      startW = aside ? aside.offsetWidth : 240;
      $menu.addClass('resizing');
      resizer.classList.add('dragging');
      try { resizer.setPointerCapture(e.pointerId); } catch (err) {}
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    });
    resizer.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      apply(startW + (e.clientX - startX));
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      $menu.removeClass('resizing');
      resizer.classList.remove('dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      try { localStorage.setItem(KEY, String(aside ? aside.offsetWidth : 240)); } catch (err) {}
    }
    resizer.addEventListener('pointerup', endDrag);
    resizer.addEventListener('pointercancel', endDrag);
  })();
})

