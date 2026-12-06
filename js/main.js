/* Вся интерактивность визитки: данные, меню, частицы и запись в бота. */

(function () {
  'use strict';

  const data = window.SITE_DATA || {};
  const cfg = window.BOOKING_CONFIG || {};
  let lastBookingId = '';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function put(selector, value) {
    $$(selector).forEach((el) => {
      if (value !== undefined && value !== null && value !== '') el.textContent = value;
    });
  }

  function localISO(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  /* ---------- Данные мастера ---------- */

  const master = data.master || {};
  put('[data-initials]', master.initials);
  put('[data-master-name]', master.name);
  put('[data-master-role]', master.role);
  put('[data-footer-name]', master.name);
  put('[data-subtitle]', master.subtitle);
  put('[data-about-title]', master.aboutTitle);
  put('[data-bio]', master.bio);
  put('[data-address]', master.address);
  put('[data-address-short]', master.addressShort);
  put('[data-phone-text]', master.phone);
  put('[data-vk-text]', master.vkLabel);
  put('[data-booking-title]', (data.booking || {}).title);
  put('[data-booking-lead]', (data.booking || {}).lead);
  put('[data-success-title]', (data.booking || {}).successTitle);
  put('[data-success-text]', (data.booking || {}).successText);
  put('[data-year]', String(new Date().getFullYear()));

  if (master.tagline) {
    $$('[data-tagline]').forEach((el) => {
      const value = master.tagline[Number(el.dataset.tagline)];
      if (value) el.textContent = value;
    });
  }

  $$('[data-vk]').forEach((a) => { if (master.vk) a.href = master.vk; });
  $$('[data-phone]').forEach((a) => { if (master.phoneHref) a.href = master.phoneHref; });
  $$('[data-phone-2]').forEach((a) => { if (master.phoneHref) a.href = master.phoneHref; });
  $$('[data-map]').forEach((a) => { if (master.mapUrl) a.href = master.mapUrl; });

  if (Array.isArray(data.features)) {
    const list = $('[data-features]');
    if (list) {
      list.textContent = '';
      data.features.forEach((item) => {
        const li = document.createElement('li');
        const num = document.createElement('span');
        num.className = 'hero__num';
        num.textContent = item.n;
        const body = document.createElement('div');
        const h = document.createElement('h2');
        h.textContent = item.title;
        const p = document.createElement('p');
        p.textContent = item.text;
        body.append(h, p);
        li.append(num, body);
        list.append(li);
      });
    }
  }

  if (Array.isArray(master.timeline)) {
    const list = $('[data-timeline]');
    if (list) {
      list.textContent = '';
      master.timeline.forEach((item) => {
        const li = document.createElement('li');
        const year = document.createElement('span');
        year.textContent = item.year;
        const p = document.createElement('p');
        p.textContent = item.text;
        li.append(year, p);
        list.append(li);
      });
    }
  }

  if (Array.isArray(master.hours)) {
    const list = $('[data-hours]');
    if (list) {
      list.textContent = '';
      master.hours.forEach((item) => {
        const li = document.createElement('li');
        const day = document.createElement('span');
        day.textContent = item.day;
        const time = document.createElement('span');
        time.textContent = item.time;
        li.append(day, time);
        list.append(li);
      });
    }
  }

  const serviceSelect = $('#clientService');
  const customServiceField = $('#customServiceField');
  const customServiceInput = $('#clientCustomService');

  function syncCustomService() {
    const isCustom = !!serviceSelect && serviceSelect.value === 'custom';
    if (customServiceField) customServiceField.hidden = !isCustom;
    if (!isCustom) {
      if (customServiceInput) customServiceInput.value = '';
      const error = $('[data-error-for="customService"]');
      if (error) error.textContent = '';
      if (customServiceField) customServiceField.classList.remove('has-error');
    }
  }
  if (serviceSelect) serviceSelect.addEventListener('change', syncCustomService);
  syncCustomService();

  if (Array.isArray(data.services) && serviceSelect) {
    serviceSelect.textContent = '';
    const first = document.createElement('option');
    first.value = '';
    first.textContent = 'Выберите услугу';
    serviceSelect.append(first);
    data.services.forEach((item) => {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = `${item.name} · ${item.price}`;
      serviceSelect.append(option);
    });

    const list = $('[data-services]');
    if (list) {
      list.textContent = '';
      data.services.forEach((item) => {
        const li = document.createElement('li');
        const main = document.createElement('div');
        main.className = 'price-list__main';
        const h = document.createElement('h3');
        h.textContent = item.name;
        main.append(h);
        const details = [item.description];
        if (item.duration) details.push(`Длительность: ${item.duration}`);
        const detail = details.filter(Boolean).join(' ');
        if (detail) {
          const p = document.createElement('p');
          p.textContent = detail;
          main.append(p);
        }
        const time = document.createElement('span');
        time.className = 'price-list__time';
        time.textContent = item.duration || '';
        const price = document.createElement('span');
        price.className = 'price-list__price';
        if (/договорённости/i.test(item.price || '')) price.classList.add('price-list__price--agreed');
        price.textContent = item.price;
        const pick = document.createElement('button');
        pick.type = 'button';
        pick.className = 'price-list__pick';
        pick.dataset.pick = item.id;
        pick.innerHTML = 'ВЫБРАТЬ <svg class="icon"><use href="#i-arrow"/></svg>';
        li.append(main, time, price, pick);
        list.append(li);
      });
    }
  }

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }

  /* ---------- Шапка и мобильное меню ---------- */

  const header = $('#siteHeader');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const toggle = $('#menuToggle');
  const mobileNav = $('#mobileNav');
  function closeMenu(restoreFocus) {
    if (!mobileNav.classList.contains('is-open')) return;
    mobileNav.classList.remove('is-open');
    mobileNav.setAttribute('aria-hidden', 'true');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Открыть меню');
    document.body.classList.remove('is-locked');
    if (restoreFocus) toggle.focus();
  }
  if (toggle && mobileNav) {
    toggle.addEventListener('click', () => {
      const open = !mobileNav.classList.contains('is-open');
      mobileNav.classList.toggle('is-open', open);
      mobileNav.setAttribute('aria-hidden', String(!open));
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      document.body.classList.toggle('is-locked', open);
      if (open) {
        const first = $('a', mobileNav);
        if (first) first.focus();
      }
    });
    $$('a', mobileNav).forEach((link) => link.addEventListener('click', () => closeMenu(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu(true);
    });
  }

  const navLinks = $$('.nav a');
  const sections = $$('main section[id]');
  if ('IntersectionObserver' in window && navLinks.length) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      navLinks.forEach((link) => {
        const active = link.getAttribute('href') === `#${visible.target.id}`;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    sections.forEach((section) => observer.observe(section));
  }

  /* ---------- Фон: видео + частицы ---------- */

  const hero = $('.hero');
  const video = $('#heroVideo');
  if (video && hero) {
    const revealVideo = () => {
      if (video.readyState >= 2) hero.classList.add('has-video');
      const play = video.play();
      if (play && typeof play.catch === 'function') play.catch(() => {});
    };
    video.addEventListener('canplay', revealVideo, { once: true });
    revealVideo();
  }

  function initParticles(canvas) {
    const ctx = canvas && canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let particles = [];
    let frame = null;
    let visible = true;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!particles.length) {
        particles = Array.from({ length: 65 }, (_, i) => ({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.7 + Math.random() * 1.9,
          vx: (Math.random() - 0.5) * 0.24,
          vy: -0.08 - Math.random() * 0.26,
          a: 0.25 + Math.random() * 0.6,
          twinkle: Math.random() * Math.PI * 2,
          white: i % 5 === 0
        }));
      }
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        const alpha = reduced ? p.a : p.a * (0.65 + 0.35 * Math.sin(p.twinkle));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.white ? '#ffffff' : '#ff5cff';
        ctx.shadowColor = p.white ? '#ffffff' : '#ff00ff';
        ctx.shadowBlur = p.r * 5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    }

    function tick() {
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.twinkle += 0.02;
        if (p.y < -10) { p.y = height + 10; p.x = Math.random() * width; }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
      });
      draw();
      frame = window.requestAnimationFrame(tick);
    }

    function sync() {
      const shouldRun = visible && !document.hidden && !reduced;
      if (shouldRun && frame === null) frame = window.requestAnimationFrame(tick);
      if (!shouldRun && frame !== null) {
        window.cancelAnimationFrame(frame);
        frame = null;
        draw();
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window && hero) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        sync();
      }, { threshold: 0.01 }).observe(hero);
    }
    sync();
  }
  initParticles($('#particles'));

  /* ---------- Форма записи ---------- */

  const form = $('#bookingForm');
  const status = $('#formStatus');
  const submitBtn = $('#submitBtn');
  const success = $('#bookingSuccess');
  const dateInput = $('#clientDate');
  const today = localISO(new Date());
  if (dateInput) {
    dateInput.min = today;
    dateInput.value = today;
  }

  function setStatus(message, kind) {
    if (!status) return;
    status.textContent = message || '';
    status.classList.remove('is-error', 'is-success');
    if (kind) status.classList.add(`is-${kind}`);
  }

  function clearErrors() {
    $$('.field__error').forEach((el) => { el.textContent = ''; });
    $$('.field').forEach((el) => el.classList.remove('has-error'));
  }

  function showError(field, message) {
    const el = $(`[data-error-for="${field}"]`);
    if (el) el.textContent = message;
    const wrapper = el && el.closest('.field');
    if (wrapper) wrapper.classList.add('has-error');
  }

  function validate(values) {
    clearErrors();
    const errors = [];
    if (values.name.length < 2) errors.push(['name', 'Укажите имя — от 2 символов.']);
    if (values.phone.replace(/\D/g, '').length < 10) errors.push(['phone', 'Укажите телефон — не менее 10 цифр.']);
    if (!values.service) errors.push(['service', 'Выберите услугу из списка.']);
    if (values.service === 'custom' && !values.customService) errors.push(['customService', 'Опишите, какую услугу вы хотите предложить.']);
    if (!values.date || values.date < today) errors.push(['date', 'Выберите дату не раньше сегодняшней.']);
    if (!values.time) errors.push(['time', 'Выберите удобное время.']);
    errors.forEach(([field, message]) => showError(field, message));
    if (errors.length && form) {
      const firstField = $(`[name="${errors[0][0]}"]`, form);
      if (firstField) firstField.focus();
    }
    return errors.length === 0;
  }

  function messageText(values) {
    const service = values.service === 'custom' && values.customService
      ? `Предложить свою: ${values.customService}`
      : (values.serviceName || values.service);
    return [
      '💈 Новая заявка с сайта мастера',
      `Заявка №: ${values.bookingId || '—'}`,
      `Имя: ${values.name}`,
      `Телефон: ${values.phone}`,
      `Услуга: ${service}`,
      `Дата: ${values.date}`,
      `Время: ${values.time}`,
      `Комментарий: ${values.comment || '—'}`,
      'Источник: QR-визитка',
      `Страница: ${location.href}`
    ].join('\n');
  }

  function fallback(values) {
    let extra = $('#formFallback');
    if (!extra) {
      extra = document.createElement('div');
      extra.id = 'formFallback';
      extra.className = 'form__fallback';
      if (status) status.after(extra);
    }
    extra.textContent = '';
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'btn btn--glass';
    copy.textContent = 'СКОПИРОВАТЬ ЗАЯВКУ';
    copy.addEventListener('click', async () => {
      const text = messageText(values);
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = 'СКОПИРОВАНО';
      } catch (error) {
        const area = document.createElement('textarea');
        area.value = text;
        document.body.append(area);
        area.select();
        document.execCommand('copy');
        area.remove();
        copy.textContent = 'СКОПИРОВАНО';
      }
    });
    extra.append(copy);
  }

  function readValues() {
    const selected = serviceSelect && serviceSelect.value;
    return {
      bookingId: `BK-${Date.now().toString(36).toUpperCase()}`,
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      service: selected,
      serviceName: selected && serviceSelect.selectedOptions[0] ? serviceSelect.selectedOptions[0].textContent : '',
      customService: customServiceInput ? customServiceInput.value.trim() : '',
      date: form.elements.date.value,
      time: form.elements.time.value,
      comment: form.elements.comment.value.trim(),
      website: form.elements.website.value,
      source: 'qr-visit-card'
    };
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const values = readValues();
      if (values.website) return;
      if (!validate(values)) {
        setStatus('Проверьте выделенные поля.', 'error');
        return;
      }

      const original = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span>ОТПРАВЛЯЕМ…</span>';
      setStatus('Отправляем заявку…');

      try {
        if (location.protocol === 'file:') {
          throw new Error('Откройте сайт через npm start — иначе заявка не может уйти в бот.');
        }
        const endpoint = cfg.endpoint || '/api/booking';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values)
        });
        const result = await response.json().catch(() => ({ ok: false, error: 'Сервер вернул некорректный ответ.' }));
        if (!response.ok || !result.ok) throw new Error(result.error || 'Не удалось отправить заявку.');

        form.hidden = true;
        const existing = $('#formFallback');
        if (existing) existing.remove();
        if (success) success.hidden = false;
        lastBookingId = values.bookingId;
        $$('[data-vk-community]').forEach((a) => {
          const base = master.vkCommunityUrl || '';
          if (!base) { a.hidden = true; return; }
          const join = base.includes('?') ? '&' : '?';
          a.href = `${base}${join}ref=site_${encodeURIComponent(lastBookingId)}`;
          a.hidden = false;
        });
        setStatus('', 'success');
      } catch (error) {
        setStatus(`${error.message || 'Ошибка отправки.'} Данные можно скопировать.`, 'error');
        fallback(values);
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = original;
      }
    });

    const reset = $('#resetForm');
    if (reset) {
      reset.addEventListener('click', () => {
        form.reset();
        success.hidden = true;
        form.hidden = false;
        if (dateInput) dateInput.value = today;
        syncCustomService();
        const existing = $('#formFallback');
        if (existing) existing.remove();
        clearErrors();
        setStatus('');
      });
    }

    document.addEventListener('click', (event) => {
      const pick = event.target.closest('[data-pick]');
      if (!pick || !serviceSelect) return;
      serviceSelect.value = pick.dataset.pick;
      syncCustomService();
      $('#booking').scrollIntoView({ behavior: 'smooth', block: 'start' });
      setStatus(serviceSelect.value === 'custom'
        ? 'Опишите свою услугу в появившемся поле.'
        : `Выбрана услуга: ${serviceSelect.selectedOptions[0].textContent}`, 'success');
      const existing = $('#formFallback');
      if (existing) existing.remove();
    });
  }
})();
