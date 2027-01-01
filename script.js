/* ==========================================================================
   NI18 — Core Runtime (zero-dependency, progressive enhancement)
   Handles theme toggle, swipeable <dialog> navigation drawer,
   sticky header elevation, active-route marking, reading progress fallback,
   back-to-top button, toast helper, and dynamic footer year.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'color-scheme';
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const sysDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  /* ---- 1. Color Scheme Toggle (two-state: system default vs literal override) ---- */
  function getStoredScheme() {
    try {
      const val = localStorage.getItem(STORAGE_KEY);
      return val === 'light' || val === 'dark' ? val : null;
    } catch {
      return null;
    }
  }

  function applyScheme(value) {
    if (!metaScheme) return;
    metaScheme.setAttribute('content', value || 'light dark');
  }

  function toggleColorScheme() {
    const stored = getStoredScheme();
    const systemScheme = sysDarkQuery.matches ? 'dark' : 'light';
    const currentRendered = stored || systemScheme;
    const target = currentRendered === 'dark' ? 'light' : 'dark';

    try {
      if (target === systemScheme) {
        localStorage.removeItem(STORAGE_KEY);
        applyScheme(null);
      } else {
        localStorage.setItem(STORAGE_KEY, target);
        applyScheme(target);
      }
    } catch {
      applyScheme(target);
    }
  }

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      applyScheme(getStoredScheme());
    }
  });

  /* ---- 2. Toast helper ---- */
  let toastTimer;
  window.ni18Toast = function (message) {
    let el = document.getElementById('ni18-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ni18-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', toggleColorScheme);
    });

    initActiveNav();
    initDrawer();
    initHeaderElevation();
    initBackToTop();
    initReadingProgressFallback();
    initFooterYear();
  });

  /* ---- 3. Active navigation indicator (complements build-time aria-current) ---- */
  function initActiveNav() {
    const pathname = window.location.pathname;
    const lastSeg = pathname.split('/').filter(Boolean).pop() || 'index.html';
    const isHome = lastSeg === 'index.html' || lastSeg === 'ni18';
    const isBlogPost = pathname.includes('/blogs/');

    document.querySelectorAll('.nav-link, .drawer-link').forEach((link) => {
      const href = link.getAttribute('href') || '';
      const [pathPart, hashPart] = href.split('#');
      if (hashPart) {
        link.removeAttribute('aria-current');
        link.classList.remove('active');
        return;
      }
      const linkPage = pathPart.split('/').pop();
      let isCurrent = false;
      if (isBlogPost && linkPage === 'blogs.html') {
        isCurrent = true;
      } else if (isHome && linkPage === 'index.html') {
        isCurrent = true;
      } else if (!isHome && !isBlogPost && linkPage === lastSeg) {
        isCurrent = true;
      }
      if (isCurrent) {
        link.setAttribute('aria-current', 'page');
        link.classList.add('active');
      } else {
        link.removeAttribute('aria-current');
        link.classList.remove('active');
      }
    });
  }

  /* ---- 4. Swipeable native <dialog> navigation drawer ---- */
  function initDrawer() {
    const drawer = document.getElementById('mobile-menu');
    const openBtn = document.querySelector('[data-drawer-open]');
    const closeBtn = document.querySelector('[data-drawer-close]');
    if (!drawer || !openBtn) return;

    const scroller = drawer.querySelector('.drawer-scroller');
    const sheet = drawer.querySelector('.drawer-sheet');
    if (!scroller || !sheet) return;

    const supportsScrollInitial = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('scroll-initial-target', 'nearest');
    const supportsTimeline = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline: scroll()');

    async function openDrawer() {
      if (typeof drawer.showModal !== 'function') {
        drawer.setAttribute('open', '');
        openBtn.setAttribute('aria-expanded', 'true');
        return;
      }
      if (drawer.open) return;
      drawer.showModal();
      openBtn.setAttribute('aria-expanded', 'true');

      if (!supportsScrollInitial) {
        scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      scroller.scrollTo({ left: 0, behavior: 'auto' });
    }

    function closeDrawer() {
      if (!drawer.open) return;
      if (typeof drawer.showModal !== 'function') {
        drawer.removeAttribute('open');
        openBtn.setAttribute('aria-expanded', 'false');
        return;
      }
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    }

    if (!supportsTimeline) {
      scroller.addEventListener('scroll', () => {
        const w = sheet.offsetWidth || 1;
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / w));
        drawer.style.setProperty('--drawer-backdrop', String(ratio));
      }, { passive: true });
    }

    const visibleThreshold = 1 / Math.max(window.innerWidth, 320);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        if (!entry || !drawer.open) return;
        if (entry.intersectionRatio < visibleThreshold) {
          drawer.close();
          openBtn.setAttribute('aria-expanded', 'false');
        } else if (entry.intersectionRatio >= 0.99) {
          openBtn.setAttribute('aria-expanded', 'true');
        }
      }, { root: drawer, threshold: [visibleThreshold, 0.99] });
      observer.observe(sheet);
    }

    openBtn.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);

    // Light-dismiss when clicking backdrop outside the sheet
    drawer.addEventListener('click', (event) => {
      if (!sheet.contains(event.target)) {
        closeDrawer();
      }
    });

    // Slide out cleanly on Escape
    drawer.addEventListener('cancel', (event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      }
    });

    // Close immediately on link click so navigation feels instant
    drawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        if (drawer.open) drawer.close();
        openBtn.setAttribute('aria-expanded', 'false');
      });
    });

    // Sync aria-expanded when closed natively (e.g., repeated Esc)
    drawer.addEventListener('close', () => {
      openBtn.setAttribute('aria-expanded', 'false');
    });

    // Close if viewport expands to desktop nav
    const desktopMQ = window.matchMedia('(min-width: 960px)');
    const onResize = (e) => {
      if (e.matches && drawer.open) {
        drawer.close();
        openBtn.setAttribute('aria-expanded', 'false');
      }
    };
    if (desktopMQ.addEventListener) desktopMQ.addEventListener('change', onResize);
  }

  /* ---- 5. Sticky header elevation ---- */
  function initHeaderElevation() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    const update = () => header.classList.toggle('scrolled', window.scrollY > 10);
    update();
    window.addEventListener('scroll', update, { passive: true });
  }

  /* ---- 6. Back-to-top button ---- */
  function initBackToTop() {
    const btn = document.getElementById('backToTopBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    const toggle = () => btn.classList.toggle('visible', window.scrollY > 420);
    toggle();
    window.addEventListener('scroll', toggle, { passive: true });
  }

  /* ---- 7. Reading progress fallback (when scroll-driven animations unsupported) ---- */
  function initReadingProgressFallback() {
    const fill = document.querySelector('.reading-progress-fill');
    if (!fill) return;
    if (typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline: scroll()')) return;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      fill.style.setProperty('--read-progress', String(pct));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
  }

  /* ---- 8. Footer year ---- */
  function initFooterYear() {
    const el = document.getElementById('currentYear');
    if (el) el.textContent = String(new Date().getFullYear());
  }
})();
