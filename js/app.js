/* ============================================================================
   app.js — вся логика страницы. Читает CONFIG из js/content.js и рендерит
   разметку, лайтбокс, форму и микроанимации. Без библиотек.
   ========================================================================== */
(function () {
  'use strict';

  if (typeof CONFIG === 'undefined') {
    console.error('[app] js/content.js не загружен — рендерить нечего.');
    return;
  }

  var C = CONFIG;

  /* ── Хелперы ─────────────────────────────────────────────────────────────*/
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) { return ESC_MAP[ch]; });
  }

  function motionOK() {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function luminance(hex) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
    if (!m) return 1;
    var rgb = [m[1], m[2], m[3]].map(function (h) {
      var c = parseInt(h, 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function telHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  }

  /* ── Иконки (inline SVG, currentColor) ───────────────────────────────────*/
  var SVG_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
    'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';

  var ICONS = {
    telegram: SVG_OPEN + '<path d="M21.2 3.6 2.9 10.5c-.9.3-.9 1.5 0 1.8l4.4 1.5 1.7 5.1c.2.7 1.1.9 1.6.3l2.3-2.6 4.4 3.2c.6.4 1.4.1 1.6-.6l3-14c.2-.9-.7-1.7-1.7-1.2Z"/><path d="m7.3 13.8 10.4-7.4-6.9 8.2"/></svg>',
    whatsapp: SVG_OPEN + '<path d="M20.6 11.7a8.6 8.6 0 0 1-12.8 7.5L3.4 20.6l1.4-4.3a8.6 8.6 0 1 1 15.8-4.6Z"/><path d="M9.2 8.4c.3 0 .6.2.7.5l.7 1.6c.1.3 0 .5-.1.7l-.6.6c.7 1.4 1.8 2.5 3.2 3.2l.6-.6c.2-.2.4-.2.7-.1l1.6.7c.3.1.5.4.5.7 0 1.1-.9 2-2 1.9-3.6-.2-6.5-3.1-6.7-6.7 0-1.1.8-2 1.9-2Z"/></svg>',
    phone: SVG_OPEN + '<path d="M6.6 3.6h2.3l1.6 4.1-2.1 1.5a12.4 12.4 0 0 0 6.9 6.9l1.5-2.1 4.1 1.6v2.3a2.4 2.4 0 0 1-2.6 2.4C10.1 19.6 4.4 13.9 4.2 6.2a2.4 2.4 0 0 1 2.4-2.6Z"/></svg>',
    instagram: SVG_OPEN + '<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.1" cy="6.9" r="1.1" fill="currentColor" stroke="none"/></svg>',
    email: SVG_OPEN + '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.8 7.2 8.2 5.8 8.2-5.8"/></svg>',
    close: SVG_OPEN + '<path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrowDown: SVG_OPEN + '<path d="M12 4v15"/><path d="m6.5 13.5 5.5 5.5 5.5-5.5"/></svg>',
    arrowUp: SVG_OPEN + '<path d="M12 20V5"/><path d="m6.5 10.5 5.5-5.5 5.5 5.5"/></svg>',
    arrowLeft: SVG_OPEN + '<path d="M20 12H5"/><path d="m10.5 6.5-5.5 5.5 5.5 5.5"/></svg>',
    arrowRight: SVG_OPEN + '<path d="M4 12h15"/><path d="m13.5 6.5 5.5 5.5-5.5 5.5"/></svg>'
  };

  function icon(name) {
    return '<span class="icon" aria-hidden="true">' + (ICONS[name] || '') + '</span>';
  }

  function hydrateIcons(root) {
    $$('[data-icon]', root || document).forEach(function (node) {
      node.innerHTML = ICONS[node.getAttribute('data-icon')] || '';
    });
  }

  /* ── Тема ────────────────────────────────────────────────────────────────*/
  function applyTheme() {
    var name = (C.theme && C.themes && C.themes[C.theme]) ? C.theme : 'warmMinimal';
    var t = (C.themes && C.themes[name]) || {};
    var root = document.documentElement;

    var tokens = {
      bg: t.background || '#FFFFFF',
      bgGradient: t.gradient || 'none',
      surface: t.surface || t.background || '#F2F2F2',
      band: t.band || t.surface || t.background || '#F2F2F2',
      panel: t.panel || t.background || '#FFFFFF',
      panelStrong: t.panelStrong || t.surface || t.background || '#F2F2F2',
      text: t.text || '#111111',
      muted: t.muted || t.text || '#555555',
      accent: t.accent || t.text || '#111111',
      accentText: t.accentText || '#FFFFFF',
      line: t.line || 'rgba(0,0,0,0.14)',
      danger: t.danger || t.accent || '#B3261E',
      // rgb-триплет для затемнения в hero; для светлых тем — тёплый чёрный
      veil: t.veil || '12, 9, 7'
    };

    Object.keys(tokens).forEach(function (key) {
      root.style.setProperty('--' + key, tokens[key]);
    });
    root.setAttribute('data-theme', name);
    root.style.colorScheme = luminance(tokens.bg) < 0.35 ? 'dark' : 'light';

    var themeColor = $('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', tokens.bg);
  }

  /* ── SEO: title, description, OG, JSON-LD ────────────────────────────────*/
  function setMeta(selector, value) {
    var node = $(selector);
    if (node && value) node.setAttribute('content', value);
  }

  function syncMeta() {
    var seo = C.seo || {};
    var title = seo.title || (C.photographerName + ' — фотограф');
    var description = seo.description || C.tagline;
    var image = seo.image || C.heroImage;

    document.title = title;
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', C.tagline);
    setMeta('meta[property="og:image"]', image);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', C.tagline);
    setMeta('meta[name="twitter:image"]', image);

    var ld = {
      '@context': 'https://schema.org',
      '@type': 'ProfessionalService',
      name: C.photographerName,
      description: description,
      image: image,
      telephone: C.contacts.phone,
      email: C.contacts.email,
      url: window.location.href.split('#')[0],
      sameAs: [C.contacts.telegram, C.contacts.instagram].filter(Boolean),
      knowsAbout: (C.pricing || []).map(function (p) { return p.title; })
    };

    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  /* ── Ссылки на контакты ──────────────────────────────────────────────────*/
  var SOCIAL_KEYS = ['telegram', 'whatsapp', 'phone', 'instagram'];

  function linkFor(key) {
    var value = (C.contacts || {})[key];
    if (!value) return '';
    if (key === 'phone') return telHref(value);
    if (key === 'email') return 'mailto:' + value;
    return value;
  }

  function labelFor(key) {
    if (key === 'phone') return C.contacts.phone;
    if (key === 'email') return C.contacts.email;
    return (C.ui.contacts || {})[key] || key;
  }

  function isExternal(key) {
    return key !== 'phone' && key !== 'email';
  }

  function socialItem(key, className) {
    var href = linkFor(key);
    if (!href) return '';
    var label = labelFor(key);
    var hint = ((C.ui.contacts || {})[key] || key) + ': ' + label;
    return '<li><a class="' + className + '" href="' + esc(href) + '"' +
      (isExternal(key) ? ' target="_blank" rel="noopener noreferrer"' : '') +
      ' aria-label="' + esc(hint) + '" title="' + esc(hint) + '">' +
      icon(key) + '</a></li>';
  }

  /* ── Рендер: шапка и hero ────────────────────────────────────────────────*/
  function renderHeader() {
    var nav = $('#nav');
    if (nav) {
      nav.innerHTML = (C.nav || []).map(function (item) {
        return '<a href="' + esc(item.href) + '">' + esc(item.label) + '</a>';
      }).join('');
      nav.setAttribute('aria-label', C.ui.navLabel || 'Навигация');
    }
    var brand = $('#brand');
    if (brand) brand.textContent = C.photographerName;

    var cta = $('#header-cta');
    if (cta) cta.textContent = C.ui.headerCta || 'Написать';
  }

  function renderHero() {
    var img = $('#hero-img');
    if (img) {
      img.src = C.heroImage;
      img.alt = C.heroImageAlt || C.photographerName;
    }
    $('#hero-eyebrow').textContent = C.hero.eyebrow || '';
    $('#hero-name').textContent = C.photographerName;
    $('#hero-tagline').textContent = C.tagline;
    $('#hero-cta').textContent = C.hero.cta || 'Смотреть портфолио';
    $('#hero-scroll-text').textContent = C.hero.scrollHint || 'Листайте';

    var socials = $('#hero-socials');
    if (socials) {
      socials.setAttribute('aria-label', C.ui.socialsLabel || 'Связаться');
      socials.innerHTML = SOCIAL_KEYS.map(function (key) {
        return socialItem(key, 'social');
      }).join('');
    }
  }

  /* ── Рендер: портфолио ─────────────────────────────────────────────────
     Сетка «журнальной» нарезки: каждый ряд — свой набор пропорций.
     Ряды чередуются, поэтому ячейки разного размера, но без дыр.
     ────────────────────────────────────────────────────────────────────────*/
  var ROW_PATTERNS = [[7, 5], [4, 4, 4], [5, 7], [6, 6], [12]];
  var ROW_ASPECT = { 1: 1.85, 2: 2.2, 3: 3.05, 4: 3.6 };

  function buildRows(items) {
    var rows = [];
    var i = 0;
    var p = 0;
    while (i < items.length) {
      var pattern = ROW_PATTERNS[p % ROW_PATTERNS.length];
      var count = Math.min(pattern.length, items.length - i);
      rows.push({ spans: pattern.slice(0, count), items: items.slice(i, i + count) });
      i += count;
      p += 1;
    }

    // Одинокую плитку не растягиваем на всю ширину: подтягиваем её
    // в предыдущий ряд, чтобы он стал тройным (2+3+3 вместо 2+3+2+1).
    var last = rows[rows.length - 1];
    var prev = rows[rows.length - 2];
    if (last && prev && last.items.length === 1 && prev.items.length === 2) {
      prev.spans = [4, 4, 4];
      prev.items = prev.items.concat(last.items);
      rows.pop();
    }

    return rows;
  }

  function renderPortfolio() {
    $('#portfolio-num').textContent = C.portfolioLabel || '01';
    $('#portfolio-title').textContent = C.portfolioTitle || 'Портфолио';
    $('#portfolio-lead').textContent = C.portfolioLead || '';
    $('#portfolio-note').textContent = C.portfolioNote || '';

    var items = C.portfolio || [];
    var index = 0;

    $('#gallery').innerHTML = buildRows(items).map(function (row) {
      var cols = row.spans.map(function (span) { return span + 'fr'; }).join(' ');
      var aspect = ROW_ASPECT[row.spans.length] || 2.2;

      var tiles = row.items.map(function (item) {
        var i = index;
        index += 1;
        var label = item.caption ? item.caption : item.alt;
        return '<figure class="tile">' +
          '<button class="tile__btn" type="button" data-index="' + i + '"' +
          ' aria-label="' + esc('Открыть фото: ' + label) + '">' +
          '<img class="tile__img" src="' + esc(item.src) + '" alt="' + esc(item.alt) + '"' +
          ' loading="lazy" decoding="async">' +
          '<span class="tile__meta" aria-hidden="true">' + esc(item.caption || '') + '</span>' +
          '</button></figure>';
      }).join('');

      return '<li class="gallery__row" style="--cols:' + cols + ';--aspect:' + aspect + '">' +
        tiles + '</li>';
    }).join('');
  }

  /* ── Рендер: обо мне ─────────────────────────────────────────────────────*/
  function renderAbout() {
    var about = C.about || {};
    $('#about-num').textContent = about.label || '02';
    $('#about-title').textContent = about.title || 'Обо мне';

    var photo = $('#about-photo');
    if (photo) {
      photo.src = about.photo || '';
      photo.alt = about.photoAlt || '';
    }
    $('#about-caption').textContent = about.caption || '';

    var paragraphs = Array.isArray(about.text) ? about.text : [about.text];
    $('#about-text').innerHTML = paragraphs.filter(Boolean).map(function (text, i) {
      return '<p' + (i === 0 ? ' class="about__lead"' : '') + '>' + esc(text) + '</p>';
    }).join('');
  }

  /* ── Рендер: услуги и цены ───────────────────────────────────────────────*/
  function renderPricing() {
    $('#pricing-num').textContent = C.pricingLabel || '03';
    $('#pricing-title').textContent = C.pricingTitle || 'Услуги и цены';
    $('#pricing-lead').textContent = C.pricingLead || '';
    $('#pricing-note').textContent = C.pricingNote || '';

    $('#pricing-list').innerHTML = (C.pricing || []).map(function (plan, i) {
      return '<article class="plan' + (plan.popular ? ' plan--popular' : '') + '">' +
        (plan.popular ? '<p class="plan__tag">' + esc(C.ui.popular) + '</p>' : '') +
        '<p class="plan__hours">' + esc(plan.hours) + '</p>' +
        '<h3 class="plan__title">' + esc(plan.title) + '</h3>' +
        '<p class="plan__price">' + esc(plan.price) + '</p>' +
        '<p class="plan__desc">' + esc(plan.description) + '</p>' +
        '<button class="btn btn--ghost plan__btn" type="button" data-book="' + i + '">' +
        esc(C.ui.book) + '</button>' +
        '</article>';
    }).join('');
  }

  /* ── Рендер: как проходит съёмка ─────────────────────────────────────────*/
  function renderProcess() {
    $('#process-num').textContent = C.processLabel || '04';
    $('#process-title').textContent = C.processTitle || 'Как проходит съёмка';
    $('#process-lead').textContent = C.processLead || '';

    $('#process-list').innerHTML = (C.process || []).map(function (item, i) {
      var num = (i + 1 < 10 ? '0' : '') + (i + 1);
      return '<li class="step">' +
        '<span class="step__num">' + num + '</span>' +
        '<h3 class="step__title">' + esc(item.step) + '</h3>' +
        '<p class="step__text">' + esc(item.text) + '</p>' +
        '</li>';
    }).join('');
  }

  /* ── Рендер: контакты и форма ────────────────────────────────────────────*/
  function renderContacts() {
    $('#contact-num').textContent = C.contactLabel || '05';
    $('#contact-title').textContent = C.contactTitle || 'Давайте поработаем';
    $('#contact-lead').textContent = C.contactLead || '';
    $('#form-title').textContent = C.formTitle || 'Заявка на съёмку';
    $('#form-note').textContent = C.formNote || '';

    var links = ['telegram', 'whatsapp', 'phone', 'email'].map(function (key) {
      var href = linkFor(key);
      if (!href) return '';
      return '<li><a class="contact-link" href="' + esc(href) + '"' +
        (isExternal(key) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
        icon(key) + '<span>' + esc(labelFor(key)) + '</span></a></li>';
    }).join('');

    $('#contact-buttons').innerHTML = links;
  }

  function renderForm() {
    var f = C.ui.form;
    var nameInput = $('#f-name');
    var contactInput = $('#f-contact');
    var dateInput = $('#f-date');
    var interest = $('#f-interest');

    $('label[for="f-name"]').innerHTML = esc(f.name.label) + ' <span aria-hidden="true">*</span>';
    $('label[for="f-contact"]').innerHTML = esc(f.contact.label) + ' <span aria-hidden="true">*</span>';
    $('label[for="f-date"]').textContent = f.date.label;
    $('label[for="f-interest"]').textContent = f.interest.label;

    nameInput.placeholder = f.name.placeholder;
    contactInput.placeholder = f.contact.placeholder;
    $('#form-hint').textContent = f.requiredHint;
    $('#form-submit').textContent = f.submit;
    $('#form-again').textContent = f.again;

    interest.innerHTML = '<option value="">' + esc(f.interest.other) + '</option>' +
      (C.pricing || []).map(function (plan) {
        return '<option value="' + esc(plan.title) + '">' +
          esc(plan.title + ' — ' + plan.hours + ', ' + plan.price) + '</option>';
      }).join('');

    // дата в прошлом недоступна
    var today = new Date();
    var iso = today.getFullYear() + '-' +
      String(today.getMonth() + 1).padStart(2, '0') + '-' +
      String(today.getDate()).padStart(2, '0');
    dateInput.min = iso;
  }

  function renderFooter() {
    $('#footer-name').textContent = C.photographerName;
    $('#footer-year').textContent = String(new Date().getFullYear());
    $('#footer-rights').textContent = C.ui.footer.rights;
    $('#footer-note').textContent = C.ui.footer.note;

    var socials = $('#footer-socials');
    socials.setAttribute('aria-label', C.ui.socialsLabel || 'Социальные сети');
    socials.innerHTML = ['telegram', 'whatsapp', 'instagram', 'email'].map(function (key) {
      return socialItem(key, 'social social--footer');
    }).join('');

    var toTop = $('#to-top');
    if (toTop) toTop.setAttribute('aria-label', C.ui.toTop || 'Наверх');

    var skip = $('#skip-link');
    if (skip) skip.textContent = C.ui.skipLink || 'Перейти к содержанию';
  }

  /* ── Лайтбокс ────────────────────────────────────────────────────────────*/
  function bigSrc(src) {
    // Для удалённых заглушек picsum просим кадр крупнее; локальные файлы
    // отдаём как есть — в лайтбоксе они и так в полном размере.
    if (!/picsum\.photos/.test(src)) return src;
    return src.replace(/\/(\d+)\/(\d+)(?=$|\?)/, '/1800/1200');
  }

  function initLightbox() {
    var dialog = $('#lightbox');
    var items = C.portfolio || [];
    if (!dialog || !items.length) return;

    var img = $('#lb-img');
    var caption = $('#lb-caption');
    var counter = $('#lb-counter');
    var total = items.length;
    var index = 0;
    var lastTrigger = null;
    var startX = null;
    var startY = null;

    dialog.setAttribute('aria-label', C.ui.lightbox.label);
    $('[data-lb-close]', dialog).setAttribute('aria-label', C.ui.lightbox.close);
    $('[data-lb-prev]', dialog).setAttribute('aria-label', C.ui.lightbox.prev);
    $('[data-lb-next]', dialog).setAttribute('aria-label', C.ui.lightbox.next);

    function paint() {
      var item = items[index];
      img.src = bigSrc(item.src);
      img.alt = item.alt || '';
      caption.textContent = item.caption || '';
      counter.textContent = (index + 1) + ' ' + C.ui.lightbox.of + ' ' + total;
    }

    function open(i, trigger) {
      index = ((i % total) + total) % total;
      lastTrigger = trigger || null;
      paint();
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      document.body.classList.add('is-locked');
    }

    function close() {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
      document.body.classList.remove('is-locked');
    }

    function step(delta) {
      index = ((index + delta) % total + total) % total;
      paint();
    }

    document.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.tile__btn') : null;
      if (!btn) return;
      open(parseInt(btn.getAttribute('data-index'), 10) || 0, btn);
    });

    $('[data-lb-close]', dialog).addEventListener('click', close);
    $('[data-lb-prev]', dialog).addEventListener('click', function () { step(-1); });
    $('[data-lb-next]', dialog).addEventListener('click', function () { step(1); });

    // клик по пустому месту вокруг фотографии — закрыть
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog || event.target.classList.contains('lightbox__stage')) close();
    });

    dialog.addEventListener('close', function () {
      document.body.classList.remove('is-locked');
      if (lastTrigger) lastTrigger.focus();
    });

    document.addEventListener('keydown', function (event) {
      if (!dialog.open) return;
      if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
      if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
    });

    // свайп на тач-устройствах
    dialog.addEventListener('pointerdown', function (event) {
      startX = event.clientX;
      startY = event.clientY;
    });
    dialog.addEventListener('pointerup', function (event) {
      if (startX === null) return;
      var dx = event.clientX - startX;
      var dy = event.clientY - startY;
      startX = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    });

    img.addEventListener('error', function () {
      img.alt = 'Фотография не загрузилась — попробуйте позже.';
    });
  }

  /* ── Форма заявки ────────────────────────────────────────────────────────*/
  function contactLinksHTML() {
    var parts = [];
    if (C.contacts.telegram) {
      parts.push('<a href="' + esc(C.contacts.telegram) + '" target="_blank" rel="noopener noreferrer">Telegram</a>');
    }
    if (C.contacts.whatsapp) {
      parts.push('<a href="' + esc(C.contacts.whatsapp) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>');
    }
    if (C.contacts.phone) {
      parts.push('<a href="' + esc(telHref(C.contacts.phone)) + '">' + esc(C.contacts.phone) + '</a>');
    }
    return parts.join(' · ');
  }

  function initForm() {
    var form = $('#lead-form');
    if (!form) return;

    var nameInput = $('#f-name');
    var contactInput = $('#f-contact');
    var dateInput = $('#f-date');
    var interestInput = $('#f-interest');
    var submit = $('#form-submit');
    var status = $('#form-status');
    var success = $('#form-success');
    var successText = $('#form-success-text');
    var again = $('#form-again');
    var f = C.ui.form;

    var endpoint = String(C.formEndpoint || '');
    var configured = endpoint.length > 0 && !/YOUR_ID/i.test(endpoint);

    function setError(input, message) {
      var box = document.getElementById(input.id + '-error');
      if (!box) return;
      if (message) {
        box.textContent = message;
        box.hidden = false;
        input.setAttribute('aria-invalid', 'true');
      } else {
        box.textContent = '';
        box.hidden = true;
        input.removeAttribute('aria-invalid');
      }
    }

    function validate() {
      var checks = [
        [nameInput, nameInput.value.trim().length >= 2 ? '' : f.name.error],
        [contactInput, contactInput.value.trim().length >= 3 ? '' : f.contact.error],
        [dateInput, (!dateInput.value || dateInput.value >= dateInput.min) ? '' : f.date.error]
      ];
      var firstInvalid = null;
      checks.forEach(function (pair) {
        setError(pair[0], pair[1]);
        if (pair[1] && !firstInvalid) firstInvalid = pair[0];
      });
      if (firstInvalid) firstInvalid.focus();
      return !firstInvalid;
    }

    function setStatus(html, isError) {
      status.innerHTML = html;
      status.classList.toggle('is-error', Boolean(isError));
    }

    [nameInput, contactInput, dateInput].forEach(function (input) {
      input.addEventListener('input', function () {
        if (input.getAttribute('aria-invalid') === 'true') setError(input, '');
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      setStatus('', false);

      if (!validate()) {
        setStatus(esc(f.requiredHint), true);
        return;
      }

      if (!configured) {
        setStatus(esc(f.notConfigured) + '<br>' + contactLinksHTML(), true);
        return;
      }

      submit.disabled = true;
      submit.textContent = f.sending;

      var payload = {
        name: nameInput.value.trim(),
        contact: contactInput.value.trim(),
        date: dateInput.value || '',
        interest: interestInput.value || '',
        _gotcha: ''
      };

      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        form.hidden = true;
        success.hidden = false;
        successText.textContent = f.success;
        success.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'center' });
      }).catch(function () {
        setStatus(esc(f.error) + '<br>' + contactLinksHTML(), true);
      }).finally(function () {
        submit.disabled = false;
        submit.textContent = f.submit;
      });
    });

    again.addEventListener('click', function () {
      form.reset();
      [nameInput, contactInput, dateInput].forEach(function (input) { setError(input, ''); });
      form.hidden = false;
      success.hidden = true;
      setStatus('', false);
      nameInput.focus();
    });
  }

  /* ── «Забронировать» → скролл к форме + подстановка тарифа ───────────────*/
  function initBooking() {
    document.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('[data-book]') : null;
      if (!btn) return;

      var plan = (C.pricing || [])[parseInt(btn.getAttribute('data-book'), 10)];
      var select = $('#f-interest');
      if (plan && select) {
        var exists = Array.prototype.some.call(select.options, function (option) {
          return option.value === plan.title;
        });
        if (!exists) select.appendChild(new Option(plan.title, plan.title));
        select.value = plan.title;
      }

      var target = $('#contact');
      if (!target) return;
      target.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'start' });

      if (window.matchMedia('(pointer: fine)').matches) {
        window.setTimeout(function () {
          var firstField = $('#f-name');
          if (firstField) firstField.focus({ preventScroll: true });
        }, motionOK() ? 700 : 60);
      }
    });
  }

  /* ── Шапка, кнопка «наверх» ──────────────────────────────────────────────*/
  function initScrollUI() {
    var header = $('#site-header');
    var toTop = $('#to-top');
    var ticking = false;

    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop;
      if (header) header.classList.toggle('is-solid', y > 40);
      if (toTop) toTop.classList.toggle('is-visible', y > 600);
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    update();

    if (toTop) {
      toTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: motionOK() ? 'smooth' : 'auto' });
      });
    }
  }

  /* ── Плавное появление секций ────────────────────────────────────────────*/
  function markReveal() {
    var groups = [
      $$('.section-head'),
      $$('.gallery__row'),
      $$('.about__figure, .about__body'),
      $$('.plan'),
      $$('.step'),
      $$('.contact__copy, .form-card'),
      $$('.site-footer__inner')
    ];

    groups.forEach(function (nodes) {
      nodes.forEach(function (node, i) {
        node.setAttribute('data-reveal', '');
        node.style.setProperty('--d', (i * 70) + 'ms');
      });
    });
  }

  function initReveal() {
    var nodes = $$('[data-reveal]');
    if (!nodes.length) return;

    if (!('IntersectionObserver' in window) || !motionOK()) {
      nodes.forEach(function (node) { node.classList.add('is-in'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

    nodes.forEach(function (node) { observer.observe(node); });
  }

  /* ── Если картинка не загрузилась — показываем подпись вместо иконки ─────*/
  function initImageFallback() {
    document.addEventListener('error', function (event) {
      var img = event.target;
      if (!img || img.tagName !== 'IMG') return;
      var tile = img.closest ? img.closest('.tile') : null;
      if (tile) tile.classList.add('is-broken');
    }, true);
  }

  /* ── Старт ───────────────────────────────────────────────────────────────*/
  function init() {
    applyTheme();

    renderHeader();
    renderHero();
    renderPortfolio();
    renderAbout();
    renderPricing();
    renderProcess();
    renderContacts();
    renderForm();
    renderFooter();

    syncMeta();
    hydrateIcons();

    markReveal();
    initReveal();

    initLightbox();
    initForm();
    initBooking();
    initScrollUI();
    initImageFallback();

    document.body.classList.add('is-ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();






