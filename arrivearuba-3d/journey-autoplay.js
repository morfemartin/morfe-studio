/*
 * Arrive Aruba — Journey autoplay.
 *
 * The first part of the 3D Journey (the blind opening onto the island) follows
 * the visitor's scroll. Once the blind is open, the rest plays by itself: the
 * camera pushes into the window, the light flares to white, settles into cream
 * and the page glides down to the store. The visitor's scroll no longer drives
 * the animation, so the entrance takes them in without asking for effort.
 *
 * - Desktop: the Journey is driven by page scroll, so the page is scrolled on a
 *   timed curve.
 * - Phones: the Journey runs on a virtual gesture track (the page is held at
 *   the top), so that track is advanced on the same curve. The Journey then
 *   hands the page off, and the glide to the store continues natively.
 *
 * During playback, wheel, touch and scrolling keys are held. A deliberate
 * upward scroll cancels and gives control back. With reduced motion, nothing
 * auto-plays.
 *
 * Relies on journey-organic.storefront.js exposing the instance as
 * root.__aaJourney (built from journey-organic.js by build.mjs).
 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // CSS-style cubic-bezier easing.
  var bezier = function (x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    var sx = function (t) { return ((ax * t + bx) * t + cx) * t; };
    var sy = function (t) { return ((ay * t + by) * t + cy) * t; };
    var dx = function (t) { return (3 * ax * t + 2 * bx) * t + cx; };
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var t = x;
      for (var i = 0; i < 8; i++) {
        var err = sx(t) - x;
        var d = dx(t);
        if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-6) break;
        t -= err / d;
      }
      return sy(Math.min(1, Math.max(0, t)));
    };
  };
  // Picks up from the visitor's own motion, travels steadily through the flash,
  // and comes to rest softly on the store.
  var journeyCurve = bezier(0.36, 0.12, 0.22, 1);
  var glideCurve = bezier(0.25, 0.1, 0.12, 1);

  var root, journey, header;
  var state = 'idle'; // idle → playing → done | cancelled
  var lastProgress = 0;
  var cancelRequested = false;
  var touchStartY = null;

  var html = document.documentElement;
  var heldKeys = { ' ': 1, Spacebar: 1, ArrowDown: 1, ArrowUp: 1, PageDown: 1, PageUp: 1, Home: 1, End: 1 };

  var setPlaying = function (on) {
    html.toggleAttribute('data-journey-autoplay', on);
    window.__aaJourneyAutoplay = on;
  };

  // ── input hold ─────────────────────────────────────────────────────────────
  var onWheel = function (event) {
    if (state !== 'playing') return;
    if (event.deltaY < -24) cancelRequested = true;
    event.preventDefault();
  };
  var onTouchStart = function (event) {
    if (state !== 'playing') return;
    touchStartY = event.touches[0] ? event.touches[0].clientY : null;
  };
  var onTouchMove = function (event) {
    if (state !== 'playing') return;
    var y = event.touches[0] ? event.touches[0].clientY : null;
    if (touchStartY !== null && y !== null && y - touchStartY > 48) cancelRequested = true;
    if (event.cancelable) event.preventDefault();
  };
  var onKey = function (event) {
    if (state !== 'playing' || !heldKeys[event.key]) return;
    if (event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'Home') cancelRequested = true;
    event.preventDefault();
  };
  window.addEventListener('wheel', onWheel, { passive: false, capture: true });
  window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
  window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  window.addEventListener('keydown', onKey, { capture: true });

  // ── helpers ────────────────────────────────────────────────────────────────
  var animate = function (duration, curve, onFrame) {
    return new Promise(function (resolve) {
      var start = null;
      var frame = function (now) {
        if (start === null) start = now;
        if (cancelRequested) { resolve(false); return; }
        var t = Math.min(1, (now - start) / duration);
        onFrame(curve(t), t, duration * (1 - t));
        if (t < 1) requestAnimationFrame(frame);
        else resolve(true);
      };
      requestAnimationFrame(frame);
    });
  };

  var scrollToY = function (y) {
    window.scrollTo(0, Math.round(y));
  };

  // Where the page comes to rest: the orange band just under the header.
  var landingY = function () {
    var anchor = document.querySelector('[data-handoff-band]') || document.getElementById('shop');
    if (!anchor) return window.scrollY;
    var headerHeight = header ? header.getBoundingClientRect().height : 76;
    return Math.max(0, anchor.getBoundingClientRect().top + window.scrollY - headerHeight - 28);
  };

  // Ask for every remaining Journey frame now, so the timed playback never waits on the network.
  var prefetchRest = function () {
    try {
      var maxFrame = journey.variant.clip.frameCount - 1;
      var from = Math.max(0, Math.floor(journey.lastDrawnFrame || 0));
      var seen = {};
      for (var f = from; f <= maxFrame; f++) {
        var sheet = journey.sheetForFrame(f);
        if (sheet && !seen[sheet.index]) { seen[sheet.index] = 1; journey.loadSheet(sheet.index); }
      }
    } catch (error) { /* best effort */ }
  };

  var announceLanding = function () {
    document.dispatchEvent(new CustomEvent('aa:journey-landing'));
  };

  // ── playback ───────────────────────────────────────────────────────────────
  // Two beats: the push into the window and the flash (gathering speed), then a quick
  // glide out of the white onto the store (releasing it). The white is a beat, not a wait.
  var flashCurve = bezier(0.38, 0.1, 0.78, 0.82);
  var exitCurve = bezier(0.22, 0.55, 0.28, 1);
  var playDesktop = function () {
    var from = window.scrollY;
    var to = Math.max(from, landingY());
    var metrics = journey.scrollMetrics();
    var trackTop = window.scrollY - metrics.sectionScroll;
    // Progress 0.8: the frame has just turned cream.
    var mid = Math.min(to, Math.max(from, trackTop + metrics.usableScroll * 0.8));
    var vh = window.innerHeight || 800;
    var flashDuration = Math.min(2400, Math.max(1800, ((mid - from) / vh) * 1150));
    return animate(flashDuration, flashCurve, function (k) {
      scrollToY(from + (mid - from) * k);
    }).then(function (ok) {
      if (!ok) return false;
      // The cream is reached: the store's entrance starts now, while the page glides in.
      announceLanding();
      return animate(800, exitCurve, function (k) {
        scrollToY(mid + (to - mid) * k);
      });
    });
  };

  var playPhone = function () {
    var metrics = journey.scrollMetrics();
    var from = journey.virtualSectionScroll;
    var end = metrics.usableScroll;
    var savedGain = journey.mobileGestureGain;
    journey.mobileGestureGain = 0;
    if (journey.stopMobileInertia) journey.stopMobileInertia();
    var restore = function () { journey.mobileGestureGain = savedGain; };

    var drive = function (a, b) {
      return function (k) {
        journey.virtualSectionScroll = a + (b - a) * k;
        journey.active = true;
        if (!journey.raf) journey.raf = requestAnimationFrame(journey.tick);
      };
    };
    // Push and flash up to full white (progress 0.74), then cross the remaining
    // all-cream stretch of the track in a quarter second.
    var white = Math.max(from, end * 0.74);
    var linear = function (x) { return x; };
    var phase1 = animate(1500, flashCurve, drive(from, white)).then(function (ok) {
      return ok ? animate(260, linear, drive(white, end)) : false;
    });

    return phase1.then(function (ok) {
      if (!ok) { restore(); return false; }
      journey.virtualSectionScroll = end;
      journey.mobileGestureComplete = true;
      journey.hasCompleted = true;
      // Release the page only once the final frame is painted, and release it at the
      // very end of the Journey track (progress 1), so the white never drops and the
      // window never flashes back. (The Journey's own hand-off lands one viewport
      // earlier, which with the store pulled up over the hero reads as ~0.5.)
      return new Promise(function (resolve) {
        var started = performance.now();
        var finalFrame = journey.variant.clip.frameCount - 1;
        var wait = function () {
          if (!journey.virtualGestureMode) { resolve(true); return; }
          var m = journey.scrollMetrics();
          var painted = journey.lastDrawnFrame === finalFrame && journey.visualSectionScroll >= m.usableScroll * 0.995;
          if (painted || performance.now() - started > 3000) {
            var trackTop = root.getBoundingClientRect().top + window.scrollY;
            var endY = Math.max(0, Math.round(trackTop + root.offsetHeight - journey.stableVh));
            journey.disableMobileGesture(endY);
            // The Journey re-applies the scroll position on the next frame; settle after it.
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                if (Math.abs(window.scrollY - endY) > 2) window.scrollTo(0, endY);
                resolve(true);
              });
            });
            return;
          }
          if (!journey.raf) journey.raf = requestAnimationFrame(journey.tick);
          requestAnimationFrame(wait);
        };
        requestAnimationFrame(wait);
      }).then(function () {
        restore();
        var from2 = window.scrollY;
        // Never glide upward: the Journey reads an upward scroll as "going back".
        var to2 = Math.max(from2, landingY());
        if (to2 - from2 < 4) { announceLanding(); return true; }
        var landed = false;
        return animate(1300, glideCurve, function (k, t, remaining) {
          scrollToY(from2 + (to2 - from2) * k);
          if (!landed && remaining < 520) { landed = true; announceLanding(); }
        });
      });
    });
  };

  var start = function () {
    state = 'playing';
    cancelRequested = false;
    setPlaying(true);
    prefetchRest();
    var previousBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    var run = journey.virtualGestureMode ? playPhone() : playDesktop();
    run.then(function (finished) {
      html.style.scrollBehavior = previousBehavior;
      state = finished ? 'done' : 'cancelled';
      setPlaying(false);
      if (!finished) announceLanding();
    });
  };

  // ── trigger: the blind is fully open and the visitor is moving forward ─────
  var check = function () {
    if (!journey || !journey.variant || journey.staticMode || journey.returnBanner) return;
    var metrics = journey.scrollMetrics();
    var progress = metrics.progress;
    var forward = progress > lastProgress + 0.0005;
    lastProgress = progress;

    if (state === 'done' || state === 'cancelled') {
      // Back at the top (or the Journey re-armed): the entrance can play again.
      if (progress < 0.02 && window.scrollY < 4) state = 'idle';
      return;
    }
    if (state !== 'idle' || reduceMotion.matches || !forward) return;
    var gate = journey.shadeScrollGate(metrics);
    // Start as the blind finishes lifting and the island fills the window —
    // before the camera push and the flash, which then play by themselves.
    if (metrics.sectionScroll >= gate * 0.82 && progress < 0.9) start();
  };

  var connect = function () {
    root = document.querySelector('[data-journey-organic]');
    header = document.querySelector('[data-header]');
    journey = root && root.__aaJourney;
    if (!journey || !journey.variant) { requestAnimationFrame(connect); return; }
    window.addEventListener('scroll', check, { passive: true });
    new MutationObserver(check).observe(root, { attributes: true, attributeFilter: ['style'] });
    check();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connect, { once: true });
  else connect();
})();
