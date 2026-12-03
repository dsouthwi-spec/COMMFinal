/* All the ways I see Sheldon: interactions and motion.
   Everything on the page is already in the HTML, so if this file fails to load
   the photos, illustrations, essay and the book's cover are all still visible
   (the <head> switches motion off again after 3 seconds). */
(function () {
  'use strict';

  window.sheldonReady = true;

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;
  var motion = root.classList.contains('motion') && !reduceMotion.matches && hasIO;
  if (!motion) root.classList.remove('motion');

  var each = function (sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ---------- 1. Split interludes and the pull quote into words ----------
     Screen readers get the sentence once, from a hidden copy; the visible words are decorative. */
  if (motion) {
    each('[data-words]', function (el) {
      var target = el.querySelector('p') || el;
      var text = target.textContent.trim();
      var words = text.split(/\s+/);
      var sr = document.createElement('span');
      sr.className = 'sr-only';
      sr.textContent = text;
      var vis = document.createElement('span');
      vis.setAttribute('aria-hidden', 'true');
      words.forEach(function (w, i) {
        var s = document.createElement('span');
        s.className = 'w';
        s.style.setProperty('--i', i);
        s.textContent = w;
        vis.appendChild(s);
        if (i < words.length - 1) vis.appendChild(document.createTextNode(' '));
      });
      target.textContent = '';
      target.appendChild(sr);
      target.appendChild(vis);
      target.style.setProperty('--n', words.length);
    });
  }

  /* ---------- 2. Scroll engine: writes --p (0 entering at the bottom, 1 leaving at the top) ---------- */
  var tracked = Array.prototype.slice.call(document.querySelectorAll('[data-scroll]'));
  var active = new Set();
  var bar = document.getElementById('bar');
  var barProgress = document.getElementById('bar-progress');
  var ticking = false;

  var measure = function (el, vh) {
    var r = el.getBoundingClientRect();
    var p = el.getAttribute('data-scroll') === 'exit'
      ? -r.top / r.height                           // the opening: 0 at rest, 1 once scrolled past
      : (vh - r.top) / (vh + r.height);
    el.style.setProperty('--p', clamp(p, 0, 1).toFixed(4));
  };

  var update = function () {
    ticking = false;
    var vh = window.innerHeight;
    if (motion) active.forEach(function (el) { measure(el, vh); });
    var max = root.scrollHeight - vh;
    var y = window.scrollY || window.pageYOffset;
    if (barProgress) barProgress.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
    if (bar) bar.classList.toggle('show', y > vh * 0.75);
  };
  var request = function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  if (motion) {
    var vh0 = window.innerHeight;
    tracked.forEach(function (el) { measure(el, vh0); });
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) active.add(e.target); else { active.delete(e.target); measure(e.target, window.innerHeight); }
      });
      request();
    }, { rootMargin: '20% 0px 20% 0px' });
    tracked.forEach(function (el) { sio.observe(el); });
  }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  update();

  /* ---------- 3. Where am I: section name and photo count in the top bar ---------- */
  var secEl = document.getElementById('bar-sec');
  var countEl = document.getElementById('bar-count');
  if (hasIO && secEl && countEl) {
    var section = '', photo = '';
    var swap = function (el, text) {
      if (el.textContent === text) return;
      el.textContent = text;
      if (motion && el.animate) {
        el.animate([{ opacity: 0, transform: 'translateY(.5em)' }, { opacity: 1, transform: 'none' }],
          { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    };
    var showWhere = function () {
      swap(secEl, section);
      swap(countEl, section === 'Everywhere I looked' && photo ? 'Photo ' + photo + ' of 14' : '');
    };
    var middle = { rootMargin: '-48% 0px -48% 0px' };
    var secIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) section = e.target.getAttribute('data-label'); });
      showWhere();
    }, middle);
    each('[data-label]', function (s) { secIO.observe(s); });
    var photoIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) photo = e.target.getAttribute('data-n'); });
      showWhere();
    }, middle);
    each('[data-n]', function (s) { photoIO.observe(s); });
  }

  /* ---------- 4. Headings and lists reveal once; numbers count up ---------- */
  var countUp = function (dd) {
    var to = +dd.getAttribute('data-count');
    if (to < 2) return;
    var t0 = null, D = 1600;
    var step = function (ts) {
      if (t0 === null) t0 = ts;
      var t = Math.min(1, (ts - t0) / D);
      dd.textContent = Math.round(to * (1 - Math.pow(1 - t, 4)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (motion) {
    each('.tools[data-reveal] li, .sheets li, .numbers[data-reveal] > div', function (li) {
      li.style.setProperty('--i', Array.prototype.indexOf.call(li.parentNode.children, li));
    });
    var kept = document.querySelector('.cull .kept');
    if (kept) kept.style.setProperty('--i', 8);
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        rio.unobserve(e.target);
        if (e.target.classList.contains('numbers')) each('.numbers dd[data-count]', countUp);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
    each('[data-reveal]', function (el) { rio.observe(el); });
  }

  /* ---------- 5. Before / after slider (mouse, touch, keyboard) ---------- */
  var cmp = document.getElementById('compare');
  var range = document.getElementById('compare-range');
  if (cmp && range) {
    var touched = false;
    var setPos = function (v) {
      v = clamp(v, 0, 100);
      var rounded = Math.round(v);
      range.value = rounded;
      cmp.style.setProperty('--pos', v.toFixed(2) + '%');
      range.setAttribute('aria-valuetext',
        rounded === 0 ? 'All edited' : rounded === 100 ? 'All raw' : rounded + ' percent raw, ' + (100 - rounded) + ' percent edited');
    };
    var fromPointer = function (e) {
      var r = cmp.getBoundingClientRect();
      setPos((e.clientX - r.left) / r.width * 100);
    };
    var dragging = false;
    cmp.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();             // keep focus on the slider instead of the page
      touched = true;
      dragging = true;
      cmp.classList.add('dragging');
      cmp.setPointerCapture(e.pointerId);
      fromPointer(e);
      range.focus({ preventScroll: true });
    });
    cmp.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e); });
    var stop = function () { dragging = false; cmp.classList.remove('dragging'); };
    cmp.addEventListener('pointerup', stop);
    cmp.addEventListener('pointercancel', stop);
    range.addEventListener('input', function () { touched = true; setPos(+range.value); });
    setPos(+range.value);

    /* The first time the slider comes into view, the line sweeps across once to show the edit. */
    if (motion) {
      var keys = [[0, 50], [0.32, 92], [0.72, 8], [1, 50]];
      var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
      var sweep = function () {
        var t0 = null, D = 3200;
        var step = function (ts) {
          if (touched) return;
          if (t0 === null) t0 = ts;
          var t = Math.min(1, (ts - t0) / D);
          for (var k = 1; k < keys.length; k++) {
            if (t <= keys[k][0]) {
              var a = keys[k - 1], b = keys[k];
              setPos(a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0])));
              break;
            }
          }
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      var cio = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { cio.disconnect(); setTimeout(sweep, 400); }
      }, { threshold: 0.6 });
      cio.observe(cmp);
    }
  }

  /* ---------- 6. Photo book ---------- */
  var book = document.getElementById('book');
  var scene = document.getElementById('book-scene');
  if (book && scene) {
    var leaves = Array.prototype.slice.call(book.querySelectorAll('.leaf'));
    var n = leaves.length;            // 8 leaves: cover, 14 photos, end page
    var cur = 0;                      // 0 = closed on the cover, n = closed on the end page
    var moving = [];                  // leaves mid-turn, kept on top until they land
    var busy = false;                 // true while the book is rotating open or shut
    var prev = document.getElementById('book-prev');
    var next = document.getElementById('book-next');
    var status = document.getElementById('book-status');
    var TURN_MS = 900, ROTATE_MS = 1150;

    var stack = function () {
      leaves.forEach(function (l, i) {
        l.style.zIndex = l.classList.contains('flipped') ? i + 1 : n - i;
      });
      moving.forEach(function (l, k) { l.style.zIndex = n + 2 + k; });
    };

    var render = function () {
      leaves.forEach(function (l, i) {
        l.classList.toggle('flipped', i < cur);
        l.classList.toggle('is-next', i === cur);
        l.classList.toggle('is-prev', i === cur - 1);
      });
      book.classList.toggle('at-cover', cur === 0);
      book.classList.toggle('at-end', cur === n);
      var closed = scene.classList.contains('is-closed');
      prev.disabled = cur === 0;
      next.disabled = cur === n;
      next.textContent = cur === 0 ? 'Open the book' : 'Next';
      status.textContent = cur === 0 ? (closed ? 'Closed' : 'Cover')
        : cur === n ? 'The end'
        : 'Pages ' + (2 * cur - 1) + '–' + (2 * cur) + ' of 14';
      stack();
    };

    var turn = function (k) {
      var leaf = k > cur ? leaves[cur] : leaves[cur - 1];
      cur = k;
      if (motion) {
        moving.push(leaf);
        leaf.classList.remove('turning');
        void leaf.offsetWidth;          // restart the shading animation
        leaf.classList.add('turning');
        setTimeout(function () {
          moving.splice(moving.indexOf(leaf), 1);
          leaf.classList.remove('turning');
          stack();
        }, TURN_MS);
      }
      render();
    };

    var go = function (k) {
      if (busy || k < 0 || k > n || k === cur) return;
      var closed = scene.classList.contains('is-closed');
      if (cur === 0 && closed) {
        // Opening: turn the book 90 degrees to face you, then swing the cover open.
        scene.classList.remove('is-closed');
        if (!motion) { turn(1); return; }
        busy = true;
        render();
        setTimeout(function () { busy = false; turn(1); }, ROTATE_MS * 0.8);
        return;
      }
      turn(k);
      if (k === 0) {
        // Closing on the cover: once the cover lands, lay the book back down on its side.
        if (!motion) { scene.classList.add('is-closed'); render(); return; }
        busy = true;
        setTimeout(function () { scene.classList.add('is-closed'); busy = false; render(); }, TURN_MS);
      }
    };

    /* Click a page to turn it, or swipe left and right. */
    var down = null;
    scene.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, leaf: e.target.closest('.leaf') };
    });
    scene.addEventListener('pointerup', function (e) {
      if (!down) return;
      var dx = e.clientX - down.x, dy = e.clientY - down.y;
      var leaf = down.leaf;
      down = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        go(dx < 0 ? cur + 1 : cur - 1);
      } else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
        if (scene.classList.contains('is-closed')) go(1);
        else if (leaf) go(leaf.classList.contains('flipped') ? cur - 1 : cur + 1);
      }
    });
    scene.addEventListener('pointercancel', function () { down = null; });

    prev.addEventListener('click', function () { go(cur - 1); });
    next.addEventListener('click', function () { go(cur + 1); });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
      var r = book.getBoundingClientRect();
      var visible = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (visible < r.height * 0.4) return;   // only when the book is on screen
      e.preventDefault();
      go(e.key === 'ArrowRight' ? cur + 1 : cur - 1);
    });

    // Without motion the book simply starts upright, ready to open.
    if (!motion) scene.classList.remove('is-closed');
    render();
  }
})();
