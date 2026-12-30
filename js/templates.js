/**
 * Shared Template Loader & Interactive UI Controller
 * - Loads templates/header.html, templates/menu.html, templates/footer.html via fetch() on http(s)://
 * - Falls back seamlessly to window.SITE_TEMPLATES (js/templates-data.js) on file:// or if fetch fails
 *   so the menu/header/footer ALWAYS render reliably everywhere.
 */
(function () {
  'use strict';

  function getCurrentSlug() {
    var path = window.location.pathname || '';
    var file = path.split('/').pop();
    if (!file || file.length === 0) return 'index.html';
    return file.toLowerCase();
  }

  async function loadTemplate(containerId, key, url) {
    var el = document.getElementById(containerId);
    if (!el) return null;

    var useFetch = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (useFetch) {
      try {
        var res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        el.innerHTML = await res.text();
        return el;
      } catch (err) {
        // Fall through to bundled template data
      }
    }

    if (window.SITE_TEMPLATES && window.SITE_TEMPLATES[key]) {
      el.innerHTML = window.SITE_TEMPLATES[key];
      return el;
    }

    return null;
  }

  function highlightActiveMenu() {
    var current = getCurrentSlug();
    var links = document.querySelectorAll('#primary-menu a');
    links.forEach(function (link) {
      var href = (link.getAttribute('href') || '').toLowerCase();
      if (href === current) {
        var li = link.closest('li');
        if (li) li.classList.add('current-menu-item');
        var parentSub = link.closest('.sub-menu');
        if (parentSub) {
          var parentLi = parentSub.closest('.menu-item-has-children');
          if (parentLi) parentLi.classList.add('current-menu-ancestor');
        }
      }
    });
  }

  function initMenuBehavior() {
    var toggle = document.getElementById('mobile-menu-toggle');
    var nav = document.querySelector('.navigation');
    var navBar = document.getElementById('site-nav-bar');

    if (toggle && nav) {
      toggle.addEventListener('click', function () {
        var isOpen = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    // Mobile submenu accordion (first tap opens submenu, second tap navigates)
    var parentItems = document.querySelectorAll('#primary-menu > .menu-item-has-children');
    parentItems.forEach(function (item) {
      var anchor = item.querySelector(':scope > a');
      if (!anchor) return;
      anchor.addEventListener('click', function (e) {
        if (window.innerWidth <= 768) {
          if (!item.classList.contains('is-submenu-open')) {
            e.preventDefault();
            parentItems.forEach(function (other) {
              if (other !== item) other.classList.remove('is-submenu-open');
            });
            item.classList.add('is-submenu-open');
          }
        }
      });
    });

    // Close open mobile dropdowns when clicking outside
    document.addEventListener('click', function (e) {
      if (navBar && !navBar.contains(e.target)) {
        parentItems.forEach(function (item) { item.classList.remove('is-submenu-open'); });
      }
    });

    // Sticky navigation bar
    if (navBar) {
      var headerEl = document.getElementById('site-header');
      var spacer = document.createElement('div');
      spacer.className = 'nav-spacer';
      spacer.hidden = true;
      navBar.parentNode.insertBefore(spacer, navBar.nextSibling);

      window.addEventListener('scroll', function () {
        var trigger = headerEl ? headerEl.offsetHeight : 120;
        if (window.scrollY > trigger) {
          navBar.classList.add('is-sticky');
          spacer.hidden = false;
        } else {
          navBar.classList.remove('is-sticky');
          spacer.hidden = true;
        }
      }, { passive: true });
    }
  }

  function initScrollUp() {
    var btn = document.getElementById('scrollup');
    if (!btn) return;
    window.addEventListener('scroll', function () {
      if (window.scrollY > 180) {
        btn.classList.add('show');
      } else {
        btn.classList.remove('show');
      }
    }, { passive: true });

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function initSlider(root, slideSelector, dotSelector, intervalMs) {
    if (!root) return;
    var slides = root.querySelectorAll(slideSelector);
    if (slides.length <= 1) return;
    var dots = dotSelector ? root.querySelectorAll(dotSelector) : [];
    var prevBtn = root.querySelector('.slider-prev');
    var nextBtn = root.querySelector('.slider-next');

    var index = 0;
    var timer = null;

    function goTo(i) {
      index = (i + slides.length) % slides.length;
      slides.forEach(function (slide, idx) {
        slide.classList.toggle('is-active', idx === index);
      });
      dots.forEach(function (dot, idx) {
        dot.classList.toggle('is-active', idx === index);
      });
    }

    function startAuto() {
      stopAuto();
      timer = setInterval(function () {
        goTo(index + 1);
      }, intervalMs);
    }

    function stopAuto() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', function () { goTo(index - 1); startAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goTo(index + 1); startAuto(); });
    dots.forEach(function (dot, idx) {
      dot.addEventListener('click', function () { goTo(idx); startAuto(); });
    });

    root.addEventListener('mouseenter', stopAuto);
    root.addEventListener('mouseleave', startAuto);
    startAuto();
  }

  function initClientFilter() {
    var filterBars = document.querySelectorAll('.esg-filters-bar');
    filterBars.forEach(function (bar) {
      var section = bar.closest('section') || document;
      var buttons = bar.querySelectorAll('.filter-btn');
      var cards = section.querySelectorAll('.client-esg-card');
      if (!buttons.length || !cards.length) return;

      buttons.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var filter = btn.getAttribute('data-filter');
          buttons.forEach(function (b) { b.classList.remove('is-active'); });
          btn.classList.add('is-active');

          cards.forEach(function (card) {
            var category = card.getAttribute('data-category');
            if (filter === 'all' || category === filter) {
              card.classList.remove('is-hidden');
            } else {
              card.classList.add('is-hidden');
            }
          });
        });
      });
    });
  }

  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) return;
    if (!('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    items.forEach(function (el) { obs.observe(el); });
  }

  function initContactForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var status = document.getElementById('contact-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (form.querySelector('[name="name"]') || {}).value || '';
      var email = (form.querySelector('[name="email"]') || {}).value || '';
      var subject = (form.querySelector('[name="subject"]') || {}).value || 'Website Inquiry';
      var message = (form.querySelector('[name="message"]') || {}).value || '';
      if (!name.trim() || !email.trim()) {
        if (status) status.textContent = 'Please enter your name and email address.';
        return;
      }
      var mailto = 'mailto:info@samratforgings.com?subject=' +
        encodeURIComponent(subject + ' - from ' + name) +
        '&body=' + encodeURIComponent(message + '\n\nFrom: ' + name + ' (' + email + ')');
      if (status) {
        status.textContent = 'Thank you! Opening your email client to send the message to info@samratforgings.com.';
      }
      window.location.href = mailto;
    });
  }

  async function boot() {
    await Promise.all([
      loadTemplate('site-header', 'header', 'templates/header.html'),
      loadTemplate('site-menu', 'menu', 'templates/menu.html'),
      loadTemplate('site-footer', 'footer', 'templates/footer.html')
    ]);
    highlightActiveMenu();
    initMenuBehavior();
    initScrollUp();
    initSlider(document.getElementById('hero-slider'), '.hero-slide', '.slider-dot', 6000);
    document.querySelectorAll('.inner-slider').forEach(function (el) {
      initSlider(el, '.inner-slide', '.slider-dot', 5000);
    });
    initClientFilter();
    initReveal();
    initContactForm();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
