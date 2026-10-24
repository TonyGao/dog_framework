/**
 * 应用中心（表单管理风格）/ App center (form-management style).
 */
$(function () {
  var $groups = $('#app-groups');
  var activeCat = '';

  function reload() {
    location.reload();
  }

  function post(url, data, failKey) {
    return $.ajax({ url: url, method: 'POST', contentType: 'application/json', data: JSON.stringify(data || {}) })
      .fail(function (xhr) {
        alert(window.apiMsg ? window.apiMsg(xhr) : t(failKey));
      });
  }

  // 过滤 / filter
  function showDisabled() { return $('#app-show-disabled').attr('aria-checked') === 'true'; }
  function applyFilter() {
    var q = ($('#app-search').val() || '').toLowerCase().trim();
    var showArch = showDisabled();
    $('.fc-group').each(function () {
      var $g = $(this);
      if ($g.hasClass('fc-archived') && !showArch) { $g.hide(); return; }
      var inTab = !activeCat || String($g.data('cat')) === activeCat;
      var shown = 0;
      $g.find('.fc-row, .fc-card').each(function () {
        var $r = $(this);
        var match = !q || String($r.data('name')).indexOf(q) >= 0 || String($r.data('code')).indexOf(q) >= 0;
        $r.toggle(inTab && match);
        if (inTab && match) {
          shown++;
        }
      });
      $g.toggle(inTab && shown > 0);
    });
  }

  $('#app-tabs').on('click', '.fc-tab', function () {
    $('#app-tabs .fc-tab').removeClass('is-active');
    $(this).addClass('is-active');
    activeCat = String($(this).data('cat'));
    applyFilter();
  });
  $('#app-search').on('input', applyFilter);
  $('#app-show-disabled').on('click', function () { setTimeout(applyFilter, 0); });

  // 视图模式：列表 / 卡片 / view mode: list or cards
  function setView(view) {
    $('#app-groups').toggleClass('is-card', view === 'card').toggleClass('is-list', view !== 'card');
    $('#app-view-toggle .fc-view-btn').removeClass('is-active').filter('[data-view="' + view + '"]').addClass('is-active');
    try { localStorage.setItem('app-center-view', view); } catch (e) { /* ignore */ }
  }
  $('#app-view-toggle').on('click', '.fc-view-btn', function () { setView(String($(this).data('view'))); });
  try { setView(localStorage.getItem('app-center-view') || 'list'); } catch (e) { setView('list'); }
  applyFilter();

  // 标签页横向滚动 / horizontally scrollable tabs
  function updateTabArrows() {
    var el = document.getElementById('app-tabs');
    if (!el) {
      return;
    }
    var max = el.scrollWidth - el.clientWidth;
    $('#fc-tabs-prev').toggle(el.scrollLeft > 4);
    $('#fc-tabs-next').toggle(el.scrollLeft < max - 4);
  }
  $('#fc-tabs-prev').on('click', function () {
    document.getElementById('app-tabs').scrollBy({ left: -240, behavior: 'smooth' });
  });
  $('#fc-tabs-next').on('click', function () {
    document.getElementById('app-tabs').scrollBy({ left: 240, behavior: 'smooth' });
  });
  $('#app-tabs').on('scroll', updateTabArrows);
  $(window).on('resize', updateTabArrows);
  updateTabArrows();

  $groups.on('click', '.fc-collapse', function () {
    $(this).closest('.fc-group').toggleClass('is-collapsed');
  });

  // 选择 / selection
  function updateArchiveBtn() {
    $('.js-app-archive').toggleClass('disabled', $('.fc-check:checked').length === 0);
  }
  $groups.on('change', '.fc-check', updateArchiveBtn);
  $groups.on('change', '.fc-check-all', function () {
    $(this).closest('.fc-group').find('.fc-check').prop('checked', $(this).prop('checked'));
    updateArchiveBtn();
  });

  // 停用 / disable
  $groups.on('click', '.fc-archive', function () {
    if (!confirm(t('app.center.confirmArchive'))) { return; }
    post('/api/admin/app/' + $(this).data('id') + '/archive', {}, 'app.js.archive_failed').done(function (res) {
      if (res && res.code === 200) {
        reload();
      } else {
        alert(t('app.js.archive_failed'));
      }
    });
  });
  // 启用（草稿→发布 / 停用→恢复）/ enable
  $groups.on('click', '.fc-enable', function () {
    var id = $(this).data('id');
    var status = String($(this).closest('[data-status]').data('status') || '');
    var url = status === 'archived' ? '/api/admin/app/' + id + '/restore' : '/api/admin/app/' + id + '/publish';
    post(url, {}, 'app.js.enable_failed').done(function (res) {
      if (res && res.code === 200) {
        reload();
      } else {
        alert(t('app.js.enable_failed'));
      }
    });
  });
  // 复制 / copy
  $groups.on('click', '.fc-copy', function () {
    post('/api/admin/app/' + $(this).data('id') + '/copy', {}, 'app.js.copy_failed').done(function (res) {
      if (res && res.code === 200) {
        reload();
      } else {
        alert(t('app.js.copy_failed'));
      }
    });
  });
  // 删除（仅草稿/停用）/ delete (draft/archived only)
  $groups.on('click', '.fc-delete', function () {
    if (!confirm(t('app.center.confirmDelete'))) { return; }
    post('/api/admin/app/' + $(this).data('id') + '/delete', {}, 'app.js.delete_failed').done(function (res) {
      if (res && res.code === 200) {
        reload();
      } else {
        alert(t('app.js.delete_failed'));
      }
    });
  });
  $('.js-app-archive').on('click', function () {
    var ids = $('.fc-check:checked').map(function () { return this.value; }).get();
    if (!ids.length || !confirm(t('app.center.confirmArchive'))) {
      return;
    }
    post('/api/admin/app/batch-archive', { ids: ids }, 'app.js.archive_failed').done(function (res) {
      if (res && res.code === 200) {
        reload();
      } else {
        alert(t('app.js.archive_failed'));
      }
    });
  });

  // 新建应用 / create app
  var $modal = $('#app-modal');
  $('.js-app-create').on('click', function () {
    $('#app-new-name, #app-new-code, #app-new-desc').val('');
    $('#app-new-category').val('');
    $modal.show();
  });
  $('#app-new-cancel').on('click', function () {
    $modal.hide();
  });
  $('.app-modal-mask').on('click', function (e) {
    if (e.target === this) {
      $(this).hide();
    }
  });
  $('#app-new-submit').on('click', function () {
    var name = $.trim($('#app-new-name').val());
    var code = $.trim($('#app-new-code').val());
    if (!name || !code) {
      alert(t('app.js.name_code_required'));
      return;
    }
    post('/api/admin/app/create', {
      name: name,
      code: code,
      category: $('#app-new-category').val(),
      description: $.trim($('#app-new-desc').val())
    }, 'app.js.create_failed').done(function (res) {
      if (res && res.code === 200 && res.data && res.data.id) {
        location.href = '/admin/app/design/' + res.data.id;
      } else {
        alert(t('app.js.create_failed'));
      }
    });
  });

  // 分类维护（抽屉）/ category maintenance (drawer)
  var $catDrawer = $('#app-category-drawer');
  var catList = [];

  function renderCategories() {
    var $list = $('#app-category-list').empty();
    if (!catList.length) {
      $list.append($('<div class="ef-cat-empty">').text(t('app.category.empty')));
      return;
    }
    catList.forEach(function (c) {
      var $row = $('<div class="ef-cat-row">').attr('data-id', c.id);
      $row.append($('<span class="ef-cat-grip" title="' + t('app.category.drag') + '"><i class="fa-solid fa-grip-vertical"></i></span>'));
      $row.append($('<span class="ef-cat-name">').text(c.name));
      var $actions = $('<span class="ef-cat-actions">');
      $('<button type="button" class="btn outline small js-cat-rename">').text(t('app.category.rename')).appendTo($actions);
      $('<button type="button" class="btn red small js-cat-delete">').text(t('app.category.delete')).appendTo($actions);
      $row.append($actions);
      $list.append($row);
    });
    initCatSortable();
  }

  // 拖拽排序 / drag & drop sorting
  function initCatSortable() {
    var $list = $('#app-category-list');
    if (!$.fn.sortable) {
      return;
    }
    if ($list.hasClass('ui-sortable')) {
      $list.sortable('destroy');
    }
    $list.sortable({
      handle: '.ef-cat-grip',
      axis: 'y',
      items: '> .ef-cat-row',
      placeholder: 'ef-cat-placeholder',
      update: function () {
        var ids = $list.children('.ef-cat-row').map(function () { return $(this).data('id'); }).get();
        post('/api/admin/app/categories/reorder', { ids: ids }, 'app.category.msg.failed');
      }
    });
  }

  function refreshCategories() {
    return $.get('/api/admin/app/categories').done(function (res) {
      catList = (res && res.data) || [];
      renderCategories();
    });
  }

  function addCategory() {
    var name = $.trim($('#app-category-new').val());
    if (!name) {
      alert(t('app.category.error.name_required'));
      return;
    }
    post('/api/admin/app/categories', { name: name }, 'app.category.msg.failed').done(function (res) {
      if (res && res.code === 200) {
        $('#app-category-new').val('');
        refreshCategories();
      } else {
        alert(t('app.category.msg.failed'));
      }
    });
  }

  $('.js-app-category').on('click', function () {
    refreshCategories();
    $().showDrawer('app-category-drawer');
  });

  $catDrawer.on('click', '.js-cat-done', function () {
    reload();
  });
  $catDrawer.on('click', '.js-cat-add', addCategory);
  $('#app-category-new').on('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCategory();
    }
  });

  $catDrawer.on('click', '.js-cat-rename', function () {
    var $row = $(this).closest('.ef-cat-row');
    var current = $row.find('.ef-cat-name').text();
    var name = window.prompt(t('app.category.renamePrompt'), current);
    if (name === null || !$.trim(name)) {
      return;
    }
    post('/api/admin/app/categories/' + $row.data('id') + '/rename', { name: $.trim(name) }, 'app.category.msg.failed').done(function (res) {
      if (res && res.code === 200) {
        refreshCategories();
      } else {
        alert(t('app.category.msg.failed'));
      }
    });
  });

  $catDrawer.on('click', '.js-cat-delete', function () {
    var $row = $(this).closest('.ef-cat-row');
    if (!confirm(t('app.category.confirmDelete'))) {
      return;
    }
    $.ajax({ url: '/api/admin/app/categories/' + $row.data('id'), method: 'DELETE' })
      .done(function (res) {
        if (res && res.code === 200) {
          refreshCategories();
        } else {
          alert(t('app.category.msg.failed'));
        }
      })
      .fail(function (xhr) {
        alert(window.apiMsg ? window.apiMsg(xhr) : t('app.category.msg.failed'));
      });
  });
});
