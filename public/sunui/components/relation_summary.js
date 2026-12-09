/**
 * 明细表自动汇总 / collection relation summary.
 *
 * 读取「自动汇总」控件的来源明细表字段和列，在明细行增删/修改时实时计算并写回只读输入框。
 * 支持求和、计数、平均值、最小值、最大值；标准表单提交时服务端会再次计算并存储。
 *
 * Reads the source collection field and column configured on a relationSummary control,
 * recomputes the aggregate whenever collection rows change, and writes it into the
 * read-only input. Sum/count/average/min/max are supported; the server recomputes on submit.
 */
(function ($) {
  'use strict';

  function isCanvas($widget) {
    return $widget.closest('#canvas').length > 0 && $('.component-panel').length > 0;
  }

  function inputOf($widget) {
    return $widget.find('input[data-relation-summary="1"]').first().length
      ? $widget.find('input[data-relation-summary="1"]').first()
      : $widget.find('input').first();
  }

  function configOf($widget) {
    var $input = inputOf($widget);
    var scale = parseInt($widget.attr('data-scale') || $input.attr('data-scale') || '2', 10);
    if (isNaN(scale)) { scale = 2; }
    scale = Math.max(0, Math.min(10, scale));
    return {
      source: $widget.attr('data-relation-source') || $input.attr('data-source-field') || '',
      column: $widget.attr('data-relation-column') || $input.attr('data-column') || '',
      aggregate: $widget.attr('data-relation-agg') || $input.attr('data-relation-agg') || 'sum',
      scale: scale
    };
  }

  function collectionRows($collection) {
    var $items = $collection.find('.ef-collection-items').first();
    if ($items.length) { return $items.children('.ef-collection-item'); }
    return $collection.find('.ef-collection-item');
  }

  function cellValue($row, column) {
    var suffix = '[' + column + ']';
    var $field = $row.find('input, select, textarea').filter(function () {
      var name = String(this.name || this.getAttribute('name') || '');
      return name.slice(-suffix.length) === suffix;
    }).first();
    if (!$field.length) {
      $field = $row.find('[data-column="' + column + '"]').first();
    }
    if (!$field.length) { return null; }
    var value = $field.val();
    if (value === null || value === undefined || String(value).trim() === '') { return null; }
    var number = Number(value);
    return isFinite(number) ? number : null;
  }

  function aggregate(numbers, method) {
    if (method === 'count') { return numbers.length; }
    if (!numbers.length) { return 0; }
    if (method === 'avg') { return numbers.reduce(function (a, b) { return a + b; }, 0) / numbers.length; }
    if (method === 'min') { return Math.min.apply(Math, numbers); }
    if (method === 'max') { return Math.max.apply(Math, numbers); }
    return numbers.reduce(function (a, b) { return a + b; }, 0);
  }

  function formatResult(value, method, scale) {
    if (method === 'count') { return String(Math.round(value)); }
    var number = Number(value);
    if (!isFinite(number)) { number = 0; }
    return number.toFixed(scale);
  }

  function applyOne($widget) {
    if (!$widget || !$widget.length || isCanvas($widget)) { return; }
    var config = configOf($widget);
    if (!config.source || !config.column) { return; }

    var $collection = $('[data-field-name="' + config.source + '"][data-field-type="collection"]').first();
    if (!$collection.length) { return; }

    var numbers = [];
    collectionRows($collection).each(function () {
      var value = cellValue($(this), config.column);
      if (value !== null) { numbers.push(value); }
    });

    var text = formatResult(aggregate(numbers, config.aggregate), config.aggregate, config.scale);
    var $input = inputOf($widget);
    if ($input.length && String($input.val() || '') !== text) {
      $input.val(text);
    }
    $widget.attr('data-relation-value', text);
  }

  function applyAll(root) {
    var $root = root ? $(root) : $(document);
    $root.find('.ef-form-widget[data-field-type="relationSummary"]').each(function () {
      applyOne($(this));
    });
  }

  window.efApplyRelationSummaries = applyAll;

  var timer = null;
  function schedule(root) {
    clearTimeout(timer);
    timer = setTimeout(function () { applyAll(root); }, 30);
  }

  $(document).ready(function () {
    applyAll();
    setTimeout(function () { applyAll(); }, 150);
    if (window.MutationObserver && document.body) {
      new MutationObserver(function (mutations) {
        var relevant = false;
        mutations.forEach(function (mutation) {
          Array.prototype.forEach.call(mutation.addedNodes, function (node) {
            if (!node || node.nodeType !== 1) { return; }
            if (node.matches && (node.matches('.ef-collection-item, .ef-form-widget[data-field-type="relationSummary"]'))) {
              relevant = true;
            }
            if (node.querySelector && node.querySelector('.ef-collection-item, .ef-form-widget[data-field-type="relationSummary"]')) {
              relevant = true;
            }
          });
        });
        if (relevant) { schedule(); }
      }).observe(document.body, { childList: true, subtree: true });
    }
  });

  // 明细行输入变化 / edits inside a collection
  $(document).on('input change keyup', '.ef-form-widget[data-field-type="collection"]', function () {
    schedule();
  });

  // 明细行增删（表单主题的按钮在点击后插入/移除行）/ add or remove a collection row
  $(document).on('click', '.ef-collection-add-btn, .ef-collection-remove', function () {
    setTimeout(function () { applyAll(); }, 0);
  });
})(window.jQuery);
