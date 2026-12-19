// i18n.js — translation engine + language switcher (Tiếng Việt / English / 中文)
// Requires languages.js (LANGUAGES, TRANSLATIONS) to be loaded first.
//
// HTML hooks:
//   data-i18n="key"        -> sets textContent
//   data-i18n-html="key"   -> sets innerHTML (trusted strings from languages.js only)
//   data-i18n-title="key"  -> sets the title attribute
//   data-i18n-aria="key"   -> sets the aria-label attribute
//
// Public API (window.I18n): t(key), getLang(), getLocale(), setLang(code), onChange(callback)

(function () {
  const STORAGE_KEY = 'vsbm-lang';
  const DEFAULT_LANG = 'vi';
  const listeners = [];

  const btnLang = document.getElementById('btnLang');
  const langMenu = document.getElementById('langMenu');
  const langCode = document.getElementById('langCode');
  const langSwitch = document.getElementById('langSwitch');
  const langItems = Array.from(document.querySelectorAll('.lang-item'));

  function isValid(code) {
    return Object.prototype.hasOwnProperty.call(LANGUAGES, code);
  }

  function loadSaved() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && isValid(saved)) return saved;
    } catch (e) { /* storage unavailable */ }
    return DEFAULT_LANG;
  }

  function save(code) {
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch (e) { /* storage unavailable */ }
  }

  let current = loadSaved();

  function t(key) {
    const dict = TRANSLATIONS[current];
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    const fallback = TRANSLATIONS[DEFAULT_LANG];
    if (fallback && Object.prototype.hasOwnProperty.call(fallback, key)) return fallback[key];
    return key;
  }

  function apply() {
    const meta = LANGUAGES[current];
    document.documentElement.lang = meta.htmlLang;
    document.title = t('pageTitle');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = t(el.dataset.i18nTitle);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.dataset.i18nAria));
    });

    langCode.textContent = meta.code;
    langItems.forEach((item) => {
      const active = item.dataset.lang === current;
      item.classList.toggle('active', active);
      item.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function setLang(code) {
    if (!isValid(code)) return;
    current = code;
    save(code);
    apply();
    listeners.forEach((cb) => cb(current));
  }

  // ── Language menu ──
  function setMenuOpen(open) {
    langMenu.classList.toggle('hidden', !open);
    btnLang.classList.toggle('active', open);
    btnLang.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  btnLang.addEventListener('click', () => {
    setMenuOpen(langMenu.classList.contains('hidden'));
  });

  langItems.forEach((item) => {
    item.addEventListener('click', () => {
      setLang(item.dataset.lang);
      setMenuOpen(false);
    });
  });

  document.addEventListener('pointerdown', (e) => {
    if (!langSwitch.contains(e.target)) setMenuOpen(false);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenuOpen(false);
  });

  window.I18n = {
    t: t,
    getLang: () => current,
    getLocale: () => LANGUAGES[current].locale,
    setLang: setLang,
    onChange: (cb) => { listeners.push(cb); }
  };

  apply();
})();
