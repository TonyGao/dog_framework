/**
 * 标签输入 / Tags input.
 *
 * 服务端 `TagsType` 输出隐藏域（JSON 数组提交）+ 可见输入框；本脚本负责 chips
 * 渲染、回车/逗号/失焦添加、退格删除、删除按钮和只读状态。
 * The server-side TagsType renders a hidden input (JSON array) plus a visible entry
 * input; this script renders chips and handles add/remove/readonly behaviour.
 *
 * 对外 API：window.efInitTags(root) / window.efTagsSetValue(widget, value)
 */
(function (window, document) {
  'use strict';

  var $ = window.jQuery;
  if (!$) { return; }

  /** 解析 JSON 数组或旧的逗号分隔文本 / parse a JSON array or legacy CSV text */
  function parseValue(value) {
    if (value === null || value === undefined) { return []; }
    if (Object.prototype.toString.call(value) === '[object Array]') {
      return clean(value);
    }
    var text = String(value).trim();
    if (!text) { return []; }
    if (text.charAt(0) === '[') {
      try {
        var decoded = JSON.parse(text);
        if (Object.prototype.toString.call(decoded) === '[object Array]') { return clean(decoded); }
      } catch (e) { /* fall through to CSV */ }
    }
    return clean(text.split(/[,，\n\r]+/));
  }

  /** 去空、去重 / trim and de-duplicate */
  function clean(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (item === null || item === undefined) { continue; }
      if (typeof item === 'object') { continue; }
      var tag = String(item).trim();
      if (tag && out.indexOf(tag) === -1) { out.push(tag); }
    }
    return out;
  }

  function hiddenOf($w) {
    return $w.find('input[type="hidden"]').first();
  }

  function read($w) {
    var $hidden = hiddenOf($w);
    return parseValue($hidden.length ? $hidden.val() : '');
  }

  function isReadonly($w) {
    if ($w.hasClass('ef-tags-readonly') || $w.hasClass('ef-tags-disabled')) { return true; }
    if ($w.attr('data-tags-preview') === '1') { return true; }
    return hiddenOf($w).prop('disabled') === true;
  }

  /** 写隐藏域；notify=true 时触发 change 供条件判断/必填底色等响应 */
  function write($w, tags, notify) {
    var $hidden = hiddenOf($w);
    var value = tags.length ? JSON.stringify(tags) : '';
    if ($hidden.length) {
      $hidden.val(value);
      if (notify) { $hidden.trigger('change'); }
    }
    $w.data('efTags', tags);
    return tags;
  }

  /** 重建 chips / rebuild chips */
  function render($w, tags) {
    var $list = $w.find('.ef-tags-list').first();
    if (!$list.length) {
      $list = $('<span class="ef-tags-list"></span>').prependTo($w);
    }
    $list.empty();

    var readonly = isReadonly($w);
    var removeLabel = String($w.attr('data-tags-remove-label') || '');

    for (var i = 0; i < tags.length; i++) {
      var tag = tags[i];
      var $chip = $('<span class="ef-tag"></span>').attr('data-value', tag);
      $('<span class="ef-tag-text"></span>').text(tag).appendTo($chip);
      if (!readonly) {
        $('<button type="button" class="ef-tag-remove"></button>')
          .attr({ title: removeLabel, 'aria-label': removeLabel })
          .html('&times;')
          .appendTo($chip);
      }
      $list.append($chip);
    }

    var $entry = $w.find('.ef-tags-entry').first();
    if ($entry.length) {
      $entry.prop('readonly', readonly);
      if (hiddenOf($w).prop('disabled')) { $entry.prop('disabled', true); }
    }
  }

  /** 把输入框里的内容提交为标签 / commit the text currently typed in the entry */
  function commit($w) {
    var $entry = $w.find('.ef-tags-entry').first();
    if (!$entry.length || $entry.prop('readonly') || $entry.prop('disabled')) { return false; }
    var text = String($entry.val() || '');
    if (!text.trim()) { return false; }

    var tags = read($w);
    var added = parseValue(text);
    var changed = false;
    for (var i = 0; i < added.length; i++) {
      if (tags.indexOf(added[i]) === -1) {
        tags.push(added[i]);
        changed = true;
      }
    }
    $entry.val('');
    if (changed) {
      write($w, tags, true);
      render($w, tags);
    }
    return changed;
  }

  function removeTag($w, tag) {
    var tags = read($w);
    var next = [];
    for (var i = 0; i < tags.length; i++) {
      if (tags[i] !== tag) { next.push(tags[i]); }
    }
    write($w, next, true);
    render($w, next);
  }

  function initOne(wrapper) {
    var $w = $(wrapper);
    if ($w.data('efTagsInit')) { return; }
    $w.data('efTagsInit', true);

    var tags = read($w);
    if (!tags.length) {
      // 默认值：服务端 data-default（隐藏域）或设计器 data-default-value
      // Default value: server-side data-default (hidden input) or designer data-default-value.
      var def = hiddenOf($w).attr('data-default');
      if (!def) {
        var $widget = $w.closest('.ef-form-widget');
        if ($widget.length) { def = $widget.attr('data-default-value'); }
      }
      if (def) { tags = parseValue(def); }
    }

    write($w, tags, false);
    render($w, tags);
  }

  function init(root) {
    var $root = root ? $(root) : $(document);
    $root.find('[data-tags-widget]').each(function () { initOne(this); });
  }

  // 对外：设置值（默认值回填等）/ public: set the value (used by default values)
  window.efTagsSetValue = function (widget, value) {
    var $w = $(widget).find('[data-tags-widget]').first();
    if (!$w.length) { $w = $(widget).closest('[data-tags-widget]'); }
    if (!$w.length) { return false; }
    if (read($w).length) { return true; }
    var tags = parseValue(value);
    if (!tags.length) { return false; }
    write($w, tags, false);
    render($w, tags);
    return true;
  };
  window.efInitTags = init;

  $(document).ready(function () {
    init();
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (!node || node.nodeType !== 1) { continue; }
            if (node.matches && node.matches('[data-tags-widget]')) { initOne(node); }
            if (node.querySelectorAll) { init(node); }
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
  });

  // 回车/逗号添加 / add on Enter or comma
  $(document).on('keydown', '.ef-tags-entry', function (e) {
    var $w = $(this).closest('[data-tags-widget]');
    if (!$w.length) { return; }
    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
      e.preventDefault();
      commit($w);
      return;
    }
    if (e.key === 'Backspace' && String($(this).val() || '') === '') {
      var tags = read($w);
      if (tags.length) {
        e.preventDefault();
        tags.pop();
        write($w, tags, true);
        render($w, tags);
      }
    }
  });

  // 失焦时把未确认的文字收为标签 / commit on blur
  $(document).on('blur', '.ef-tags-entry', function () {
    commit($(this).closest('[data-tags-widget]'));
  });

  // 删除标签 / remove a chip
  $(document).on('click', '.ef-tag-remove', function (e) {
    e.preventDefault();
    e.stopPropagation();
    var $chip = $(this).closest('.ef-tag');
    var $w = $(this).closest('[data-tags-widget]');
    if ($chip.length && $w.length) { removeTag($w, String($chip.attr('data-value') || '')); }
  });

  // 点击空白区域聚焦输入框 / focus the entry when the wrapper is clicked
  $(document).on('click', '[data-tags-widget]', function (e) {
    var $w = $(this);
    if ($(e.target).is('input')) { return; }
    if (isReadonly($w)) { return; }
    $w.find('.ef-tags-entry').first().trigger('focus');
  });

  // 粘贴多个值：按逗号/换行拆分 / paste multiple values split by comma or newline
  $(document).on('paste', '.ef-tags-entry', function (e) {
    var $w = $(this).closest('[data-tags-widget]');
    if (!$w.length) { return; }
    var clipboard = e.originalEvent && (e.originalEvent.clipboardData || window.clipboardData);
    var text = clipboard ? clipboard.getData('text') : '';
    if (!text || !/[,，\n\r]/.test(text)) { return; }
    e.preventDefault();
    var tags = read($w);
    var added = parseValue(text);
    var changed = false;
    for (var i = 0; i < added.length; i++) {
      if (tags.indexOf(added[i]) === -1) { tags.push(added[i]); changed = true; }
    }
    if (changed) {
      write($w, tags, true);
      render($w, tags);
    }
  });

  // 表单重置后按隐藏域的初始值重建 / rebuild after a form reset
  $(document).on('reset', 'form', function () {
    var form = this;
    window.setTimeout(function () {
      $(form).find('[data-tags-widget]').each(function () {
        var $w = $(this);
        $w.removeData('efTagsInit');
        initOne(this);
      });
    }, 0);
  });
})(window, document);
