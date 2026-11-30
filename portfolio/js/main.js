/* ==========================================================================
   Portfólio — João Victor
   JavaScript vanilla (ES6+), organizado em módulos pequenos e independentes.
   ========================================================================== */
'use strict';

/* Configurações ----------------------------------------------------------- */

/**
 * Formulário de orçamento.
 * Quando o backend existir, informe a URL em `endpoint` (ex.: '/api/orcamentos').
 * O formulário envia um POST com JSON (veja buildQuotePayload).
 * Com `endpoint` vazio, nada é enviado: o visitante vê uma mensagem informativa.
 */
const QUOTE_FORM = {
  endpoint: '',
  timeoutMs: 15000,
};

/** Idioma padrão: o texto escrito no HTML. */
const DEFAULT_LANG = 'pt-BR';

/**
 * Textos usados apenas pelo JavaScript (o restante está no HTML).
 * As traduções ficam em js/i18n/<idioma>.js, com as mesmas chaves.
 */
const UI_TEXT = {
  'toast.soon': 'Este link será adicionado em breve.',
  'toast.copied': 'E-mail copiado para a área de transferência.',
  'toast.copyFail': 'Não foi possível copiar. Selecione o texto manualmente.',
  'lang.unavailable': 'A versão em inglês está em preparação. · English version coming soon.',
  'menu.open': 'Abrir menu',
  'menu.close': 'Fechar menu',
  'photo.alt': 'Fotografia profissional de João Victor',
  'form.err.required': 'Preencha este campo.',
  'form.err.email': 'Informe um e-mail válido.',
  'form.err.message': 'Descreva a sua necessidade em pelo menos 20 caracteres.',
  'form.status.invalid': 'Revise os campos destacados.',
  'form.status.sending': 'Enviando…',
  'form.status.success': 'Solicitação enviada! Retornarei o contato pelo e-mail informado.',
  'form.status.fail': 'Não foi possível enviar agora. Tente novamente em instantes.',
  'form.status.offline': 'Dados conferidos! O envio online será ativado em breve. Enquanto isso, entre em contato pelo e-mail abaixo.',
};

/* Utilitários ------------------------------------------------------------- */
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

/** Altura ocupada pelo cabeçalho fixo, usada para compensar a rolagem. */
const getHeaderOffset = () => {
  const header = $('#header');
  return header ? header.offsetHeight + 28 : 0;
};

/** Rola até um elemento, compensando o cabeçalho fixo. */
const scrollToElement = (target) => {
  const top = target.id === 'inicio'
    ? 0
    : target.getBoundingClientRect().top + window.scrollY - getHeaderOffset();
  window.scrollTo({ top, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
};

/** Executa a função no máximo uma vez por quadro de animação. */
const rafThrottle = (fn) => {
  let ticking = false;
  return (...args) => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      fn(...args);
      ticking = false;
    });
  };
};

/* Toast (avisos curtos) ---------------------------------------------------- */
const Toast = (() => {
  let timer;
  const show = (message) => {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('is-visible'), 3200);
  };
  return { show };
})();

/* Idiomas (i18n) -----------------------------------------------------------
   - Elementos com data-i18n="chave" têm o conteúdo traduzido.
   - data-i18n-attr="atributo:chave|atributo:chave" traduz atributos.
   - O português vem do próprio HTML; os outros idiomas ficam em
     window.I18N[<idioma>] (arquivos em js/i18n/). Chaves vazias usam o português.
   ------------------------------------------------------------------------- */
const I18n = (() => {
  const STORAGE_KEY = 'jv-lang';
  const dictionaries = window.I18N || {};
  const original = { text: new Map(), attr: new Map() };
  let current = DEFAULT_LANG;

  const parseAttrSpec = (el) => (el.dataset.i18nAttr || '')
    .split('|')
    .map((pair) => pair.split(':').map((part) => part.trim()))
    .filter(([attr, key]) => attr && key);

  const captureOriginal = () => {
    $$('[data-i18n]').forEach((el) => original.text.set(el, el.innerHTML));
    $$('[data-i18n-attr]').forEach((el) => {
      original.attr.set(el, parseAttrSpec(el).map(([attr]) => [attr, el.getAttribute(attr)]));
    });
  };

  const lookup = (lang, key) => {
    const value = dictionaries[lang]?.[key];
    return typeof value === 'string' && value.trim() ? value : null;
  };

  const hasTranslations = (lang) => lang === DEFAULT_LANG
    || Object.values(dictionaries[lang] || {}).some((v) => typeof v === 'string' && v.trim());

  const t = (key) => (current !== DEFAULT_LANG && lookup(current, key)) || UI_TEXT[key] || key;

  const apply = () => {
    original.text.forEach((html, el) => {
      el.innerHTML = (current !== DEFAULT_LANG && lookup(current, el.dataset.i18n)) || html;
    });
    original.attr.forEach((pairs, el) => {
      const keys = parseAttrSpec(el);
      pairs.forEach(([attr, value], i) => {
        const translated = current !== DEFAULT_LANG && lookup(current, keys[i][1]);
        if (translated) el.setAttribute(attr, translated);
        else if (value !== null) el.setAttribute(attr, value);
      });
    });
  };

  const updateButtons = () => {
    $$('.lang__btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === current));
    });
  };

  const setLanguage = (lang, { silent = false } = {}) => {
    if (!hasTranslations(lang)) {
      if (!silent) Toast.show(UI_TEXT['lang.unavailable']);
      return false;
    }
    current = lang;
    document.documentElement.lang = lang;
    apply();
    updateButtons();
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* armazenamento indisponível */ }
    document.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang } }));
    return true;
  };

  const init = () => {
    captureOriginal();
    $$('.lang__btn').forEach((btn) => {
      btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
    });

    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* armazenamento indisponível */ }
    if (saved && saved !== DEFAULT_LANG) setLanguage(saved, { silent: true });
  };

  return { init, t, setLanguage, get current() { return current; } };
})();

/* Cabeçalho: estado ao rolar ---------------------------------------------- */
function initHeader() {
  const header = $('#header');
  if (!header) return;
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 20);
  update();
  window.addEventListener('scroll', rafThrottle(update), { passive: true });
}

/* Menu mobile -------------------------------------------------------------- */
function initMobileMenu() {
  const toggle = $('#nav-toggle');
  const menu = $('#nav-menu');
  if (!toggle || !menu) return;

  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', I18n.t(open ? 'menu.close' : 'menu.open'));
    menu.classList.toggle('is-open', open);
  };

  toggle.addEventListener('click', () => setOpen(!isOpen()));

  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      setOpen(false);
      toggle.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (isOpen() && !event.target.closest('#header')) setOpen(false);
  });

  window.matchMedia('(min-width: 1025px)').addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });

  document.addEventListener('i18n:change', () => setOpen(isOpen()));
}

/* Rolagem suave com compensação do cabeçalho ------------------------------- */
function initSmoothScroll() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-placeholder-link')) return;

    const hash = link.getAttribute('href');
    if (hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;

    event.preventDefault();
    scrollToElement(target);
    history.replaceState(null, '', hash);
  });
}

/* Navegação ativa conforme a seção visível --------------------------------- */
function initActiveNav() {
  const links = $$('.nav__link[data-section]');
  const sectionIds = [...new Set(links.map((link) => link.dataset.section))];
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
  if (!sections.length) return;

  const setActive = (id) => {
    links.forEach((link) => {
      const active = link.dataset.section === id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  const update = () => {
    const line = window.scrollY + getHeaderOffset() + window.innerHeight * 0.25;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    let current = sections[0].id;

    sections.forEach((section) => {
      const top = section.getBoundingClientRect().top + window.scrollY;
      if (top <= line) current = section.id;
    });
    if (atBottom) current = sections[sections.length - 1].id;

    setActive(current);
  };

  update();
  window.addEventListener('scroll', rafThrottle(update), { passive: true });
  window.addEventListener('resize', rafThrottle(update));
}

/* Animações de entrada (IntersectionObserver) ------------------------------ */
function initReveal() {
  const items = $$('.reveal');
  const markRevealed = (el) => {
    el.classList.add('is-visible');
    // Depois da entrada, os cards voltam a usar as transições de hover
    el.addEventListener('transitionend', () => el.classList.add('is-revealed'), { once: true });
  };

  if (!('IntersectionObserver' in window) || reducedMotion.matches) {
    items.forEach((el) => el.classList.add('is-visible', 'is-revealed'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      markRevealed(entry.target);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  items.forEach((el) => observer.observe(el));
}

/* Serviços: pré-seleciona o tipo de projeto no formulário ------------------ */
function initServiceLinks() {
  const select = $('#q-type');
  if (!select) return;

  $$('[data-service]').forEach((link) => {
    link.addEventListener('click', () => {
      const option = $(`option[value="${link.dataset.service}"]`, select);
      if (!option) return;
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
}

/* Formulário de orçamento -------------------------------------------------- */
function initQuoteForm() {
  const form = $('#quote-form');
  if (!form) return;

  const status = $('#quote-status');
  const submit = $('button[type="submit"]', form);
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const MIN_MESSAGE = 20;

  const fields = {
    name: { input: $('#q-name'), validate: (v) => (v ? '' : 'form.err.required') },
    country: { input: $('#q-country'), validate: (v) => (v ? '' : 'form.err.required') },
    email: {
      input: $('#q-email'),
      validate: (v) => {
        if (!v) return 'form.err.required';
        return EMAIL_PATTERN.test(v) ? '' : 'form.err.email';
      },
    },
    projectType: { input: $('#q-type'), validate: (v) => (v ? '' : 'form.err.required') },
    deadline: { input: $('#q-deadline'), validate: (v) => (v ? '' : 'form.err.required') },
    message: {
      input: $('#q-message'),
      validate: (v) => {
        if (!v) return 'form.err.required';
        return v.length >= MIN_MESSAGE ? '' : 'form.err.message';
      },
    },
  };

  const setStatus = (key, type = '') => {
    if (!status) return;
    status.textContent = key ? I18n.t(key) : '';
    status.dataset.key = key || '';
    status.classList.toggle('is-success', type === 'success');
    status.classList.toggle('is-error', type === 'error');
  };

  /** Valida um campo, exibe a mensagem e retorna se está válido. */
  const checkField = ({ input, validate }) => {
    if (!input) return true;
    const errorKey = validate(input.value.trim());
    const field = input.closest('.field');
    const error = $(`#${input.id}-error`);

    field?.classList.toggle('is-invalid', Boolean(errorKey));
    input.setAttribute('aria-invalid', String(Boolean(errorKey)));
    if (error) {
      error.textContent = errorKey ? I18n.t(errorKey) : '';
      error.dataset.key = errorKey;
      if (errorKey) input.setAttribute('aria-describedby', error.id);
      else input.removeAttribute('aria-describedby');
    }
    return !errorKey;
  };

  // Validação ao sair do campo e correção em tempo real
  Object.values(fields).forEach((field) => {
    if (!field.input) return;
    field.input.addEventListener('blur', () => {
      if (field.input.value.trim()) checkField(field);
    });
    const revalidate = () => {
      if (field.input.closest('.field')?.classList.contains('is-invalid')) checkField(field);
    };
    field.input.addEventListener('input', revalidate);
    field.input.addEventListener('change', revalidate);
  });

  /** Dados enviados ao backend (formato JSON). */
  const buildQuotePayload = () => ({
    name: fields.name.input.value.trim(),
    company: $('#q-company')?.value.trim() || '',
    country: fields.country.input.value.trim(),
    email: fields.email.input.value.trim(),
    projectType: fields.projectType.input.value,
    deadline: fields.deadline.input.value,
    message: fields.message.input.value.trim(),
    language: I18n.current,
    page: window.location.href.split('#')[0],
    createdAt: new Date().toISOString(),
  });

  const sendQuote = async (payload) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), QUOTE_FORM.timeoutMs);
    try {
      const response = await fetch(QUOTE_FORM.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } finally {
      clearTimeout(timer);
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Anti-spam: robôs costumam preencher o campo escondido
    if ($('#q-website')?.value) {
      setStatus('form.status.success', 'success');
      form.reset();
      return;
    }

    const results = Object.values(fields).map(checkField);
    if (results.includes(false)) {
      setStatus('form.status.invalid', 'error');
      $('.field.is-invalid .field__input', form)?.focus();
      return;
    }

    const payload = buildQuotePayload();

    if (!QUOTE_FORM.endpoint) {
      // Backend ainda não configurado: os dados permanecem no formulário
      setStatus('form.status.offline', 'success');
      return;
    }

    submit.disabled = true;
    setStatus('form.status.sending');
    try {
      await sendQuote(payload);
      setStatus('form.status.success', 'success');
      form.reset();
    } catch {
      setStatus('form.status.fail', 'error');
    } finally {
      submit.disabled = false;
    }
  });

  // Atualiza mensagens visíveis quando o idioma muda
  document.addEventListener('i18n:change', () => {
    if (status?.dataset.key) status.textContent = I18n.t(status.dataset.key);
    $$('.field__error', form).forEach((error) => {
      if (error.dataset.key) error.textContent = I18n.t(error.dataset.key);
    });
  });
}

/* Links ainda não definidos (placeholders) --------------------------------- */
function initPlaceholderLinks() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-placeholder-link]');
    if (!link) return;
    event.preventDefault();
    Toast.show(link.dataset.message || I18n.t('toast.soon'));
  });
}

/* Copiar e-mail ------------------------------------------------------------ */
function initCopy() {
  $$('[data-copy]').forEach((button) => {
    button.addEventListener('click', async () => {
      const source = $(button.dataset.copy);
      if (!source) return;
      try {
        await navigator.clipboard.writeText(source.textContent.trim());
        Toast.show(I18n.t('toast.copied'));
      } catch {
        Toast.show(I18n.t('toast.copyFail'));
      }
    });
  });
}

/* Botão voltar ao topo ----------------------------------------------------- */
function initBackToTop() {
  const button = $('#to-top');
  if (!button) return;

  const update = () => button.classList.toggle('is-visible', window.scrollY > 640);
  update();
  window.addEventListener('scroll', rafThrottle(update), { passive: true });

  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', '#inicio');
  });
}

/* Brilho que acompanha o cursor nos cards ---------------------------------- */
function initSpotlight() {
  if (!finePointer.matches) return;
  $$('.spotlight').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}

/* Fotografia: carrega assets/images/joao-victor.png se existir ------------- */
function initPhoto() {
  const figure = $('.hero__photo');
  const src = figure?.dataset.photoSrc;
  if (!src) return;

  const img = new Image();
  img.className = 'hero__photo-img';
  img.alt = I18n.t('photo.alt');
  img.decoding = 'async';
  img.addEventListener('load', () => {
    figure.prepend(img);
    figure.classList.add('has-photo');
  }, { once: true });
  // Em caso de erro, o placeholder continua visível
  img.src = src;

  document.addEventListener('i18n:change', () => { img.alt = I18n.t('photo.alt'); });
}

/* Partículas de luz no hero ----------------------------------------------- */
function initParticles() {
  const container = $('#hero-particles');
  if (!container || reducedMotion.matches) return;

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < 22; i += 1) {
    const dot = document.createElement('span');
    dot.style.setProperty('--x', `${40 + Math.random() * 58}%`);
    dot.style.setProperty('--y', `${10 + Math.random() * 85}%`);
    dot.style.setProperty('--size', `${1 + Math.random() * 2.2}px`);
    dot.style.setProperty('--dur', `${5 + Math.random() * 7}s`);
    dot.style.setProperty('--delay', `${-Math.random() * 10}s`);
    fragment.appendChild(dot);
  }
  container.appendChild(fragment);
}

/* Notebook: linhas de código ---------------------------------------------- */
function initCodeLines() {
  const container = $('#editor-code');
  if (!container) return;

  // Cores da paleta JV: azul, marfim e variações de opacidade
  const palette = ['var(--c-accent)', 'var(--c-ivory)', 'var(--c-accent-text)', 'rgba(var(--rgb-ivory), 0.45)', 'var(--c-accent)', 'rgba(var(--rgb-ivory), 0.7)', 'var(--c-accent-text)', 'rgba(var(--rgb-ivory), 0.3)'];
  // Gerador pseudoaleatório determinístico: o desenho é sempre o mesmo
  let seed = 7;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const indentPattern = [0, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1, 0, 1, 2, 1, 0];
  const fragment = document.createDocumentFragment();

  indentPattern.forEach((indent) => {
    const line = document.createElement('div');
    line.className = 'code-line';

    const num = document.createElement('span');
    num.className = 'code-line__num';
    line.appendChild(num);

    if (indent) {
      const spacer = document.createElement('span');
      spacer.style.width = `${indent * 2.2}cqw`;
      spacer.style.flexShrink = '0';
      line.appendChild(spacer);
    }

    const segments = 1 + Math.floor(random() * 4);
    for (let s = 0; s < segments; s += 1) {
      const seg = document.createElement('span');
      seg.className = 'code-line__seg';
      seg.style.width = `${1.5 + random() * 6.5}cqw`;
      seg.style.background = palette[Math.floor(random() * palette.length)];
      seg.style.opacity = String(0.55 + random() * 0.45);
      line.appendChild(seg);
    }
    fragment.appendChild(line);
  });

  container.appendChild(fragment);
}

/* Notebook: poliedro em wireframe girando --------------------------------- */
function initPolyhedron() {
  const svg = $('#poly');
  if (!svg) return;

  const NS = 'http://www.w3.org/2000/svg';
  const phi = (1 + Math.sqrt(5)) / 2;
  const vertices = [
    [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
    [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
    [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
  ];

  // Arestas: pares de vértices com distância 2 (icosaedro)
  const edges = [];
  for (let a = 0; a < vertices.length; a += 1) {
    for (let b = a + 1; b < vertices.length; b += 1) {
      const d = Math.hypot(...vertices[a].map((v, i) => v - vertices[b][i]));
      if (Math.abs(d - 2) < 0.01) edges.push([a, b]);
    }
  }

  const lines = edges.map(() => svg.appendChild(document.createElementNS(NS, 'line')));
  const dots = vertices.map(() => {
    const c = svg.appendChild(document.createElementNS(NS, 'circle'));
    c.setAttribute('r', '2.2');
    return c;
  });

  const scale = 46;
  const render = (time) => {
    const ay = time * 0.00045;
    const ax = 0.45 + Math.sin(time * 0.0003) * 0.25;
    const [sy, cy, sx, cx] = [Math.sin(ay), Math.cos(ay), Math.sin(ax), Math.cos(ax)];

    const projected = vertices.map(([x, y, z]) => {
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y1 = y * cx - z1 * sx;
      const z2 = y * sx + z1 * cx;
      return [x1 * scale, y1 * scale, z2];
    });

    edges.forEach(([a, b], i) => {
      const line = lines[i];
      line.setAttribute('x1', projected[a][0].toFixed(2));
      line.setAttribute('y1', projected[a][1].toFixed(2));
      line.setAttribute('x2', projected[b][0].toFixed(2));
      line.setAttribute('y2', projected[b][1].toFixed(2));
      // Arestas do fundo ficam mais apagadas, criando profundidade
      line.style.opacity = (0.35 + ((projected[a][2] + projected[b][2]) / 2 + phi) / (2 * phi) * 0.65).toFixed(2);
    });
    dots.forEach((dot, i) => {
      dot.setAttribute('cx', projected[i][0].toFixed(2));
      dot.setAttribute('cy', projected[i][1].toFixed(2));
    });
  };

  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    render(2000);
    return;
  }

  let frame = null;
  const loop = (time) => {
    render(time);
    frame = requestAnimationFrame(loop);
  };

  // Só anima enquanto o notebook está visível
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && frame === null) frame = requestAnimationFrame(loop);
    else if (!entry.isIntersecting && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
  }).observe(svg);

  render(2000);
}

/* Notebook: leve inclinação acompanhando o cursor -------------------------- */
function initLaptopTilt() {
  const hero = $('.hero');
  const rig = $('.laptop__rig');
  if (!hero || !rig || !finePointer.matches || reducedMotion.matches) return;

  hero.addEventListener('pointermove', rafThrottle((event) => {
    const rect = hero.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    rig.style.setProperty('--ry', `${(px * 6).toFixed(2)}deg`);
    rig.style.setProperty('--rx', `${(-py * 4).toFixed(2)}deg`);
  }));

  hero.addEventListener('pointerleave', () => {
    rig.style.setProperty('--ry', '0deg');
    rig.style.setProperty('--rx', '0deg');
  });
}

/* Ano atual no rodapé ------------------------------------------------------ */
function initYear() {
  const el = $('#year');
  if (el) el.textContent = String(new Date().getFullYear());
}

/* Inicialização ------------------------------------------------------------ */
document.addEventListener('DOMContentLoaded', () => {
  I18n.init();
  initHeader();
  initMobileMenu();
  initSmoothScroll();
  initActiveNav();
  initReveal();
  initServiceLinks();
  initQuoteForm();
  initPlaceholderLinks();
  initCopy();
  initBackToTop();
  initSpotlight();
  initPhoto();
  initParticles();
  initCodeLines();
  initPolyhedron();
  initLaptopTilt();
  initYear();
});
