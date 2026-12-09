$(document).ready(function () {
  function getUserInfoFromNode(node) {
    return {
      name: node.attr('data-name') || (node.text() || '').trim(),
      employeeNo: node.attr('data-employee-no') || '',
      department: node.attr('data-department') || '',
      position: node.attr('data-position') || '',
      company: node.attr('data-company') || '',
      email: node.attr('data-email') || '',
      mobile: node.attr('data-mobile') || '',
    };
  }

  function renderUserInfo(modal, info) {
    modal.find('[data-user-placeholder]').hide();
    modal.find('[data-user-detail]').show();
    modal.find('[data-user-field="name"]').text(info.name || '');
    modal.find('[data-user-field="employeeNo"]').text(info.employeeNo || '');
    modal.find('[data-user-field="department"]').text(info.department || '');
    modal.find('[data-user-field="position"]').text(info.position || '');
    modal.find('[data-user-field="company"]').text(info.company || '');
    modal.find('[data-user-field="email"]').text(info.email || '');
    modal.find('[data-user-field="mobile"]').text(info.mobile || '');
  }

  function renderUserPlaceholder(modal) {
    modal.find('[data-user-detail]').hide();
    modal.find('[data-user-placeholder]').show();
  }

  function hydrateRightPanel(modal, userInput) {
    var selectedId = userInput
      .find('.ef-user-selection-span ul a.ef-link')
      .first()
      .attr('id');

    if (!selectedId) {
      renderUserPlaceholder(modal);
      return;
    }

    var selectedNode = modal
      .find('.user-tree-wrapper .org-text-content.user[type="user"][id="' + selectedId + '"]')
      .first();

    if (!selectedNode.length) {
      renderUserPlaceholder(modal);
      return;
    }

    renderUserInfo(modal, getUserInfoFromNode(selectedNode));
  }

  function updateDetailBySelection(line) {
    var modal = line.closest('.ef-modal-container');
    var content = line.find('.org-text-content.user[type="user"]').first();
    if (!content.length) {
      return;
    }
    renderUserInfo(modal, getUserInfoFromNode(content));
  }

  /**
   * 选择弹窗层级：必须高于宿主容器，否则会被「显示条件」抽屉（z-index 1210）盖住。
   * Modal stacking: keep the modal above its host container (the condition drawer sits at 1210).
   */
  function modalZIndex($host) {
    var z = 1001;
    try {
      $host.parents().each(function () {
        var v = parseInt($(this).css('z-index'), 10);
        if (!isNaN(v) && v >= 1000 && v + 10 > z) { z = v + 10; }
      });
    } catch (e) { /* ignore */ }
    return z;
  }

  function syncUserPopupSize(userInput, contentId) {
    var popup = $('#' + contentId);
    if (popup.length === 0) {
      return;
    }
    popup.css({
      width: userInput.outerWidth(),
      minWidth: userInput.outerWidth(),
    });
  }

  $('body').on('click', '.ef-user-view-search', function () {
    $(this).find('input:first').focus();
  });

  var userVar = 'v' + Math.random();
  window[userVar] = '';

  var flag = true;
  $('body').on('compositionstart', '.ef-user-view-input', function () {
    flag = false;
  });

  $('body').on('compositionend', '.ef-user-view-input', function () {
    flag = true;
  });

  // ===== 多选人员：一键清空已选 / multiple-select users: clear-all =====
  function userClearLabel() {
    return (typeof window.t === 'function') ? window.t('formControl.clearUsers') : 'Clear users';
  }

  // 为多选人员控件追加“清空已选”按钮（放大镜左侧）/ append the clear-all button (left of the magnifier)
  function ensureUserClearAll($ctrl) {
    if (!$ctrl || !$ctrl.length) { return; }
    var mode = $ctrl.find('.ef-user-view-input').attr('mode') || 'single';
    var $btn = $ctrl.children('.ef-user-view-clear-btn');
    // 多选时给控件留出右侧图标区，标签不会压到图标 / reserve the right icon gutter in multiple mode
    $ctrl.toggleClass('is-multiple', mode === 'multiple');
    if (mode !== 'multiple') { $btn.remove(); return; }
    if (!$btn.length) {
      var label = userClearLabel();
      $btn = $('<span class="ef-user-view-suffix ef-user-view-clear-btn" role="button" tabindex="-1"></span>')
        .attr({ title: label, 'aria-label': label })
        .append('<span class="ef-user-view-icon"><i class="fa-solid fa-circle-xmark"></i></span>');
      var $anchor = $ctrl.children('.ef-user-view-suffix.show-user-modal').first();
      if ($anchor.length) { $btn.insertBefore($anchor); } else { $ctrl.append($btn); }
      $btn = $ctrl.children('.ef-user-view-clear-btn');
    }
    refreshUserClearAll($ctrl);
  }

  // 有已选项时才显示 / show only when something is selected
  function refreshUserClearAll($ctrl) {
    var $btn = $ctrl.children('.ef-user-view-clear-btn');
    if (!$btn.length) { return; }
    $btn.toggleClass('is-visible', $ctrl.find('.ef-user-selection-span ul li').length > 0);
  }

  function clearUserSelection($ctrl) {
    if (!$ctrl || !$ctrl.length) { return; }
    var $input = $ctrl.find('.ef-user-view-input');
    var mode = $input.attr('mode') || 'single';
    $ctrl.find('.ef-user-selection-span ul').empty();
    $input.attr('chose', 'false').val('').show();
    $ctrl.attr('chosen', 'false');
    // 提交值：多选为 []，单选为空串 / submit value: [] for multiple, '' for single
    var $hidden = $ctrl.find('input[type="hidden"]')
      .add($ctrl.closest('.ef-deparment-element').children('input[type="hidden"]'));
    $hidden.each(function () { $(this).val(mode === 'multiple' ? '[]' : '').trigger('change'); });
    refreshUserClearAll($ctrl);
  }

  function setupUserClearAll($ctrl) {
    if (!$ctrl || !$ctrl.length) { return; }
    ensureUserClearAll($ctrl);
    var input = $ctrl.find('.ef-user-view-input')[0];
    if (input && !$ctrl.data('efUserClearModeObs')) {
      $ctrl.data('efUserClearModeObs', true);
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(function () { ensureUserClearAll($ctrl); }).observe(input, { attributes: true, attributeFilter: ['mode'] });
      }
    }
    var ul = $ctrl.find('.ef-user-selection-span ul')[0];
    if (ul && !$ctrl.data('efUserClearUlObs')) {
      $ctrl.data('efUserClearUlObs', true);
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(function () { refreshUserClearAll($ctrl); }).observe(ul, { childList: true, subtree: true });
      }
    }
  }

  function setupAllUserClearAll() {
    $('.ef-user-view-single.ef-user').each(function () { setupUserClearAll($(this)); });
  }
  window.efSetupUserClearAll = setupAllUserClearAll;

  $('body').on('click', '.ef-user-view-clear-btn', function (event) {
    event.preventDefault();
    event.stopPropagation();
    clearUserSelection($(this).closest('.ef-user-view-single'));
  });

  // Search dropdown
  $('body').on(
    'input change',
    '.ef-user-view-input',
    _.debounce(function () {
      if (flag) {
        var v = $(this).val();
        var userInput;
        var contentId;
        if (window[userVar] != v && v != '') {
          var mode = $(this).attr('mode');
          userInput = $(this).parents('.ef-user-view-single.ef-user');
          contentId = userInput.attr('contentid');
          var companyId = userInput.attr('data-company-id');
          var searchUrl = userInput.attr('data-search-url') || '/api/admin/org/user/searchByKey';

          window[userVar] = v;
          var payload = { key: $(this).val() };
          if (companyId) {
            payload.companyId = companyId;
          }
          // 可选范围限制 / optional scope restriction
          var scope = userInput.attr('data-scope');
          if (scope) { payload.scope = scope; }

          $.ajax({
            url: searchUrl,
            method: 'POST',
            dataType: 'json',
            data: JSON.stringify(payload),
            success: function (response) {
              var data = response.data;
              if (Array.isArray(data) && data.length !== 0) {
                var height = userInput.outerHeight();
                var top = userInput.position().top + height + 6;
                var left = userInput.position().left;
                var selectionUl = userInput.children().find('.ef-user-selection-span ul');

                syncUserPopupSize(userInput, contentId);
                $('#' + contentId).css({ left: left, top: top });
                $('.ef-trigger-popup.ef-trigger-position-bl').hide();
                var liHtml = '';

                var selectionIds = [];
                if (mode === 'multiple') {
                  selectionUl.find('a').each(function () {
                    selectionIds.push($(this).attr('id'));
                  });
                }

                var num = 0;
                $.each(data, function (idx, item) {
                  var randomId = item.id;
                  if (!selectionIds.includes(randomId.toString())) {
                    liHtml += '<li id="' + randomId + '" class="ef-user-option"><span class="ef-user-option-content">' + item.displayName + '</span></li>';
                    num += 1;
                  }
                });

                if (liHtml !== '') {
                  $('#' + contentId + ' .ef-user-dropdown-list').html(liHtml);
                  $('#' + contentId).show();
                  // 渲染后按内容调整宽度与位置 / fit & position after rendering
                  clampUserPopup(document.getElementById(contentId));
                }

                $('.ef-user-option').not('.selected').on('click', function () {
                  userInput.attr('chosen', 'true');
                  var id = $(this).attr('id');
                  var content = $(this).children('.ef-user-option-content').text();
                  var template = '<li class="ef-user-selection-li">' +
                    '<div class="ef-user-selection-li-content">' +
                    '<a href="link" class="ef-link" id="' + id + '">' + content + '</a>' +
                    '<i class="fa-solid fa-xmark close-chose-user"></i>' +
                    '</div></li>';

                  if (mode === 'single') {
                    selectionUl.html(template);
                    $('#' + contentId).hide();
                    var input = $('[contentId="' + contentId + '"]').find(
                      '.ef-user-selection-container input.ef-user-view-input'
                    );
                    input.attr('chose', 'true');
                    input.val('');
                    input.hide();
                    var inputSubmit = input.siblings('input[type="hidden"]');
                    inputSubmit.val(id);
                  }

                  if (mode === 'multiple') {
                    selectionUl.append(template);
                    var liHeight = selectionUl.find('li').last().outerHeight() + 6;
                    var currentTop = parseFloat($('#' + contentId).css('top'), 10);
                    $('#' + contentId).css('top', currentTop + liHeight);
                    $(this).addClass('selected');
                    $(this).off();
                    if (num === 1) {
                      $('#' + contentId).hide();
                    }
                    updateMultiUserHiddenInput(userInput);
                  }

                  refreshSelectionHover();
                });
              }
            },
          });
        }

        if (v === '') {
          $('#' + contentId).hide();
        }
        if (v === '') {
          window[userVar] = '';
        }
      }
    }, 200)
  );

  // Hide dropdown on outside click
  $(document).on('click', function (event) {
    if (
      $(event.target).closest('.ef-trigger-popup-wrapper, .ef-select-view-single').length > 0 ||
      $(event.target).children().find('.ef-user-selection-li-content').length > 0
    ) {
      var input = $('.ef-user-view-input');
      if (input.length > 0) {
        $.each(input, function (idx, ele) {
          if ($(ele).attr('chose') == 'true') {
            $(ele).hide();
          }
        });
      }
      input.val('');
    }
  });

  // 关闭按钮始终可见（与公司控件一致），不再依赖 hover 显示。
  // The close button is always visible (match the company control); no hover gating.
  function refreshSelectionHover() {}

  function updateMultiUserHiddenInput(userInput) {
    var hiddenInput = userInput.closest('.ef-deparment-element').find('> input[type="hidden"]');
    if (!hiddenInput.length) return;
    var ids = [];
    userInput.find('.ef-user-selection-span a').each(function () {
      ids.push($(this).attr('id'));
    });
    hiddenInput.val(JSON.stringify(ids));
  }

  refreshSelectionHover();

  // Delete selected item
  $('body').on('click', '.close-chose-user', function (event) {
    event.stopPropagation();
    var $li = $(this).parents('.ef-user-selection-li');
    var userInput = $(this).closest('.ef-user');
    var mode = userInput.find('.ef-user-view-input').attr('mode');
    if (mode === 'single') {
      var input = $(this).parents('.ef-user-selection-container').find('input.ef-user-view-input');
      input.attr('chose', 'false');
      input.show();
      input.focus();
      input.siblings('input[type="hidden"]').val('');
    }
    $li.remove();
    if (mode === 'multiple') {
      updateMultiUserHiddenInput(userInput);
    }
  });

  // Click on selected item to re-show input
  $('body').on('click', '.ef-user-selection-li-content', function (event) {
    event.stopPropagation();
    var input = $(this).parents('.ef-user-selection-container').find('input.ef-user-view-input');
    input.show().focus();
  });

  // Tree arrow toggle 由 tree.js 统一处理（.common-tree-wrapper .arrow-icon）。
  // 这里不再重复绑定，避免与 tree.js 同时 toggle 导致“点开无反应”。
  // The arrow toggle is handled globally by tree.js; do not bind it here (double-toggle cancels out).

  /** 读取行对应的用户信息 / user info of a tree line */
  function userInfoOfLine($line) {
    var $c = $line.find('.org-text-content.user[type="user"]').first();
    if (!$c.length) { return null; }
    return {
      id: $c.attr('id'),
      name: $c.attr('data-name') || $c.text().trim(),
      department: $c.attr('data-department') || '',
      employeeNo: $c.attr('data-employee-no') || ''
    };
  }

  function pickedOfButton($btn) {
    var picked = [];
    try { picked = JSON.parse($btn.attr('data-picked') || '[]'); } catch (e) { picked = []; }
    return Array.isArray(picked) ? picked : [];
  }

  /** 多选模式下：切换某人的选中状态 / toggle a user in multiple mode */
  function toggleUserPick($line, $btn) {
    var info = userInfoOfLine($line);
    if (!info || !info.id) { return; }
    var picked = pickedOfButton($btn);
    var idx = -1;
    picked.forEach(function (p, i) { if (p && String(p.id) === String(info.id)) { idx = i; } });
    if (idx === -1) { picked.push(info); } else { picked.splice(idx, 1); }
    $btn.attr('data-picked', JSON.stringify(picked));
    $line.find('.ef-radio').first().toggleClass('ef-radio-checked', idx === -1);
    updateDetailBySelection($line);
  }

  // 多选模式：捕获阶段处理（radio.js 在冒泡阶段会 stopPropagation，必须抢在它前面）
  // Multiple mode must be handled in the capture phase: radio.js stops propagation on bubble.
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) { return; }
    var line = t.closest('.user-tree-wrapper .user-select-line');
    if (!line) { return; }
    var modal = line.closest('.ef-modal');
    var btn = modal ? modal.querySelector('.confirmUser[type="button"]') : null;
    if (!btn || btn.getAttribute('mode') !== 'multiple') { return; }
    e.preventDefault();
    e.stopPropagation();
    toggleUserPick($(line), $(btn));
  }, true);

  // Tree line click => trigger radio
  $('body').on('click', '.user-tree-wrapper .user-select-line', function (e) {
    var $btn = $(this).parents('.ef-modal').find('.confirmUser[type="button"]');
    if ($btn.attr('mode') === 'multiple') {
      e.preventDefault();
      e.stopPropagation();
      toggleUserPick($(this), $btn);
      return;
    }
    $(this).children('.ef-radio').trigger('click');
  });

  // Radio click => select user
  $('body').on('click', '.user-tree-wrapper .ef-radio', function (event) {
    var $btn0 = $(this).parents('.ef-modal').find('.confirmUser[type="button"]');
    if ($btn0.attr('mode') === 'multiple') {
      event.preventDefault();
      event.stopPropagation();
      toggleUserPick($(this).parent(), $btn0);
      return;
    }
    var line = $(this).parent();
    var content = line.find('.org-text-content.user[type="user"]').first();
    if (!content.length) return;
    var id = content.attr('id');
    var displayName = content.attr('data-name') || content.text().trim();
    var department = content.attr('data-department') || '';
    var employeeNo = content.attr('data-employee-no') || '';
    var displayText = displayName + '（' + department + ' · ' + employeeNo + '）';
    var button = line.parents('.ef-modal').find('.confirmUser[type="button"]');
    button.attr('choseId', id);
    button.attr('data-display-text', displayText);
    updateDetailBySelection(line);
    event.stopPropagation();
  });

  // Click on user text => trigger radio
  $('body').on('click', '.user-tree-wrapper .org-text-content.user[type="user"]', function (event) {
    event.stopPropagation();
    var line = $(this).closest('.user-select-line');
    var radio = line.find('.ef-radio').first();
    if (radio.length) {
      radio.trigger('click');
    } else {
      updateDetailBySelection(line);
    }
  });

  // Close modal
  $('body').on('click', '.cancelUser', function () {
    var inputid = $(this).attr('inputid');
    $(".ef-modal-container[inputid='" + inputid + "']").hide();
  });

  // Show user modal
  $('body').on('click', '.show-user-modal', async function () {
    var inputid = $(this).parent().attr('id');
    var userInput = $(this).parent();
    var companyId = userInput.attr('data-company-id');
    // 可选范围：弹窗的树和检索都要带上（人员控件可能被限定到公司/部门/人员）
    // Optional scope: carry it into the modal tree and its search.
    var userScope = userInput.attr('data-scope') || '';
    var mode = userInput.find('.ef-user-view-input').attr('mode');

    var modal = $(".ef-modal-container[inputid='" + inputid + "']");
    if (modal.length > 0) {
      // 每次打开都按当前宿主重新计算层级（同一控件可能被放在不同层级的面板里）
      // recompute the stacking every time: the same control can live in panels with different z-index
      modal.attr('data-scope', userScope);
      modal.css('z-index', modalZIndex(userInput));
      modal.show();
      renderUserPlaceholder(modal);
    } else {
      var modalWindow = '\
    <div class="ef-modal-container" style="z-index: 1001;" inputid="' + inputid + '">\
    <div class="ef-modal-mask"></div>\
    <div class="ef-modal-wrapper ef-modal-wrapper-align-center">\
      <div class="ef-modal" style="width: 784px">\
        <div class="ef-modal-header">\
          <div class="ef-modal-title ef-modal-title-align-left">\
            ' + (mode == 'single' ? '单用户选择' : '多用户选择') + '\
          </div>\
          <div tabindex="-1" role="button" aria-label="Close" class="ef-modal-close-btn cancelUser" inputid="' + inputid + '">\
            <span class="ef-icon-hover">\
              <svg viewbox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" class="ef-icon ef-icon-close" stroke-width="4" stroke-linecap="butt" stroke-linejoin="miter">\
                <path d="M9.857 9.858 24 24m0 0 14.142 14.142M24 24 38.142 9.858M24 24 9.857 38.142"></path>\
              </svg>\
            </span>\
          </div>\
        </div>\
        <div class="ef-modal-body">\
          <div class="user-modal-body">\
            <div class="left-tree-wrapper">\
              <div class="search-user-wrapper">\
                <span class="ef-input-wrapper">\
                  <input class="ef-input ef-input-size-mini text user-tree-search" type="text" clearable="true" placeholder="请输入姓名或拼音">\
                  <span class="ef-input-suffix">\
                    <i class="fa-solid fa-magnifying-glass"></i>\
                  </span>\
                </span>\
              </div>\
              <div class="user-tree-wrapper common-tree-wrapper single-user">\
              </div>\
            </div>\
            <div class="right-user-wrapper">\
              <div class="user-placeholder" data-user-placeholder>\
                <div class="user-placeholder-icon">\
                  <i class="fa-regular fa-user"></i>\
                </div>\
                <div class="user-placeholder-text">请选择左侧用户以查看详情</div>\
              </div>\
              <div data-user-detail style="display: none;">\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">姓名</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="name"></div>\
                    </div>\
                  </div>\
                </div>\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">工号</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="employeeNo"></div>\
                    </div>\
                  </div>\
                </div>\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">部门</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="department"></div>\
                    </div>\
                  </div>\
                </div>\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">职位</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="position"></div>\
                    </div>\
                  </div>\
                </div>\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">公司</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="company"></div>\
                    </div>\
                  </div>\
                </div>\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">邮箱</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="email"></div>\
                    </div>\
                  </div>\
                </div>\
                <div class="ef-row ef-row-align-start ef-row-justify-start ef-form-item ef-form-item-layout-horizontal">\
                  <div class="ef-col ef-col-6 ef-form-item-label-col">\
                    <label class="ef-form-item-label">手机</label>\
                  </div>\
                  <div class="ef-col ef-col-18 ef-form-item-wrapper-col">\
                    <div class="ef-form-item-content-wrapper">\
                      <div class="ef-form-item-content ef-form-item-content-flex" data-user-field="mobile"></div>\
                    </div>\
                  </div>\
                </div>\
              </div>\
            </div>\
          </div>\
        </div>\
        <div class="ef-modal-footer">\
          <button class="btn secondary small cancelUser" type="button" inputid="' + inputid + '">取消</button>\
          <button class="btn primary small confirmUser" type="button" mode="' + mode + '" inputid="' + inputid + '">确定</button>\
        </div>\
      </div>\
    </div>\
    </div>';

      $('body').append(modalWindow);

      modal = $(".ef-modal-container[inputid='" + inputid + "']");
      modal.attr('data-scope', userScope);
      modal.css('z-index', modalZIndex(userInput));
      modal.show();
      renderUserPlaceholder(modal);

      var requestUrl = userInput.attr('data-modal-url') || '/admin/org/user/singleSelect';
      // 版本前缀：范围过滤逻辑变更后需让旧缓存失效 / bump to invalidate cached trees from older builds
      var cacheKey = 'org.userSingleSelect.v3.' + requestUrl + (companyId ? '.' + companyId : '') + (userScope ? '.' + userScope : '');
      var requestData = {};
      if (companyId) { requestData.companyId = companyId; }
      if (userScope) { requestData.scope = userScope; }

      var singleUserCache = await Common.getCache(cacheKey);
      if (singleUserCache === null) {
        $.ajax({
          url: requestUrl,
          method: 'GET',
          data: requestData,
          dataType: 'html',
          success: async function (data) {
            await Common.setCache(cacheKey, data);
            modal.find('.user-tree-wrapper').html(data);
            hydrateRightPanel(modal, userInput);
          },
        });
      } else {
        modal.find('.user-tree-wrapper').html(singleUserCache);
        hydrateRightPanel(modal, userInput);
      }
    }
  });


  /**
   * 搜索结果下拉定位：按内容自适应宽度 + 右对齐输入框 + 夹在视口内。
   * Fit the dropdown to its content, align its right edge to the input and keep it inside the viewport.
   * 注意：这里只做被动调用（在渲染后），不能监听 style —— 否则会自己触发自己形成死循环。
   */
  function clampUserPopup(el) {
    if (!el) { return; }
    var $t = $(el);
    if (!$t.length || $t.css('display') === 'none') { return; }

    // 先按内容测自然宽度 / measure the natural width first
    $t.css({ width: 'auto', minWidth: 0, maxWidth: 'none' });
    var natural = $t.outerWidth();
    var maxW = Math.max(240, window.innerWidth - 16);
    var wantW = Math.min(Math.max(natural, 240), maxW);
    $t.css({ width: wantW, minWidth: wantW });

    // 右对齐输入框，再夹在视口内 / right-align to the anchor, then clamp
    var anchor = el.getAttribute('parentid') ? document.getElementById(el.getAttribute('parentid')) : null;
    if (!anchor) { anchor = el.parentElement; }
    if (!anchor) { return; }
    var ar = anchor.getBoundingClientRect();
    var w = el.getBoundingClientRect().width;
    var targetLeft = ar.right - w;
    targetLeft = Math.max(8, Math.min(targetLeft, window.innerWidth - w - 8));
    var curLeft = el.getBoundingClientRect().left;
    var cssLeft = parseFloat($t.css('left')) || 0;
    if (Math.abs(targetLeft - curLeft) > 0.5) {
      $t.css('left', cssLeft + (targetLeft - curLeft));
    }
  }

  /**
   * 弹窗内搜索用户（服务端检索姓名/拼音/工号）。
   * Server-side user search inside the picker modal.
   * 只在「回车」或点放大镜时调用，不再每敲一个字母就请求。
   * Only triggered by Enter or the magnifier, never on every keystroke.
   */
  function searchUserTree(inputEl) {
    var $input = $(inputEl);
    if (!$input.length) { return; }
    var keyword = ($input.val() || '').trim();
    var $tree = $input.closest('.left-tree-wrapper').find('.user-tree-wrapper');

    // 保留原始树，清空关键字时还原 / keep the original tree to restore it later
    if ($tree.data('origHtml') === undefined) {
      $tree.data('origHtml', $tree.html());
    }
    if (keyword === '') {
      $tree.html($tree.data('origHtml'));
      return;
    }

    var escU = function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    // 优先取容器：data-scope 挂在 .ef-modal-container 上（.ef-modal 是内层）
    // Prefer the container: data-scope lives on .ef-modal-container, not the inner .ef-modal.
    var $modal = $input.closest('.ef-modal-container');
    if (!$modal.length) { $modal = $input.closest('.ef-modal'); }
    var companyId = $modal.find('.ef-user-view-input').attr('data-company-id')
      || $modal.find('.confirmUser').attr('data-company-id') || '';
    var payload = { key: keyword };
    if (companyId) { payload.companyId = companyId; }
    // 弹窗自身记录范围（打开时从控件带过来）/ the modal carries the control's scope
    var scope = $modal.attr('data-scope') || $modal.find('.ef-user-view-input').attr('data-scope') || '';
    if (scope) { payload.scope = scope; }

    // 接口按 JSON 解析请求体（$request->toArray()），必须发 JSON 而不是表单
    // The endpoint decodes a JSON body, so send JSON rather than form data.
    $.ajax({
      url: '/api/admin/org/user/searchByKey',
      method: 'POST',
      contentType: 'application/json',
      dataType: 'json',
      data: JSON.stringify(payload)
    }).done(function (res) {
      var list = (res && res.data) || [];
      if (typeof list === 'string') {
        try { list = JSON.parse(list); } catch (e) { list = []; }
      }
      if (!Array.isArray(list) || !list.length) {
        $tree.html('<div style="padding:14px;color:#94a3b8;font-size:12px;">' + escU(t('scope.empty')) + '</div>');
        return;
      }
      // radio 分组键：radio.js 用 radioid 找同组已选项并取消，缺了它单选会累积勾选
      // radio.js groups radios by this attribute, so the search rows must carry it.
      var radioGroup = String($modal.attr('inputid')
        || $modal.find('.confirmUser').attr('inputid') || 'ef-user-search');
      var html = '<ol class="sub-tree-content">';
      list.forEach(function (u) {
        html += '<li><div class="item-content scroll-item"><div class="arrow-icon"></div>'
          + '<span class="user-select-line"><label class="ef-radio" style="padding-right: 5px;" radioid="' + escU(radioGroup) + '">'
          + '<input type="radio" class="ef-radio-target" value="A">'
          + '<span class="ef-icon-hover ef-radio-icon-hover"><span class="ef-radio-icon"></span></span>'
          + '</label><div class="org-icon"><i class="fa-solid fa-user"></i></div>'
          + '<div class="org-name"><div class="org-text-content user" type="user" id="' + escU(u.id) + '"'
          + ' data-name="' + escU(u.name) + '"'
          + ' data-employee-no="' + escU(u.employeeNo) + '"'
          + ' data-department="' + escU(u.departmentPath) + '"'
          + ' data-position="' + escU(u.positionName) + '"'
          + ' data-company="' + escU(u.companyName) + '">' + escU(u.displayName) + '</div></div></span></div></li>';
      });
      html += '</ol>';
      $tree.html(html);
    });
  }

  // 回车检索 / search on Enter
  $('body').on('keydown', '.user-tree-search', function (e) {
    if (e.key !== 'Enter') { return; }
    e.preventDefault();
    searchUserTree(this);
  });

  // 点放大镜检索 / search on magnifier click
  $('body').on('click', '.search-user-wrapper .ef-input-suffix', function () {
    var input = $(this).closest('.search-user-wrapper').find('.user-tree-search');
    if (input.length) { searchUserTree(input[0]); }
  });

  // 清空关键字时还原原始树 / restore the original tree when cleared
  $('body').on('input', '.user-tree-search', function () {
    if (($(this).val() || '').trim() !== '') { return; }
    var $tree = $(this).closest('.left-tree-wrapper').find('.user-tree-wrapper');
    if ($tree.data('origHtml') !== undefined) { $tree.html($tree.data('origHtml')); }
  });

  // Confirm selection
  $('body').on('click', "[type='button'].confirmUser", function () {
    var inputid = $(this).attr('inputid');
    var choseId = $(this).attr('choseId');
    var mode = $(this).attr('mode');
    var displayText = $(this).attr('data-display-text') || '';
    var modal = $(this).parents(".ef-modal-container[inputid='" + inputid + "']");
    var userInput = $('#' + inputid);
    var selectionUl = userInput.find('.ef-user-selection-span ul');
    var template = '<li class="ef-user-selection-li">' +
      '<div class="ef-user-selection-li-content">' +
      '<a href="link" class="ef-link" id="' + choseId + '">' + displayText + '</a>' +
      '<i class="fa-solid fa-xmark close-chose-user"></i>' +
      '</div></li>';

    if (mode === 'single') {
      selectionUl.html(template);
      modal.hide();
      var input = userInput.find('.ef-user-selection-container input.ef-user-view-input');
      input.attr('chose', 'true');
      input.val('');
      input.hide();
      input.siblings('input[type="hidden"]').val(choseId);
    }

    if (mode === 'multiple') {
      var picked = pickedOfButton($(this));
      if (picked.length) {
        picked.forEach(function (p) {
          if (!p || !p.id) { return; }
          var dup = selectionUl.find('a.ef-link').filter(function () { return String($(this).attr('id')) === String(p.id); }).length;
          if (dup) { return; }
          var label = (p.name || '') + (p.department ? ('（' + p.department + (p.employeeNo ? ' · ' + p.employeeNo : '') + '）') : '');
          selectionUl.append('<li class="ef-user-selection-li">'
            + '<div class="ef-user-selection-li-content">'
            + '<a href="link" class="ef-link" id="' + p.id + '">' + label + '</a>'
            + '<i class="fa-solid fa-xmark close-chose-user"></i>'
            + '</div></li>');
        });
        $(this).attr('data-picked', '[]');
        modal.find('.ef-radio-checked').removeClass('ef-radio-checked');
        if (typeof updateMultiUserHiddenInput === 'function') { updateMultiUserHiddenInput(userInput); }
        refreshSelectionHover();
        modal.hide();
        return;
      }
      if (choseId) {
        selectionUl.append(template);
      }
    }

    refreshSelectionHover();
  });

  // 初始化多选人员的“一键清空”按钮 / initialize the clear-all button for multiple-select users
  setupAllUserClearAll();
  setTimeout(setupAllUserClearAll, 400);

  // ── 键盘导航：上下箭头 + 回车选中（user 下拉搜索结果）──
  $(document).on('keydown', function (e) {
    const key = e.key;
    if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Enter' && key !== 'Escape') return;

    // 找到当前打开的 user 面板（含 .ef-user-option 的可见面板）
    const panel = $('.ef-trigger-popup.ef-trigger-position-bl:visible').filter(function () {
      return $(this).find('.ef-user-option').length > 0;
    }).first();

    if (!panel.length) return;

    e.preventDefault();

    if (key === 'Escape') {
      panel.hide();
      return;
    }

    const options = panel.find('.ef-user-option:visible').not('.selected');
    if (!options.length) return;

    if (key === 'Enter') {
      const active = options.filter('.ef-user-option-active').first();
      if (active.length) active.trigger('click');
      return;
    }

    const currentIdx = options.index(options.filter('.ef-user-option-active'));
    let nextIdx;
    if (key === 'ArrowDown') {
      nextIdx = currentIdx < options.length - 1 ? currentIdx + 1 : 0;
    } else {
      nextIdx = currentIdx > 0 ? currentIdx - 1 : options.length - 1;
    }
    options.removeClass('ef-user-option-active');
    const nextOption = options.eq(nextIdx);
    nextOption.addClass('ef-user-option-active');

    // 滚动到可见区域
    const list = panel.find('.ef-user-dropdown-list');
    if (list.length) {
      const listEl = list[0];
      const optionEl = nextOption[0];
      if (optionEl.offsetTop < listEl.scrollTop) {
        listEl.scrollTop = optionEl.offsetTop;
      } else if (optionEl.offsetTop + optionEl.offsetHeight > listEl.scrollTop + listEl.clientHeight) {
        listEl.scrollTop = optionEl.offsetTop + optionEl.offsetHeight - listEl.clientHeight;
      }
    }
  });
});
