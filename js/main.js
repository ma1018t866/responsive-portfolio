/* =========================================================
   main.js — общий скрипт сайта.
   Здесь живут четыре «дополнительные функции»:
     1. Адаптивное меню-бургер (доступное: ARIA + Esc + блокировка прокрутки)
     2. Переключатель тёмной/светлой темы с сохранением выбора
     3. Фильтр проектов по категориям + кнопка «Загрузить ещё»
     4. Форма обратной связи со своей валидацией и модальным окном
   Скрипт написан так, чтобы безопасно работать на любой странице:
   если нужного блока на странице нет — соответствующая часть просто не выполняется.
   ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
     ФУНКЦИЯ 1. Меню-бургер
     На узком экране горизонтальное меню превращается в
     полноэкранный список. Кнопка сообщает своё состояние
     через aria-expanded, меню закрывается по Esc и по клику
     на ссылку, фон не прокручивается под открытым меню.
  --------------------------------------------------------- */
  var navToggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');

  function setNav(open) {
    if (!navToggle || !nav) { return; }
    nav.setAttribute('data-open', open ? 'true' : 'false');
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    navToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    document.body.style.overflow = open && window.innerWidth < 768 ? 'hidden' : '';
  }

  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      setNav(navToggle.getAttribute('aria-expanded') !== 'true');
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) { setNav(false); }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { setNav(false); }
    });

    // При переходе на широкий экран меню всегда должно быть видимым и разблокированным
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 768) { setNav(false); }
    });

    setNav(false);
  }

  /* ---------------------------------------------------------
     ФУНКЦИЯ 2. Тёмная тема
     По умолчанию берётся системная настройка (prefers-color-scheme),
     ручной выбор пользователя запоминается в localStorage и
     переживает перезагрузку страницы.
  --------------------------------------------------------- */
  var themeToggle = document.querySelector('.theme-toggle');

  function currentTheme() {
    var saved = null;
    try { saved = localStorage.getItem('theme'); } catch (e) { saved = null; }
    if (saved === 'dark' || saved === 'light') { return saved; }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeToggle) {
      var dark = theme === 'dark';
      themeToggle.setAttribute('aria-pressed', dark ? 'true' : 'false');
      themeToggle.querySelector('.theme-toggle__icon').textContent = dark ? '☀' : '☾';
      themeToggle.querySelector('.theme-toggle__text').textContent = dark ? 'Светлая тема' : 'Тёмная тема';
    }
  }

  applyTheme(currentTheme());

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch (e) { /* приватный режим — просто не сохраняем */ }
      applyTheme(next);
    });
  }

  /* ---------------------------------------------------------
     ФУНКЦИЯ 3. Фильтр проектов + «Загрузить ещё»
     Карточки фильтруются по data-category без перезагрузки
     страницы. Сначала показывается первая порция, остальные
     открываются кнопкой. Количество найденного объявляется
     через aria-live, чтобы это услышал скринридер.
  --------------------------------------------------------- */
  var filterBar = document.querySelector('.filters__list');
  var projectList = document.getElementById('project-list');

  if (filterBar && projectList) {
    var PORTION = 4;                    // сколько карточек показываем сразу
    var cards = Array.prototype.slice.call(projectList.querySelectorAll('.card'));
    var counter = document.getElementById('result-count');
    var moreBtn = document.getElementById('load-more');
    var activeCategory = 'all';
    var shown = PORTION;

    function render() {
      var matched = cards.filter(function (card) {
        return activeCategory === 'all' || card.getAttribute('data-category') === activeCategory;
      });

      cards.forEach(function (card) { card.classList.add('is-hidden'); });
      matched.slice(0, shown).forEach(function (card) { card.classList.remove('is-hidden'); });

      if (counter) {
        counter.textContent = 'Показано ' + Math.min(shown, matched.length) +
          ' из ' + matched.length + ' проектов';
      }
      if (moreBtn) {
        moreBtn.hidden = matched.length <= shown;
      }
    }

    filterBar.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-filter]');
      if (!button) { return; }

      activeCategory = button.getAttribute('data-filter');
      shown = PORTION;

      filterBar.querySelectorAll('button[data-filter]').forEach(function (b) {
        b.setAttribute('aria-pressed', b === button ? 'true' : 'false');
      });
      render();
    });

    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        shown += PORTION;
        render();
      });
    }

    // На широком экране «шторка» с фильтрами всегда раскрыта
    var filtersBox = document.querySelector('.filters');
    var wide = window.matchMedia('(min-width: 900px)');

    function syncFilters(mq) {
      if (filtersBox) { filtersBox.open = mq.matches; }
    }
    syncFilters(wide);
    wide.addEventListener('change', syncFilters);

    render();
  }

  /* ---------------------------------------------------------
     ФУНКЦИЯ 4. Форма обратной связи
     Проверка полей средствами Constraint Validation API с
     понятными сообщениями на русском, подсветкой поля
     (aria-invalid) и подтверждением в элементе <dialog>.
  --------------------------------------------------------- */
  var form = document.getElementById('contact-form');

  if (form) {
    var dialog = document.getElementById('sent-dialog');
    var messages = {
      valueMissing: 'Это поле обязательно для заполнения.',
      typeMismatch: 'Проверьте формат: нужен адрес вида name@example.com.',
      tooShort: 'Слишком коротко — напишите хотя бы 20 символов.'
    };

    function fieldError(field) {
      // Собственная проверка длины: браузер учитывает minlength только для
      // «тронутых» полей, а нам нужен предсказуемый результат в любом случае.
      var min = parseInt(field.getAttribute('minlength'), 10);
      if (min && field.value.trim().length > 0 && field.value.trim().length < min) {
        return messages.tooShort;
      }
      if (field.validity.valid) { return ''; }
      if (field.validity.valueMissing) { return messages.valueMissing; }
      if (field.validity.typeMismatch) { return messages.typeMismatch; }
      if (field.validity.tooShort) { return messages.tooShort; }
      return 'Проверьте, пожалуйста, это поле.';
    }

    function validate(field) {
      var box = document.getElementById(field.id + '-error');
      var text = fieldError(field);
      if (box) { box.textContent = text; }
      field.setAttribute('aria-invalid', text ? 'true' : 'false');
      return !text;
    }

    var fields = Array.prototype.slice.call(form.querySelectorAll('input, select, textarea'));

    fields.forEach(function (field) {
      field.addEventListener('blur', function () { validate(field); });
      field.addEventListener('input', function () {
        if (field.getAttribute('aria-invalid') === 'true') { validate(field); }
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();          // демонстрационная форма: серверной части нет

      var firstBad = null;
      fields.forEach(function (field) {
        if (!validate(field) && !firstBad) { firstBad = field; }
      });

      if (firstBad) {
        firstBad.focus();
        return;
      }

      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      form.reset();
      fields.forEach(function (field) { field.setAttribute('aria-invalid', 'false'); });
    });

    var closeBtn = document.getElementById('dialog-close');
    if (closeBtn && dialog) {
      closeBtn.addEventListener('click', function () { dialog.close(); });
    }
  }

  /* ---------------------------------------------------------
     Мелочь: подвал-аккордеон на телефоне должен быть раскрыт
     на широком экране (там это обычные четыре колонки).
  --------------------------------------------------------- */
  var footerCols = document.querySelectorAll('.footer-col');
  if (footerCols.length) {
    var desktop = window.matchMedia('(min-width: 768px)');

    function syncFooter(mq) {
      footerCols.forEach(function (col) { col.open = mq.matches; });
    }
    syncFooter(desktop);
    desktop.addEventListener('change', syncFooter);
  }
}());
