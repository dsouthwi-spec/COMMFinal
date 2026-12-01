/* All the ways I see Sheldon: interactions.
   Everything on the page is already in the HTML, so if this file fails to load
   the photos, illustrations, essay and the book's cover are all still visible. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Photos and illustrations rise into place as you reach them ---------- */
  var shots = document.querySelectorAll('.walk .shot, .prose .art');
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    shots.forEach(function (s) { s.classList.add('reveal'); io.observe(s); });
  }

  /* ---------- 2. Before / after slider (mouse, touch, keyboard) ---------- */
  var cmp = document.getElementById('compare');
  var range = document.getElementById('compare-range');
  if (cmp && range) {
    var setPos = function (v) {
      v = Math.max(0, Math.min(100, Math.round(v)));
      range.value = v;
      cmp.style.setProperty('--pos', v + '%');
      range.setAttribute('aria-valuetext',
        v === 0 ? 'All edited' : v === 100 ? 'All raw' : v + ' percent raw, ' + (100 - v) + ' percent edited');
    };
    var fromPointer = function (e) {
      var r = cmp.getBoundingClientRect();
      setPos((e.clientX - r.left) / r.width * 100);
    };
    var dragging = false;
    cmp.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();             // keep focus on the slider instead of the page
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
    range.addEventListener('input', function () { setPos(+range.value); });
    setPos(+range.value);
  }

  /* ---------- 3. Photo book ---------- */
  var book = document.getElementById('book');
  if (book) {
    var leaves = Array.prototype.slice.call(book.querySelectorAll('.leaf'));
    var n = leaves.length;            // 8 leaves: cover, 14 photos, end page
    var cur = 0;                      // 0 = closed on the cover, n = closed on the end page
    var moving = [];                  // leaves mid-turn, kept on top until they land
    var prev = document.getElementById('book-prev');
    var next = document.getElementById('book-next');
    var status = document.getElementById('book-status');
    var TURN_MS = 900;

    var stack = function () {
      leaves.forEach(function (l, i) {
        l.style.zIndex = l.classList.contains('flipped') ? i + 1 : n - i;
      });
      moving.forEach(function (l, k) { l.style.zIndex = n + 2 + k; });
    };

    var render = function () {
      leaves.forEach(function (l, i) { l.classList.toggle('flipped', i < cur); });
      book.classList.toggle('at-cover', cur === 0);
      book.classList.toggle('at-end', cur === n);
      prev.disabled = cur === 0;
      next.disabled = cur === n;
      status.textContent = cur === 0 ? 'Cover'
        : cur === n ? 'The end'
        : 'Pages ' + (2 * cur - 1) + '–' + (2 * cur) + ' of 14';
      stack();
    };

    var go = function (k) {
      if (k < 0 || k > n || k === cur) return;
      var leaf = k > cur ? leaves[cur] : leaves[cur - 1];
      cur = k;
      if (!reduceMotion.matches) {
        moving.push(leaf);
        setTimeout(function () {
          moving.splice(moving.indexOf(leaf), 1);
          stack();
        }, TURN_MS);
      }
      render();
    };

    leaves.forEach(function (l) {
      l.addEventListener('click', function () {
        go(l.classList.contains('flipped') ? cur - 1 : cur + 1);
      });
    });
    prev.addEventListener('click', function () { go(cur - 1); });
    next.addEventListener('click', function () { go(cur + 1); });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var t = e.target;
      if (t && (t.closest('input, textarea, select, [contenteditable]'))) return;
      var r = book.getBoundingClientRect();
      var visible = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (visible < r.height * 0.4) return;   // only when the book is on screen
      e.preventDefault();
      go(e.key === 'ArrowRight' ? cur + 1 : cur - 1);
    });

    render();
  }
})();
