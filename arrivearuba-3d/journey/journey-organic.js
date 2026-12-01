/**
 * Arrive Aruba — Journey Organic (canvas sprite scrub)
 * Restored from commit e401595 and repaired for:
 * - frame 0 / closed window on first paint
 * - scroll → progress → frame (section-relative)
 * - landscape motion phase after ~2.5vh section scroll
 * - correct desktop vs mobile sheet selection on resize
 */
(function () {
  "use strict";

  if (window.__AAOrganicJourneyRuntime) {
    window.__AAOrganicJourneyRuntime.mountWithin(document);
    return;
  }

  var instances = new WeakMap();
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var compactQuery = window.matchMedia("(max-width: 760px)");

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function ease(value) {
    var t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function reveal(progress, start, end) {
    var fade = Math.min(0.08, (end - start) * 0.35);
    var enter = ease((progress - start) / fade);
    var leave = 1 - ease((progress - (end - fade)) / fade);
    return clamp(Math.min(enter, leave), 0, 1);
  }

  function connectionIsSlow() {
    var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!connection) return false;
    /* 3G is common on real phones and can still run the cached sprite runtime. */
    return Boolean(connection.saveData || /(^|-)slow-2g$|(^|-)2g$/.test(connection.effectiveType || ""));
  }

  function visibleViewportHeight() {
    var visual = window.visualViewport;
    var measured = visual && Number(visual.height);
    if (!Number.isFinite(measured) || measured < 1) measured = window.innerHeight;
    return Math.max(1, Math.round(Math.min(window.innerHeight, measured)));
  }

  function scrollTrackPx(root, viewportHeight) {
    /*
      Desktop keeps the long cinematic track. On touch screens the same 500vh
      felt resistant: the finger travelled five screens before completing one
      gesture. A 400vh track keeps the full sequence while making the canvas
      respond much closer to 1:1 with native pan-y.
    */
    var requested = Number(root.dataset.scrollLength) || 500;
    var isTouchJourney = root.hasAttribute("data-journey-lock-scale") && compactQuery.matches;
    /* Touch pacing: the blind opening used 60% of the whole gesture (1.8 screens of a 400vh track) and read as stuck.
       The opening now takes 0.9 screens and the track is 310vh, so zoom, whiteout and cloud descent keep the exact
       gesture length they had (1152px on a 960px screen). */
    if (isTouchJourney) requested = Math.min(requested, 310);
    var length = clamp(requested, isTouchJourney ? 300 : 400, 600);
    var vh = viewportHeight || window.innerHeight;
    return Math.round((length / 100) * vh);
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var image = new Image();
      image.decoding = "async";
      image.onload = function () { resolve(image); };
      image.onerror = function () { reject(new Error("Unable to load " + url)); };
      image.src = url;
    });
  }

  function loadBitmap(url) {
    if (!window.createImageBitmap || !window.fetch) return loadImage(url);
    return fetch(url, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("Unable to fetch " + url + ": " + response.status);
        return response.blob();
      })
      .then(function (blob) { return createImageBitmap(blob); })
      .catch(function () { return loadImage(url); });
  }

  function OrganicJourney(root) {
    this.root = root;
    this.sticky = root.querySelector(".aa-organic-journey__sticky, .aa-figma-hero__sticky");
    this.portal = root.querySelector(".aa-figma-hero__window");
    this.visual = root.querySelector("[data-journey-visual]");
    this.canvas = root.querySelector("[data-journey-canvas]");
    this.poster = root.querySelector("[data-journey-poster]");
    this.returnLoop = root.querySelector("[data-journey-return-loop]");
    this.returnStill = root.querySelector("[data-journey-return-still]");
    this.finalImage = root.querySelector("[data-journey-final]");
    this.copy = root.querySelector("[data-journey-copy]");
    this.status = root.querySelector("[data-journey-status]");
    this.clouds = Array.prototype.slice.call(root.querySelectorAll(".aa-organic-cloud"));
    this.cloudDescent = root.querySelector(".aa-cloud-descent");
    this.cloudDescentPlane = root.querySelector(".aa-cloud-descent__plane");
    this.cloudDescentMist = root.querySelector(".aa-cloud-descent__mist");
    this.cta = root.querySelector(".aa-figma-hero__cta");
    this.lockScale = root.hasAttribute("data-journey-lock-scale");
    this.context = this.canvas ? this.canvas.getContext("2d", {
      alpha: true,
      /* desynchronized can tear/jitter on mobile GPUs during scrub */
      desynchronized: !this.lockScale
    }) : null;

    this.config = null;
    this.variant = null;
    this.variantKey = "";
    this.manifestUrl = null;
    this.loadedSheets = new Map();
    this.pendingSheets = new Map();
    this.pendingFrame = 0;
    this.currentSheetIndex = -1;
    this.currentScale = 1;
    this.targetScale = 1;
    this.active = false;
    this.destroyed = false;
    this.raf = 0;
    this.staticMode = reduceMotion.matches || connectionIsSlow();
    /* Homepage: freeze vh so mobile URL-bar show/hide cannot retarget progress/frames. */
    this.stableVh = visibleViewportHeight();
    this.lastInnerW = window.innerWidth;
    this.lastInnerH = window.innerHeight;
    this.lastDrawnFrame = -1;
    this.lastDrawnSheet = -1;
    this.lastRequestedFrame = 0;
    this.lastScaleCss = "";
    this.visualSource = "";
    this.hasCompleted = false;
    this.returnBanner = false;
    this.replayFromReturn = false;
    this.lastPageScrollY = window.scrollY;
    this.sectionTop = root.getBoundingClientRect().top + window.scrollY;
    this.cachedPortalFillScale = 0;
    this.mobileObserver = null;
    this.virtualGestureMode = false;
    this.virtualSectionScroll = 0;
    /*
      Visual progress is committed only after its spritesheet is decoded.
      Keeping input and paint progress separate prevents a fast mobile drag
      from showing the cream handoff over an older (often closed) frame.
    */
    this.visualSectionScroll = 0;
    this.mobileGestureComplete = false;
    this.mobileFinishPending = false;
    this.mobileSectionTop = this.sectionTop;
    this.mobileGestureTarget = null;
    this.mobilePointerId = null;
    this.mobilePointerY = 0;
    /* Finger velocity samples (px/ms) and the release glide, so a flick keeps travelling like native scroll. */
    this.mobileVelocitySamples = [];
    this.mobileInertiaRaf = 0;
    this.mobileInertiaVelocity = 0;
    this.mobileInertiaLast = 0;
    /* Responsive without outrunning image decoding on a cold mobile cache. */
    this.mobileGestureGain = 1.45;

    this.tick = this.tick.bind(this);
    this.onVisibility = this.onVisibility.bind(this);
    this.onResize = this.onResize.bind(this);
    this.onBreakpoint = this.onBreakpoint.bind(this);
    this.onScroll = this.onScroll.bind(this);
    this.onOrientation = this.onOrientation.bind(this);
    this.onSkip = this.onSkip.bind(this);
    this.onMobilePointerDown = this.onMobilePointerDown.bind(this);
    this.onMobilePointerMove = this.onMobilePointerMove.bind(this);
    this.onMobilePointerEnd = this.onMobilePointerEnd.bind(this);
    this.stepMobileInertia = this.stepMobileInertia.bind(this);

    root.style.height = scrollTrackPx(root, this.stableVh) + "px";
    this.syncMobileViewport();

    /* Closed poster first — never final/open still as the first paint. */
    if (root.dataset.fallbackPoster && this.poster) {
      this.poster.src = root.dataset.fallbackPoster;
    }
    this.applyVisualScale(1);
    if (this.visual) {
      this.visual.style.setProperty("--aa-final-opacity", "0");
    }
    this.applyPortalWhite(0);
    this.applyPortalExposure(0);
    this.applyCloudDescent(0);
    this.root.style.setProperty("--aa-progress", "0");
    this.setVisualSource("poster");

    this.visibilityObserver = new IntersectionObserver(this.onVisibility, { rootMargin: "100% 0px" });
    this.visibilityObserver.observe(root);
    /*
      Homepage: do NOT observe sticky via ResizeObserver — mobile URL-bar
      collapse retargets height/progress and causes frame jitter.
      Lab keeps ResizeObserver for its full-bleed layout.
    */
    if (this.lockScale) {
      window.addEventListener("resize", this.onResize, { passive: true });
    } else {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this.sticky || root);
    }
    window.addEventListener("scroll", this.onScroll, { passive: true });
    window.addEventListener("orientationchange", this.onOrientation);
    if (this.cta) this.cta.addEventListener("click", this.onSkip);

    if (compactQuery.addEventListener) {
      compactQuery.addEventListener("change", this.onBreakpoint);
    } else if (compactQuery.addListener) {
      compactQuery.addListener(this.onBreakpoint);
    }

    this.loadConfig();
  }

  OrganicJourney.prototype.inlineConfig = function () {
    var node = this.root.querySelector("[data-journey-organic-config]");
    if (!node) return null;
    try {
      return JSON.parse(node.textContent);
    } catch (error) {
      throw new Error("Invalid inline Journey Organic config: " + error.message);
    }
  };

  OrganicJourney.prototype.loadConfig = function () {
    var self = this;
    var inline = this.inlineConfig();
    if (inline) {
      this.manifestUrl = document.baseURI;
      this.applyConfig(inline);
      return;
    }

    if (!this.root.dataset.manifest) {
      this.fallback("Journey assets are not configured");
      return;
    }

    this.manifestUrl = new URL(this.root.dataset.manifest, document.baseURI).href;
    fetch(this.manifestUrl, { credentials: "same-origin" })
      .then(function (response) {
        if (!response.ok) throw new Error("Manifest request failed: " + response.status);
        return response.json();
      })
      .then(function (config) { self.applyConfig(config); })
      .catch(function (error) { self.fallback(error.message); });
  };

  OrganicJourney.prototype.assetUrl = function (source) {
    if (!source) return "";
    var url = new URL(source, this.manifestUrl || document.baseURI);
    if (this.manifestUrl) {
      var version = new URL(this.manifestUrl, document.baseURI).searchParams.get("v");
      if (version && !url.searchParams.has("v")) url.searchParams.set("v", version);
    }
    return url.href;
  };

  OrganicJourney.prototype.pickVariantKey = function () {
    var compact = compactQuery.matches;
    if (compact && this.config.variants.mobile) return "mobile";
    return "desktop";
  };

  OrganicJourney.prototype.applyConfig = function (config) {
    if (!config || Number(config.version) !== 3 || !config.variants) {
      this.fallback("Journey manifest v3 is required");
      return;
    }

    this.config = config;
    this.bindVariant(this.pickVariantKey(), true);
  };

  OrganicJourney.prototype.clearSheets = function () {
    this.loadedSheets.forEach(function (bitmap) {
      if (bitmap && bitmap.close) bitmap.close();
    });
    this.loadedSheets.clear();
    this.pendingSheets.clear();
    this.currentSheetIndex = -1;
  };

  OrganicJourney.prototype.bindVariant = function (key, isInitial) {
    var variant = this.config.variants[key];
    if (!variant || !variant.clip || !variant.clip.sheets || !variant.clip.sheets.length) {
      this.fallback("Journey sprite sheets are missing");
      return;
    }

    if (!isInitial && key === this.variantKey && this.variant) {
      this.renderProgress(this.progress());
      return;
    }

    this.clearSheets();
    this.variantKey = key;
    this.variant = variant;

    var cell = this.variant.cell;
    this.canvas.width = cell.width;
    this.canvas.height = cell.height;
    this.visual.style.setProperty("--aa-visual-ratio", (cell.width / cell.height).toFixed(5));

    /* Poster = closed start. Never seed the open staticStill as first paint. */
    var posterSrc = this.assetUrl(this.variant.poster && this.variant.poster.src);
    this.poster.src = posterSrc || this.root.dataset.fallbackPoster || "";
    this.finalImage.src = this.assetUrl(this.variant.finalStill && this.variant.finalStill.src);
    this.finalImage.hidden = false;
    this.finalImage.removeAttribute("hidden");

    var aperture = this.config.aperture || { x: 0.12, y: 0.12, width: 0.76, height: 0.76 };
    this.visual.style.setProperty("--aa-origin-x", ((aperture.x + aperture.width / 2) * 100).toFixed(3) + "%");
    this.visual.style.setProperty("--aa-origin-y", ((aperture.y + aperture.height / 2) * 100).toFixed(3) + "%");
    this.applyVisualScale(1);
    this.visual.style.setProperty("--aa-final-opacity", "0");
    this.currentScale = 1;
    this.targetScale = 1;
    this.cachedPortalFillScale = 0;
    this.pendingFrame = 0;
    this.lastDrawnFrame = -1;
    this.lastDrawnSheet = -1;
    this.lastRequestedFrame = 0;
    this.visualSectionScroll = 0;
    this.mobileFinishPending = false;
    this.setVisualSource("poster");

    if (this.staticMode) {
      this.root.style.height = "100dvh";
      this.root.dataset.state = "static";
      if (this.status) this.status.textContent = "A still view is shown for this device";
      this.renderStatic();
      return;
    }

    this.root.style.height = scrollTrackPx(this.root, this.stableVh) + "px";
    /* Capture mobile input before image decoding so an early swipe cannot move the page. */
    this.enableMobileGesture();

    /* Explicit first paint path: frame 0 only. */
    this.requestFrame(0);
    var initialLoads = [this.loadSheet(0)];
    if (this.variant.clip.sheets.length > 1) initialLoads.push(this.loadSheet(1));
    /* Three decoded mobile sheets stay below the image budget and absorb fast drags. */
    if (this.lockScale && compactQuery.matches && this.variant.clip.sheets.length > 2) {
      initialLoads.push(this.loadSheet(2));
    } else if (!(this.lockScale && compactQuery.matches)) {
      /* Desktop keeps a deeper decoded window, so the first wheel flick already has look-ahead. */
      for (var warm = 2; warm < Math.min(4, this.variant.clip.sheets.length); warm += 1) {
        initialLoads.push(this.loadSheet(warm));
      }
    }
    var self = this;
    Promise.all(initialLoads).then(function () {
      if (!self.destroyed) {
        self.enableMobileGesture();
        self.warmSheetNetworkCache();
      }
    });
    loadImage(this.finalImage.src).catch(function () {});
    this.renderProgress(this.progress());
  };

  OrganicJourney.prototype.applyVisualScale = function (scale) {
    var value = clamp(Number(scale) || 1, 1, this.lockScale ? 24 : 8);
    /* Quantize to limit subpixel transform chatter on mobile DPR displays. */
    value = Math.round(value * 1000) / 1000;
    var css = value.toFixed(3);
    this.currentScale = value;

    if (this.lockScale) {
      /*
        Phase 1 portal camera: scale the WINDOW SLOT (.aa-figma-hero__window),
        not the inner visual. Inner visual stays at 1 so Journey frames
        (arco + tapa + landscape) grow as one physical portal.
      */
      if (this.visual) {
        this.visual.style.setProperty("--aa-visual-scale", "1", "important");
        this.visual.style.setProperty("transform", "none", "important");
      }
      if (!this.portal) return;
      if (css === this.lastScaleCss) return;
      this.lastScaleCss = css;
      var aperture = (this.config && this.config.aperture) || { x: 0.12, y: 0.12, width: 0.76, height: 0.76 };
      var originX = ((aperture.x + aperture.width / 2) * 100).toFixed(3) + "%";
      var originY = ((aperture.y + aperture.height / 2) * 100).toFixed(3) + "%";
      this.portal.style.setProperty(
        "transform",
        "translate3d(-50%, -50%, 0) scale(" + css + ")",
        "important"
      );
      this.portal.style.setProperty("transform-origin", originX + " " + originY, "important");
      this.portal.style.setProperty("--aa-portal-scale", css);
      this.root.setAttribute("data-portal-scale", css);
      return;
    }

    if (!this.visual) return;
    if (css === this.lastScaleCss) return;
    this.lastScaleCss = css;
    this.visual.style.setProperty("--aa-visual-scale", css);
  };

  OrganicJourney.prototype.setVisualSource = function (source) {
    if (!this.visual) return;
    if (source !== "poster" && source !== "canvas" && source !== "return" && source !== "still") {
      source = "poster";
    }
    if (source === this.visualSource && this.visual.dataset.visualSource === source) return;
    this.visualSource = source;
    this.visual.dataset.visualSource = source;
  };

  OrganicJourney.prototype.portalFillScale = function () {
    /* Aperture geometry → viewport fill (storyboard Estados 3–4). */
    if (!this.portal) return 1;
    if (this.cachedPortalFillScale > 0) return this.cachedPortalFillScale;
    var layoutW = this.portal.offsetWidth || 1;
    var layoutH = this.portal.offsetHeight || 1;
    var aperture = (this.config && this.config.aperture) || { width: 0.76, height: 0.76 };
    var apertureW = Math.max(1, layoutW * aperture.width);
    var apertureH = Math.max(1, layoutH * aperture.height);
    var viewW = window.innerWidth;
    var viewH = this.stableVh || window.innerHeight;
    var fill = Math.max(viewW / apertureW, viewH / apertureH) * 1.03;
    /* Floor only — no small fixed caps that leave a centered “card”. */
    this.cachedPortalFillScale = Math.max(1.35, fill);
    return this.cachedPortalFillScale;
  };

  OrganicJourney.prototype.cameraMaxScale = function () {
    return this.lockScale ? this.portalFillScale() : 8;
  };

  OrganicJourney.prototype.shadeScrollGate = function (metrics) {
    /* Mobile reaches the open-landscape phase sooner, without accelerating frames. */
    var gateViewports = this.lockScale && compactQuery.matches ? 0.9 : 2.5;
    var landscapeScroll = metrics.viewportHeight * gateViewports;
    if (landscapeScroll > metrics.usableScroll * 0.6) {
      landscapeScroll = metrics.usableScroll * 0.45;
    }
    return Math.max(metrics.viewportHeight * 0.75, landscapeScroll);
  };

  OrganicJourney.prototype.portalEnterProgress = function (metrics) {
    var gate = this.shadeScrollGate(metrics);
    if (metrics.sectionScroll <= gate) return 0;
    return clamp(
      (metrics.sectionScroll - gate) / Math.max(1, metrics.usableScroll - gate),
      0,
      1
    );
  };

  OrganicJourney.prototype.portalScaleForScroll = function (metrics) {
    var fill = this.portalFillScale();
    /*
      Storyboard scale curve (single camera push):
      Estado 1–2 (pre-gate): perceptible push-in while window stays in clouds.
      Estado 3–4 (post-gate): grow to real aperture fill so frame exits edges.
    */
    var touchOpening = this.lockScale && compactQuery.matches;
    var approachEnd = touchOpening ? 1 : Math.min(1.55, 1 + (fill - 1) * 0.1);
    var gate = this.shadeScrollGate(metrics);
    if (metrics.sectionScroll <= 0) return 1;
    /*
      Touch phase 1 is only the blind opening. Keeping the portal at scale 1
      prevents the first downward gesture from making the whole window dip or
      drift before the blind has visibly started.
    */
    if (this.lockScale && compactQuery.matches && metrics.sectionScroll < gate) return 1;
    if (metrics.sectionScroll < gate) {
      var t = ease(metrics.sectionScroll / gate);
      return 1 + (approachEnd - 1) * t;
    }
    var enterT = this.portalEnterProgress(metrics);
    /* Deliberate camera push: fill later so the wheel remains perceptibly in control. */
    var enterEase = ease(clamp(enterT / 0.64, 0, 1));
    return approachEnd + (fill - approachEnd) * enterEase;
  };

  /**
   * Exposure bloom born inside the aperture before the full-page white handoff.
   * It deliberately leads whiteout, so entering the light causes the transition.
   */
  OrganicJourney.prototype.portalExposureForScroll = function (metrics) {
    if (!this.lockScale || metrics.sectionScroll <= 0) return 0;
    var enterProgress = this.portalEnterProgress(metrics);
    var exposure = ease(clamp((enterProgress - 0.60) / 0.30, 0, 1));
    return Math.round(exposure * 1000) / 1000;
  };

  OrganicJourney.prototype.cloudDescentForScroll = function (metrics) {
    if (!this.lockScale || metrics.sectionScroll <= 0) return 0;
    var enterProgress = this.portalEnterProgress(metrics);
    var descent = clamp((enterProgress - 0.86) / 0.14, 0, 1);
    return Math.round(descent * 1000) / 1000;
  };

  /**
   * Full-viewport whiteout (homepage).
   * Storyboard Estado 5: progressive white AFTER landscape dominates (Estado 4).
   * Full opacity at enter end — no flash, no independent crossfade.
   */
  OrganicJourney.prototype.portalWhiteForScroll = function (metrics, frame) {
    if (!this.lockScale || !this.variant) return 0;
    if (metrics.sectionScroll <= 0) return 0;

    var maxFrame = this.variant.clip.frameCount - 1;
    var whiteStartFrame = Number(this.config.frames && this.config.frames.whiteoutStart);
    if (!Number.isFinite(whiteStartFrame) || whiteStartFrame <= 0) {
      whiteStartFrame = Math.round(maxFrame * 0.58);
    }

    var enterProgress = this.portalEnterProgress(metrics);

    /* Short flash, then release into the cloud descent instead of holding white. */
    var flashIn = ease(clamp((enterProgress - 0.78) / 0.10, 0, 1));
    var flashOut = ease(clamp((enterProgress - 0.88) / 0.12, 0, 1));
    var whiteFromScroll = flashIn * (1 - flashOut * 0.96);
    var whiteFromFrame = ease(
      clamp((frame - whiteStartFrame) / Math.max(1, maxFrame - whiteStartFrame), 0, 1)
    );
    /* Prefer scroll timing so white never starts before landscape fill. */
    var white = whiteFromScroll;
    if (enterProgress >= 0.78) {
      white = Math.max(whiteFromScroll, whiteFromFrame * whiteFromScroll);
    }
    return Math.round(white * 1000) / 1000;
  };

  OrganicJourney.prototype.portalChromeForScroll = function (metrics, white) {
    if (!this.lockScale) return 1;
    if (metrics.sectionScroll <= 0) return 1;
    var enterT = this.portalEnterProgress(metrics);
    if (enterT <= 0) return 1;
    var chrome;
    if (enterT < 0.35) {
      /* Estado 3: 1 → 0.85 */
      chrome = 1 - 0.15 * ease(enterT / 0.35);
    } else if (enterT < 0.55) {
      /* Estado 4: 0.85 → ~0.375 */
      chrome = 0.85 + (0.375 - 0.85) * ease((enterT - 0.35) / 0.2);
    } else {
      /* Estado 5: fade to 0 with progressive white */
      chrome = 0.375 * (1 - clamp(white, 0, 1));
    }
    return Math.round(chrome * 1000) / 1000;
  };

  OrganicJourney.prototype.applyPortalWhite = function (white) {
    var css = clamp(Number(white) || 0, 0, 1).toFixed(3);
    if (this.sticky) this.sticky.style.setProperty("--aa-portal-white", css);
    this.root.style.setProperty("--aa-portal-white", css);
    this.root.setAttribute("data-portal-white", css);
  };

  OrganicJourney.prototype.applyPortalExposure = function (exposure) {
    var css = clamp(Number(exposure) || 0, 0, 1).toFixed(3);
    if (this.sticky) this.sticky.style.setProperty("--aa-portal-exposure", css);
    this.root.style.setProperty("--aa-portal-exposure", css);
    this.root.setAttribute("data-portal-exposure", css);
  };

  OrganicJourney.prototype.applyCloudDescent = function (descent) {
    var value = clamp(Number(descent) || 0, 0, 1);
    var css = value.toFixed(3);
    this.root.style.setProperty("--aa-cloud-descent", css);
    this.root.setAttribute("data-cloud-descent", css);

    if (this.cloudDescent) {
      var cream = ease(clamp((value - 0.62) / 0.38, 0, 1));
      this.cloudDescent.style.opacity = Math.min(1, value * 1.65).toFixed(3);
      this.cloudDescent.style.backgroundColor = "rgba(240, 240, 229, " + (cream * 0.22).toFixed(3) + ")";
    }
    if (this.cloudDescentPlane) {
      this.cloudDescentPlane.style.opacity = (1 - ease(clamp((value - 0.84) / 0.16, 0, 1))).toFixed(3);
      this.cloudDescentPlane.style.transform = "translate3d(0," +
        (42 - 118 * value).toFixed(2) + "vh,0) scale(" +
        (1.12 + 0.42 * value).toFixed(3) + ")";
    }
    if (this.cloudDescentMist) {
      this.cloudDescentMist.style.opacity = ((1 - value) * 0.82).toFixed(3);
      this.cloudDescentMist.style.transform = "scale(" + (0.92 + value * 0.30).toFixed(3) + ")";
    }
  };

  OrganicJourney.prototype.applyPortalChrome = function (chrome) {
    var css = clamp(Number(chrome) || 0, 0, 1).toFixed(3);
    this.root.style.setProperty("--aa-chrome-opacity", css);
    this.root.setAttribute("data-chrome-opacity", css);
  };

  OrganicJourney.prototype.renderProgress = function (progress) {
    if (!this.variant || this.staticMode || this.returnBanner) return;
    var desiredMetrics = this.scrollMetrics();
    var desiredFrame = this.frameForScroll(desiredMetrics);
    var desiredSheet = this.sheetForFrame(Math.round(desiredFrame));
    var desiredFrameReady = this.loadedSheets.has(desiredSheet.index);

    /* Start decoding immediately, but never let effects outrun the raster. */
    this.requestFrame(desiredFrame);

    var metrics = desiredMetrics;
    if (this.lockScale) {
      if (desiredFrameReady) {
        this.visualSectionScroll = desiredMetrics.sectionScroll;
      } else {
        /*
          A cold phone may not have the requested sheet yet. Paint the nearest
          already-decoded frame immediately so the door still follows the
          finger instead of looking broken while the exact sheet arrives.
        */
        var drawableFrame = this.closestLoadedFrame(desiredFrame);
        if (drawableFrame !== null) {
          this.drawFrame(drawableFrame);
          var drawableScroll = this.sectionScrollForFrame(drawableFrame, desiredMetrics);
          if (desiredMetrics.sectionScroll >= this.visualSectionScroll) {
            this.visualSectionScroll = Math.max(
              this.visualSectionScroll,
              Math.min(desiredMetrics.sectionScroll, drawableScroll)
            );
          } else {
            this.visualSectionScroll = Math.min(
              this.visualSectionScroll,
              Math.max(desiredMetrics.sectionScroll, drawableScroll)
            );
          }
        }
      }
      var committedScroll = clamp(
        this.visualSectionScroll,
        0,
        desiredMetrics.usableScroll
      );
      metrics = {
        sectionScroll: committedScroll,
        usableScroll: desiredMetrics.usableScroll,
        progress: clamp(committedScroll / desiredMetrics.usableScroll, 0, 1),
        viewportHeight: desiredMetrics.viewportHeight
      };
    }

    var showReturnLoop = this.usesReturnVideo() && this.replayFromReturn && metrics.sectionScroll <= 2;
    var showReturnStill = compactQuery.matches && this.replayFromReturn && metrics.sectionScroll <= 28;
    this.setVisualSource(
      showReturnLoop ? "return" :
      showReturnStill ? "still" :
      (this.lastDrawnFrame >= 0 ? "canvas" : "poster")
    );
    progress = metrics.progress;

    var timeline = this.config.timeline;
    var frame = this.frameForScroll(metrics);

    var zoomProgress = ease((progress - timeline.zoomStart) / (timeline.zoomEnd - timeline.zoomStart));
    var finalOpacity = ease((progress - timeline.finalSwap) / 0.08);
    var portalWhite = 0;
    var portalExposure = 0;
    var cloudDescent = 0;

    /* At true start, lock scale/final so there is no open/white flash. */
    if (progress <= 0.0001 || metrics.sectionScroll <= 0) {
      zoomProgress = 0;
      finalOpacity = 0;
      portalWhite = 0;
      portalExposure = 0;
      cloudDescent = 0;
      frame = this.replayFromReturn ? this.returnStartFrame() : 0;
      this.requestFrame(frame);
    }

    var portalChrome = 1;
    if (this.lockScale) {
      this.currentScale = this.portalScaleForScroll(metrics);
      this.targetScale = this.portalFillScale();
      if (progress <= 0.0001 || metrics.sectionScroll <= 0) this.currentScale = 1;
      portalWhite = this.portalWhiteForScroll(metrics, Math.round(frame));
      portalExposure = this.portalExposureForScroll(metrics);
      cloudDescent = this.cloudDescentForScroll(metrics);
      portalChrome = this.portalChromeForScroll(metrics, portalWhite);
      if (progress <= 0.0001 || metrics.sectionScroll <= 0) {
        portalWhite = 0;
        portalExposure = 0;
        cloudDescent = 0;
        portalChrome = 1;
      }
      /* Slot final.webp stays under the full-bleed veil; keep it muted. */
      finalOpacity = Math.min(finalOpacity, portalWhite * 0.35);
    } else {
      this.targetScale = this.calculateTargetScale();
      this.currentScale = 1 + (this.targetScale - 1) * zoomProgress;
    }

    this.applyVisualScale(this.currentScale);
    this.applyPortalWhite(portalWhite);
    this.applyPortalExposure(portalExposure);
    this.applyCloudDescent(cloudDescent);
    this.applyPortalChrome(portalChrome);
    this.visual.style.setProperty("--aa-final-opacity", finalOpacity.toFixed(4));
    this.root.style.setProperty("--aa-progress", progress.toFixed(5));
    /* Homepage chrome fade is --aa-chrome-opacity; keep lab copy reveal for non-lock. */
    this.root.style.setProperty(
      "--aa-copy-opacity",
      this.lockScale ? "1" : reveal(progress, 0.23, 0.52).toFixed(4)
    );

    var offsets = [10, -16, 24];
    var vertical = [-2, 3, -4];
    this.clouds.forEach(function (cloud, index) {
      cloud.style.setProperty("--cloud-x", (offsets[index] * progress).toFixed(2) + "vw");
      cloud.style.setProperty("--cloud-y", (vertical[index] * progress).toFixed(2) + "vh");
    });
  };

  OrganicJourney.prototype.sheetForFrame = function (frameIndex) {
    var sheets = this.variant.clip.sheets;
    for (var index = 0; index < sheets.length; index += 1) {
      var sheet = sheets[index];
      if (frameIndex >= sheet.frameOffset && frameIndex < sheet.frameOffset + sheet.frameCount) {
        return { index: index, sheet: sheet };
      }
    }
    return { index: sheets.length - 1, sheet: sheets[sheets.length - 1] };
  };

  OrganicJourney.prototype.closestLoadedFrame = function (frameIndex) {
    if (!this.variant || !this.loadedSheets.size) return null;
    var desired = clamp(
      Math.round(frameIndex),
      0,
      this.variant.clip.frameCount - 1
    );
    var sheets = this.variant.clip.sheets;
    var closest = null;
    var closestDistance = Infinity;

    this.loadedSheets.forEach(function (bitmap, index) {
      if (!bitmap || !sheets[index]) return;
      var sheet = sheets[index];
      var start = sheet.frameOffset;
      var end = start + sheet.frameCount - 1;
      var candidate = clamp(desired, start, end);
      var distance = Math.abs(candidate - desired);
      if (distance < closestDistance) {
        closest = candidate;
        closestDistance = distance;
      }
    });

    return closest;
  };

  OrganicJourney.prototype.sectionScrollForFrame = function (frameIndex, metrics) {
    var low = 0;
    var high = metrics.usableScroll;
    var target = clamp(
      Number(frameIndex) || 0,
      0,
      this.variant.clip.frameCount - 1
    );

    /* Invert the monotonic frame curve without introducing a second timeline. */
    for (var iteration = 0; iteration < 14; iteration += 1) {
      var middle = (low + high) / 2;
      var probe = {
        sectionScroll: middle,
        usableScroll: metrics.usableScroll,
        progress: middle / metrics.usableScroll,
        viewportHeight: metrics.viewportHeight
      };
      if (this.frameForScroll(probe) < target) low = middle;
      else high = middle;
    }

    return (low + high) / 2;
  };

  OrganicJourney.prototype.loadSheet = function (index) {
    var self = this;
    var sheet = this.variant.clip.sheets[index];
    if (!sheet || this.loadedSheets.has(index)) return Promise.resolve(this.loadedSheets.get(index));
    if (this.pendingSheets.has(index)) return this.pendingSheets.get(index);

    var promise = loadBitmap(this.assetUrl(sheet.src))
      .then(function (bitmap) {
        self.pendingSheets.delete(index);
        if (self.destroyed) {
          if (bitmap && bitmap.close) bitmap.close();
          return null;
        }
        self.loadedSheets.set(index, bitmap);
        self.trimMemory(self.currentSheetIndex >= 0 ? self.currentSheetIndex : index);
        if (index === self.currentSheetIndex || (self.pendingFrame >= sheet.frameOffset && self.pendingFrame < sheet.frameOffset + sheet.frameCount)) {
          self.drawFrame(self.pendingFrame);
        }
        self.root.dataset.state = "ready";
        /* Reconcile visual progress now that the requested frame can paint. */
        if (!self.raf) self.raf = requestAnimationFrame(self.tick);
        if (self.mobileFinishPending && self.mobilePointerId === null) {
          requestAnimationFrame(function () {
            if (self.destroyed || !self.mobileFinishPending) return;
            self.renderProgress(self.progress());
            self.finishMobileGesture();
          });
        }
        return bitmap;
      })
      .catch(function (error) {
        self.pendingSheets.delete(index);
        if (!self.loadedSheets.size) self.fallback(error.message);
        return null;
      });

    this.pendingSheets.set(index, promise);
    return promise;
  };

  /*
    Warm the browser HTTP cache without decoding every 11 MB spritesheet.
    Two quiet workers keep finger-driven playback fluid on a cold mobile load
    while the decoded sliding window remains under the iOS memory budget.
  */
  OrganicJourney.prototype.warmSheetNetworkCache = function () {
    if (this.staticMode || connectionIsSlow() || !window.fetch || !this.variant) return;

    var self = this;
    var mobile = this.lockScale && compactQuery.matches;
    var nextIndex = mobile ? 3 : 4;
    var total = this.variant.clip.sheets.length;

    function warmNext() {
      if (self.destroyed || nextIndex >= total) return;
      var sheet = self.variant.clip.sheets[nextIndex];
      nextIndex += 1;
      fetch(self.assetUrl(sheet.src), {
        credentials: "same-origin",
        cache: "force-cache"
      })
        .then(function (response) {
          if (!response.ok) return null;
          return response.blob();
        })
        .catch(function () { return null; })
        .then(warmNext);
    }

    var start = function () {
      warmNext();
      warmNext();
      if (!mobile) warmNext();
    };
    if (window.requestIdleCallback) {
      window.requestIdleCallback(start, { timeout: 700 });
    } else {
      setTimeout(start, 120);
    }
  };

  /*
    One definition of "which sheets do we want" drives BOTH prefetch and eviction.
    Before, prefetch asked for center±1 while eviction kept only 2 sheets on desktop, so every
    frame re-decoded a sheet the previous frame had just evicted (≈7 decodes per sheet while scrolling).
    Mobile keeps its 3-sheet budget; desktop keeps a look-ahead in the direction of travel.
  */
  OrganicJourney.prototype.sheetWindow = function () {
    return this.lockScale && compactQuery.matches ? { ahead: 1, behind: 1 } : { ahead: 4, behind: 2 };
  };

  OrganicJourney.prototype.wantedSheets = function (center, direction) {
    var w = this.sheetWindow();
    var total = this.variant.clip.sheets.length;
    var dir = direction < 0 ? -1 : 1;
    var list = [center];
    for (var d = 1; d <= Math.max(w.ahead, w.behind); d += 1) {
      var ahead = center + dir * d;
      var behind = center - dir * d;
      if (d <= w.ahead && ahead >= 0 && ahead < total) list.push(ahead);
      if (d <= w.behind && behind >= 0 && behind < total) list.push(behind);
    }
    return list;
  };

  OrganicJourney.prototype.trimMemory = function (center) {
    var self = this;
    var keep = new Set(this.wantedSheets(center, this.travelDirection || 1));
    this.loadedSheets.forEach(function (bitmap, index) {
      if (keep.has(index)) return;
      if (bitmap && bitmap.close) bitmap.close();
      self.loadedSheets.delete(index);
    });
  };

  OrganicJourney.prototype.prefetchNeighbors = function (center) {
    var list = this.wantedSheets(center, this.travelDirection || 1);
    for (var i = 1; i < list.length; i += 1) this.loadSheet(list[i]);
  };

  /* When the wanted sheet is not decoded yet, paint the closest frame we do have instead of freezing. */
  OrganicJourney.prototype.drawNearestLoaded = function (frame) {
    var sheets = this.variant.clip.sheets;
    var bestFrame = -1;
    var bestDistance = Infinity;
    this.loadedSheets.forEach(function (bitmap, index) {
      var sheet = sheets[index];
      if (!bitmap || !sheet) return;
      var low = sheet.frameOffset;
      var high = sheet.frameOffset + sheet.frameCount - 1;
      var candidate = frame < low ? low : frame > high ? high : frame;
      var distance = Math.abs(candidate - frame);
      if (distance < bestDistance) { bestDistance = distance; bestFrame = candidate; }
    });
    if (bestFrame >= 0) this.drawFrame(bestFrame);
  };

  OrganicJourney.prototype.requestFrame = function (frameIndex) {
    var max = this.variant.clip.frameCount - 1;
    var frame = clamp(Math.round(frameIndex), 0, max);
    var target = this.sheetForFrame(frame);
    var direction = frame > this.lastRequestedFrame ? 1 : frame < this.lastRequestedFrame ? -1 : (this.travelDirection || 1);
    this.travelDirection = direction;
    this.lastRequestedFrame = frame;
    this.pendingFrame = frame;
    this.currentSheetIndex = target.index;
    if (this.loadedSheets.has(target.index)) {
      this.drawFrame(frame);
    } else {
      this.loadSheet(target.index);
      this.drawNearestLoaded(frame);
    }
    this.prefetchNeighbors(target.index);
  };

  OrganicJourney.prototype.drawFrame = function (frameIndex) {
    var target = this.sheetForFrame(frameIndex);
    var bitmap = this.loadedSheets.get(target.index);
    if (!bitmap || !this.context) return;
    if (frameIndex === this.lastDrawnFrame && target.index === this.lastDrawnSheet) return;
    var sheet = target.sheet;
    var cell = this.variant.cell;
    /*
      Some browsers briefly restore canvas to its intrinsic 300×150 size when
      a file page is reloaded or its breakpoint changes. Reassert the render
      buffer before every paint so the window can never be drawn flattened.
    */
    if (this.canvas.width !== cell.width || this.canvas.height !== cell.height) {
      this.canvas.width = cell.width;
      this.canvas.height = cell.height;
    }
    var local = frameIndex - sheet.frameOffset;
    var sourceX = (local % sheet.columns) * this.variant.cell.width;
    var sourceY = Math.floor(local / sheet.columns) * this.variant.cell.height;
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.context.drawImage(
      bitmap,
      sourceX,
      sourceY,
      this.variant.cell.width,
      this.variant.cell.height,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
    this.lastDrawnFrame = frameIndex;
    this.lastDrawnSheet = target.index;
    if (!this.returnBanner && this.visualSource !== "return" && this.visualSource !== "still") {
      this.setVisualSource("canvas");
    }
  };

  /**
   * Scroll → progress (section-relative, not raw window.scrollY).
   */
  OrganicJourney.prototype.scrollMetrics = function () {
    var viewportHeight = this.lockScale ? this.stableVh : window.innerHeight;
    var rootHeight = this.root.offsetHeight;
    var usableScroll = Math.max(1, rootHeight - viewportHeight);
    /*
      scrollY is compositor-owned and monotonic during a touch gesture. Reading
      getBoundingClientRect here forced layout after every transform write and
      made Safari alternate between neighboring subpixels.
    */
    var sectionScroll = this.virtualGestureMode && this.lockScale && compactQuery.matches ?
      clamp(this.virtualSectionScroll, 0, usableScroll) :
      Math.max(0, Math.round(window.scrollY - this.sectionTop));
    var progress = clamp(sectionScroll / usableScroll, 0, 1);
    return {
      sectionScroll: sectionScroll,
      usableScroll: usableScroll,
      progress: progress,
      viewportHeight: viewportHeight
    };
  };

  OrganicJourney.prototype.progress = function () {
    return this.scrollMetrics().progress;
  };

  /**
   * Scroll → frame index.
   * Frames 0..landscapeFrame cover the closed→open shade (landscape still in-sequence).
   * After ~2.5vh of section scroll, remaining frames play landscape motion / whiteout.
   */
  OrganicJourney.prototype.frameForScroll = function (metrics) {
    var maxFrame = this.variant.clip.frameCount - 1;
    var landscapeFrame = Number(this.config.frames && this.config.frames.shadeOpen);
    if (!Number.isFinite(landscapeFrame) || landscapeFrame <= 0) {
      landscapeFrame = Math.round(maxFrame * 0.5);
    }
    landscapeFrame = clamp(landscapeFrame, 1, maxFrame - 1);

    var landscapeScroll = this.shadeScrollGate(metrics);

    var startFrame = this.replayFromReturn ? this.returnStartFrame() : 0;

    if (metrics.sectionScroll <= 0) return startFrame;

    if (metrics.sectionScroll < landscapeScroll) {
      /* Direct wheel-to-frame mapping avoids the fast middle burst of smoothstep. */
      var t = clamp(metrics.sectionScroll / landscapeScroll, 0, 1);
      return startFrame + t * (landscapeFrame - startFrame);
    }

    var remain = Math.max(1, metrics.usableScroll - landscapeScroll);
    var t2 = ease((metrics.sectionScroll - landscapeScroll) / remain);
    return landscapeFrame + t2 * (maxFrame - landscapeFrame);
  };

  OrganicJourney.prototype.returnStartFrame = function () {
    if (!this.variant) return 56;
    var maxFrame = this.variant.clip.frameCount - 1;
    var configured = Number(this.config.frames && this.config.frames.returnStart);
    if (!Number.isFinite(configured) || configured <= 0) configured = 56;
    return clamp(Math.round(configured), 1, maxFrame - 1);
  };

  OrganicJourney.prototype.usesReturnVideo = function () {
    /*
      return-loop-v3 has an opaque black plate and starts a second video
      compositor. Mobile reuses the already-decoded high-quality canvas frame:
      no black bars, no decoder hand-off and no source flicker while touching.
    */
    return Boolean(this.returnLoop && !compactQuery.matches);
  };

  OrganicJourney.prototype.syncMobileViewport = function () {
    if (!this.lockScale || !compactQuery.matches) {
      this.root.removeAttribute("data-mobile-short-viewport");
      document.documentElement.style.removeProperty("--aa-journey-vvh");
      return;
    }
    var height = visibleViewportHeight();
    this.stableVh = height;
    document.documentElement.style.setProperty("--aa-journey-vvh", height + "px");
    this.root.toggleAttribute("data-mobile-short-viewport", height <= 700);
  };

  /**
   * The intro uses virtual gesture progress on mobile: the document remains
   * physically fixed at scrollY=0 while Observer maps finger/wheel deltas to
   * the Journey timeline. This avoids Safari's visual viewport, address bar
   * and native scroll thread moving the entire page between animation frames.
   */
  OrganicJourney.prototype.enableMobileGesture = function () {
    if (
      !this.lockScale || !compactQuery.matches || this.staticMode ||
      this.hasCompleted || this.returnBanner || this.mobileObserver ||
      window.scrollY > 2 ||
      !window.gsap || !window.ScrollTrigger ||
      typeof window.ScrollTrigger.observe !== "function"
    ) return;

    window.gsap.registerPlugin(window.ScrollTrigger);
    window.ScrollTrigger.config({ ignoreMobileResize: true });
    if (typeof window.ScrollTrigger.normalizeScroll === "function") {
      window.ScrollTrigger.normalizeScroll(false);
    }

    this.syncMobileViewport();
    this.root.style.height = scrollTrackPx(this.root, this.stableVh) + "px";
    this.virtualGestureMode = true;
    this.virtualSectionScroll = 0;
    this.visualSectionScroll = 0;
    this.mobileGestureComplete = false;
    this.mobileFinishPending = false;
    this.mobileSectionTop = this.sectionTop;
    document.documentElement.classList.add("aa-journey-gesture-lock");
    document.body.classList.add("aa-journey-gesture-lock");

    var self = this;
    this.mobileGestureTarget = this.sticky || this.root;
    this.mobileGestureTarget.addEventListener("pointerdown", this.onMobilePointerDown, { passive: false });
    this.mobileGestureTarget.addEventListener("pointermove", this.onMobilePointerMove, { passive: false });
    this.mobileGestureTarget.addEventListener("pointerup", this.onMobilePointerEnd, { passive: false });
    this.mobileGestureTarget.addEventListener("pointercancel", this.onMobilePointerEnd, { passive: false });

    /* Observer remains for trackpads/mouse wheels in narrow desktop previews. */
    this.mobileObserver = window.ScrollTrigger.observe({
      target: this.mobileGestureTarget,
      type: "wheel",
      preventDefault: true,
      allowClicks: true,
      lockAxis: true,
      tolerance: 0,
      debounce: true,
      onChangeY: function (observer) {
        self.applyMobileGestureDelta(Number(observer.deltaY) || 0);
      },
      onStop: function () {
        if (self.mobileGestureComplete) self.finishMobileGesture();
      },
      onStopDelay: 0.12
    });
    this.root.setAttribute("data-mobile-input", "captured");
  };

  OrganicJourney.prototype.onMobilePointerDown = function (event) {
    if (!this.virtualGestureMode || this.mobilePointerId !== null || event.isPrimary === false) return;
    if (event.button !== undefined && event.button !== 0) return;
    if (event.target && event.target.closest && event.target.closest("a,button,input,select,textarea")) return;

    this.stopMobileInertia();
    this.mobilePointerId = event.pointerId;
    this.mobilePointerY = event.clientY;
    this.mobileVelocitySamples = [{ t: event.timeStamp || performance.now(), y: event.clientY }];
    if (this.mobileGestureTarget && this.mobileGestureTarget.setPointerCapture) {
      try { this.mobileGestureTarget.setPointerCapture(event.pointerId); } catch (error) {}
    }
    event.preventDefault();
  };

  OrganicJourney.prototype.onMobilePointerMove = function (event) {
    if (!this.virtualGestureMode || event.pointerId !== this.mobilePointerId) return;
    var delta = this.mobilePointerY - event.clientY;
    this.mobilePointerY = event.clientY;
    var now = event.timeStamp || performance.now();
    this.mobileVelocitySamples.push({ t: now, y: event.clientY });
    while (this.mobileVelocitySamples.length > 2 && now - this.mobileVelocitySamples[0].t > 100) {
      this.mobileVelocitySamples.shift();
    }
    event.preventDefault();
    this.applyMobileGestureDelta(delta);
  };

  OrganicJourney.prototype.onMobilePointerEnd = function (event) {
    if (event.pointerId !== this.mobilePointerId) return;
    if (this.mobileGestureTarget && this.mobileGestureTarget.releasePointerCapture) {
      try { this.mobileGestureTarget.releasePointerCapture(event.pointerId); } catch (error) {}
    }
    this.mobilePointerId = null;
    event.preventDefault();
    if (!this.mobileGestureComplete && this.startMobileInertia(event)) return;
    if (this.mobileGestureComplete) {
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
      this.renderProgress(this.progress());
      this.finishMobileGesture();
    }
  };

  /*
    Release glide. Without it the window stopped dead the moment the finger
    lifted, which reads as broken on a phone where every page keeps gliding.
    The velocity of the last ~100ms of the drag decays with an iOS-like
    friction curve and feeds the same virtual timeline as the finger.
  */
  OrganicJourney.prototype.startMobileInertia = function (event) {
    var samples = this.mobileVelocitySamples;
    this.mobileVelocitySamples = [];
    if (!samples || samples.length < 2) return false;
    var last = samples[samples.length - 1];
    var first = samples[0];
    var releaseGap = (event && event.timeStamp ? event.timeStamp : performance.now()) - last.t;
    var span = last.t - first.t;
    /* A finger that stopped before lifting should not glide. */
    if (span <= 0 || releaseGap > 80) return false;
    var velocity = (first.y - last.y) / span;
    if (Math.abs(velocity) < 0.25) return false;
    this.mobileInertiaVelocity = clamp(velocity, -4.5, 4.5);
    this.mobileInertiaLast = performance.now();
    this.mobileInertiaRaf = requestAnimationFrame(this.stepMobileInertia);
    return true;
  };

  OrganicJourney.prototype.stepMobileInertia = function (now) {
    this.mobileInertiaRaf = 0;
    if (!this.virtualGestureMode || this.destroyed) return;
    var dt = clamp(now - this.mobileInertiaLast, 1, 50);
    this.mobileInertiaLast = now;
    /* 0.9965^ms ≈ native momentum: a 2px/ms flick glides ~570px over ~1.3s. */
    var decay = Math.pow(0.9965, dt);
    var travelled = this.mobileInertiaVelocity * (1 - decay) / (1 - 0.9965);
    this.mobileInertiaVelocity *= decay;
    this.applyMobileGestureDelta(travelled);
    var atEdge = this.virtualSectionScroll <= 0 && this.mobileInertiaVelocity < 0;
    if (!this.mobileGestureComplete && !atEdge && Math.abs(this.mobileInertiaVelocity) > 0.02) {
      this.mobileInertiaRaf = requestAnimationFrame(this.stepMobileInertia);
      return;
    }
    this.mobileInertiaVelocity = 0;
    if (this.mobileGestureComplete) {
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
      this.renderProgress(this.progress());
      this.finishMobileGesture();
    }
  };

  OrganicJourney.prototype.stopMobileInertia = function () {
    if (this.mobileInertiaRaf) cancelAnimationFrame(this.mobileInertiaRaf);
    this.mobileInertiaRaf = 0;
    this.mobileInertiaVelocity = 0;
  };

  OrganicJourney.prototype.applyMobileGestureDelta = function (delta) {
    if (!this.virtualGestureMode || !this.variant || this.destroyed) return;
    delta = (Number(delta) || 0) * this.mobileGestureGain;
    if (Math.abs(delta) < 0.01) return;

    var metrics = this.scrollMetrics();
    this.virtualSectionScroll = clamp(
      this.virtualSectionScroll + delta,
      0,
      metrics.usableScroll
    );
    if (this.virtualSectionScroll / metrics.usableScroll >= 0.995) {
      this.mobileGestureComplete = true;
      this.hasCompleted = true;
    }
    this.active = true;
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  };

  OrganicJourney.prototype.finishMobileGesture = function () {
    if (!this.virtualGestureMode || !this.mobileGestureComplete) return;
    var metrics = this.scrollMetrics();
    var finalFrame = this.variant.clip.frameCount - 1;
    var finalSheet = this.sheetForFrame(finalFrame);
    var finalReady = this.loadedSheets.has(finalSheet.index) &&
      this.lastDrawnFrame === finalFrame &&
      this.visualSectionScroll >= metrics.usableScroll * 0.995;

    /*
      Do not release the document into the cream section until the final
      Journey frame and its matching effects have actually been painted.
    */
    if (!finalReady) {
      this.mobileFinishPending = true;
      this.requestFrame(finalFrame);
      this.loadSheet(finalSheet.index);
      return;
    }

    this.mobileFinishPending = false;
    /*
      Hand off to the first section that is actually rendered. In the clean
      portfolio mode every store section is display:none and reports top 0,
      which sent the page back to scrollY 0 and replayed the closed window.
    */
    var nextSection = this.root.nextElementSibling;
    while (nextSection && !nextSection.getClientRects().length) nextSection = nextSection.nextElementSibling;
    var trackEnd = nextSection ?
      Math.round(nextSection.getBoundingClientRect().top + window.scrollY) :
      Math.round(Math.max(0, this.mobileSectionTop) + this.root.offsetHeight);
    /*
      Land where the sticky scene still shows this exact final frame full screen
      (track end minus one viewport). The release is then invisible and the
      next native swipe carries the page into the following section.
    */
    var targetY = Math.max(0, trackEnd - this.stableVh);
    this.disableMobileGesture(targetY);
  };

  OrganicJourney.prototype.disableMobileGesture = function (handoffY) {
    this.stopMobileInertia();
    if (this.mobileObserver) {
      this.mobileObserver.kill();
      this.mobileObserver = null;
    }
    if (this.mobileGestureTarget) {
      this.mobileGestureTarget.removeEventListener("pointerdown", this.onMobilePointerDown);
      this.mobileGestureTarget.removeEventListener("pointermove", this.onMobilePointerMove);
      this.mobileGestureTarget.removeEventListener("pointerup", this.onMobilePointerEnd);
      this.mobileGestureTarget.removeEventListener("pointercancel", this.onMobilePointerEnd);
      if (this.mobilePointerId !== null && this.mobileGestureTarget.releasePointerCapture) {
        try { this.mobileGestureTarget.releasePointerCapture(this.mobilePointerId); } catch (error) {}
      }
    }
    this.mobileGestureTarget = null;
    this.mobilePointerId = null;
    if (window.ScrollTrigger && typeof window.ScrollTrigger.normalizeScroll === "function") {
      window.ScrollTrigger.normalizeScroll(false);
    }
    var hasHandoff = Number.isFinite(handoffY);
    var previousScrollBehavior = document.documentElement.style.scrollBehavior;
    if (hasHandoff) {
      /* The page stylesheet uses smooth scrolling; the hidden handoff must be atomic. */
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, handoffY);
    }
    document.documentElement.classList.remove("aa-journey-gesture-lock");
    document.body.classList.remove("aa-journey-gesture-lock");
    this.virtualGestureMode = false;
    this.virtualSectionScroll = 0;
    this.visualSectionScroll = 0;
    this.mobileGestureComplete = false;
    this.mobileFinishPending = false;
    this.root.removeAttribute("data-mobile-input");

    if (hasHandoff) {
      var self = this;
      this.lastPageScrollY = handoffY;
      requestAnimationFrame(function () {
        if (self.destroyed) return;
        window.scrollTo(0, handoffY);
        self.lastPageScrollY = window.scrollY;
        self.renderProgress(self.progress());
        document.documentElement.style.scrollBehavior = previousScrollBehavior;
      });
    }
  };

  OrganicJourney.prototype.onSkip = function () {
    this.disableMobileGesture();
  };

  OrganicJourney.prototype.playReturnVideo = function () {
    var video = this.returnLoop;
    if (!video || typeof video.play !== "function") return;
    if (!this.usesReturnVideo()) {
      video.pause();
      return;
    }
    video.muted = true;
    video.playsInline = true;
    video.playbackRate = 0.35;
    video.play().catch(function () {});
    requestAnimationFrame(function () {
      if (!video.isConnected) return;
      video.play().catch(function () {});
    });
  };

  OrganicJourney.prototype.calculateTargetScale = function () {
    if (!this.config || !this.visual) return 1;
    var aperture = this.config.aperture;
    var rect = this.visual.getBoundingClientRect();
    var baseWidth = rect.width / Math.max(0.001, this.currentScale);
    var baseHeight = rect.height / Math.max(0.001, this.currentScale);
    var apertureWidth = baseWidth * aperture.width;
    var apertureHeight = baseHeight * aperture.height;
    return Math.max(window.innerWidth / apertureWidth, window.innerHeight / apertureHeight) * 1.2;
  };

  OrganicJourney.prototype.renderStatic = function () {
    if (!this.variant) return;
    /* Reduced motion / Save Data must remain usable: show the open destination. */
    var still = this.variant.staticStill || this.variant.finalStill || this.variant.poster;
    this.poster.src = this.assetUrl(still && still.src);
    this.setVisualSource("poster");
    this.visual.style.setProperty("--aa-final-opacity", "0");
    this.applyVisualScale(1);
    this.applyPortalWhite(0);
    this.applyPortalExposure(0);
    this.applyCloudDescent(0);
    this.applyPortalChrome(1);
    this.root.style.setProperty("--aa-copy-opacity", "1");
  };

  OrganicJourney.prototype.tick = function () {
    this.raf = 0;
    if (this.destroyed || this.staticMode || !this.variant) return;
    this.renderProgress(this.progress());
    /* One-shot RAF only — no perpetual loop (mobile jitter source). */
  };

  OrganicJourney.prototype.collapseToReturnBanner = function () {
    if (!this.lockScale || this.returnBanner || !this.variant) return;

    var shop = this.root.nextElementSibling;
    var beforeY = window.scrollY;
    var beforeShopTop = shop ? shop.getBoundingClientRect().top + beforeY : 0;
    var openFrame = this.returnStartFrame();
    var mobileReturn = compactQuery.matches;

    this.returnBanner = true;
    this.disableMobileGesture();
    this.root.setAttribute("data-return-banner", "true");
    if (mobileReturn) {
      /*
        Keep the original scroll track on touch devices. Collapsing more than
        four viewports while a finger-scroll still has momentum makes Safari
        and Chrome fight the document correction, which reads as a shake and
        a jump. The Journey remains visually frozen open, but its geometry is
        stable until the visitor reaches the top.
      */
      this.root.setAttribute("data-mobile-return", "true");
      this.root.style.setProperty("--aa-return-track-height", this.root.style.height);
    } else {
      this.root.style.height = this.stableVh + "px";
      this.root.style.minHeight = this.stableVh + "px";
    }

    this.requestFrame(openFrame);
    this.setVisualSource(this.usesReturnVideo() ? "return" : "still");
    this.applyVisualScale(1);
    this.applyPortalWhite(0);
    this.applyPortalExposure(0);
    this.applyCloudDescent(0);
    this.applyPortalChrome(1);
    if (this.visual) this.visual.style.setProperty("--aa-final-opacity", "0");
    this.root.style.setProperty("--aa-progress", "0");
    if (this.usesReturnVideo()) {
      this.playReturnVideo();
    } else if (this.returnLoop) {
      this.returnLoop.pause();
    }

    /* Desktop removes the track, so compensate once. Mobile never mutates it. */
    if (shop && !mobileReturn) {
      var afterShopTop = shop.getBoundingClientRect().top + beforeY;
      var removedBeforeShop = beforeShopTop - afterShopTop;
      window.scrollTo(0, Math.max(0, beforeY - removedBeforeShop));
      this.lastPageScrollY = window.scrollY;
    }

    var self = this;
    var openSheet = this.sheetForFrame(openFrame);
    this.loadSheet(openSheet.index).then(function () {
      if (!self.returnBanner || self.destroyed) return;
      self.drawFrame(openFrame);
    });
  };

  OrganicJourney.prototype.rearmFromReturnBanner = function () {
    if (!this.returnBanner || !this.variant) return;

    var startFrame = this.returnStartFrame();
    this.returnBanner = false;
    this.replayFromReturn = true;
    this.hasCompleted = false;
    this.mobileGestureComplete = false;
    this.virtualSectionScroll = 0;
    this.visualSectionScroll = 0;
    this.mobileFinishPending = false;
    this.root.removeAttribute("data-return-banner");
    this.root.removeAttribute("data-mobile-return");
    this.root.setAttribute("data-replay-from-return", "true");
    this.root.style.height = scrollTrackPx(this.root, this.stableVh) + "px";
    this.root.style.minHeight = "";
    this.root.style.removeProperty("--aa-return-track-height");
    this.lastScaleCss = "";
    this.currentScale = 1;
    this.applyVisualScale(1);
    this.applyPortalWhite(0);
    this.applyPortalExposure(0);
    this.applyCloudDescent(0);
    this.applyPortalChrome(1);
    this.root.style.setProperty("--aa-progress", "0");
    this.requestFrame(startFrame);
    this.setVisualSource(this.usesReturnVideo() ? "return" : "still");
    if (this.usesReturnVideo()) {
      this.playReturnVideo();
    } else if (this.returnLoop) {
      this.returnLoop.pause();
    }
    this.lastPageScrollY = window.scrollY;
    this.enableMobileGesture();
  };

  OrganicJourney.prototype.onScroll = function () {
    if (this.destroyed || this.staticMode || !this.variant) return;
    /* During the intro the document is fixed; only virtual gesture progress moves. */
    if (this.virtualGestureMode) return;
    var pageY = window.scrollY;
    var isReturning = pageY < this.lastPageScrollY - 1;
    this.lastPageScrollY = pageY;

    if (this.lockScale && this.hasCompleted && !this.returnBanner && isReturning) {
      this.collapseToReturnBanner();
      return;
    }
    if (this.returnBanner) {
      if (pageY <= 2) this.rearmFromReturnBanner();
      return;
    }
    if (this.replayFromReturn && pageY > 2 && this.usesReturnVideo()) {
      this.setVisualSource("canvas");
    }
    this.active = true;
    /* Coalesce all scroll events into a single pending rAF paint. */
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  };

  OrganicJourney.prototype.onVisibility = function (entries) {
    this.active = entries.some(function (entry) { return entry.isIntersecting; });
    if (this.active && (this.returnBanner || this.replayFromReturn) && this.usesReturnVideo()) {
      this.playReturnVideo();
    }
    if (this.active && !this.raf && !this.staticMode && this.variant) {
      this.raf = requestAnimationFrame(this.tick);
    }
    if (this.active && this.variant && !this.hasCompleted && !this.returnBanner) {
      this.enableMobileGesture();
    }
    if (!this.active && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (!this.active && !this.staticMode && this.variant) {
      /* One last paint so reverse-to-top cannot leave a late frame stuck. */
      this.renderProgress(this.progress());
    }
  };

  OrganicJourney.prototype.onBreakpoint = function () {
    if (!this.config || this.staticMode) return;
    this.disableMobileGesture();
    this.bindVariant(this.pickVariantKey(), false);
  };

  OrganicJourney.prototype.onOrientation = function () {
    this.stableVh = visibleViewportHeight();
    this.syncMobileViewport();
    this.lastInnerW = window.innerWidth;
    this.lastInnerH = window.innerHeight;
    this.onResize(true);
  };

  OrganicJourney.prototype.onResize = function (force) {
    if (!this.config) return;
    /* Locking body overflow can change desktop-emulated scrollbar width. */
    if (this.virtualGestureMode && force !== true) return;
    var width = window.innerWidth;
    var height = window.innerHeight;
    var widthDelta = Math.abs(width - this.lastInnerW);
    var heightDelta = Math.abs(height - this.lastInnerH);
    /* Mobile URL-bar: ignore height-only chatter entirely on homepage. */
    var heightThreshold = this.lockScale ? 120 : (compactQuery.matches ? 72 : 48);
    /* Browser chrome can report 1–3px width chatter during a touch scroll. */
    var widthThreshold = this.lockScale && compactQuery.matches ? 8 : 1;
    var meaningful = force === true || widthDelta >= widthThreshold || (!this.lockScale && heightDelta >= heightThreshold);

    if (!meaningful) return;

    this.lastInnerW = width;
    this.lastInnerH = height;
    if (force === true || widthDelta >= widthThreshold) {
      this.stableVh = visibleViewportHeight();
      this.syncMobileViewport();
    }

    this.targetScale = 1;
    this.cachedPortalFillScale = 0;
    this.lastScaleCss = "";
    this.lastDrawnFrame = -1;
    this.lastDrawnSheet = -1;
    if (!this.staticMode) {
      this.root.style.height = scrollTrackPx(this.root, this.stableVh) + "px";
      this.sectionTop = this.root.getBoundingClientRect().top + window.scrollY;
      this.bindVariant(this.pickVariantKey(), false);
    } else {
      this.renderStatic();
    }
  };

  OrganicJourney.prototype.fallback = function (message) {
    this.disableMobileGesture();
    this.staticMode = true;
    this.root.dataset.state = "fallback";
    this.root.style.height = "100dvh";
    if (this.status) this.status.textContent = message || "A still view is available";
    if (this.root.dataset.fallbackPoster) this.poster.src = this.root.dataset.fallbackPoster;
    this.setVisualSource("poster");
    if (this.visual) {
      this.visual.style.setProperty("--aa-final-opacity", "0");
      this.applyVisualScale(1);
    }
    this.applyPortalWhite(0);
    this.applyPortalExposure(0);
    this.applyCloudDescent(0);
    this.applyPortalChrome(1);
    this.root.style.setProperty("--aa-copy-opacity", "1");
  };

  OrganicJourney.prototype.destroy = function () {
    var self = this;
    this.destroyed = true;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.visibilityObserver.disconnect();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    window.removeEventListener("scroll", this.onScroll);
    window.removeEventListener("orientationchange", this.onOrientation);
    window.removeEventListener("resize", this.onResize);
    if (this.cta) this.cta.removeEventListener("click", this.onSkip);
    this.disableMobileGesture();
    if (compactQuery.removeEventListener) {
      compactQuery.removeEventListener("change", this.onBreakpoint);
    } else if (compactQuery.removeListener) {
      compactQuery.removeListener(this.onBreakpoint);
    }
    this.loadedSheets.forEach(function (bitmap) {
      if (bitmap && bitmap.close) bitmap.close();
    });
    this.loadedSheets.clear();
    this.pendingSheets.clear();
    instances.delete(self.root);
  };

  function mount(root) {
    if (!root || instances.has(root)) return;
    instances.set(root, new OrganicJourney(root));
  }

  function mountWithin(scope) {
    if (scope && scope.matches && scope.matches("[data-journey-organic]")) mount(scope);
    (scope || document).querySelectorAll("[data-journey-organic]").forEach(mount);
  }

  function destroyWithin(scope) {
    if (!scope) return;
    var roots = [];
    if (scope.matches && scope.matches("[data-journey-organic]")) roots.push(scope);
    scope.querySelectorAll("[data-journey-organic]").forEach(function (root) { roots.push(root); });
    roots.forEach(function (root) {
      var instance = instances.get(root);
      if (instance) instance.destroy();
    });
  }

  window.__AAOrganicJourneyRuntime = {
    mountWithin: mountWithin,
    destroyWithin: destroyWithin
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { mountWithin(document); }, { once: true });
  } else {
    mountWithin(document);
  }

  document.addEventListener("shopify:section:load", function (event) { mountWithin(event.target); });
  document.addEventListener("shopify:section:unload", function (event) { destroyWithin(event.target); });
})();
