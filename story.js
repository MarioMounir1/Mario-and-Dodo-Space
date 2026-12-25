/**
 * Scroll story: a heart pendant comes down on its chain, touches the phone,
 * and the phone opens our memories. Scrolling plays the opening; the photos
 * are then swiped left and right by hand (or with the arrows).
 * The gallery below holds the same photos, so this stays hidden without JS
 * and when the visitor prefers reduced motion.
 */
(function () {
  const cfg = window.SCRAPBOOK_CONFIG;
  const story = document.getElementById("story");
  if (!cfg || !cfg.scrollStory || !story) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const $ = (sel) => story.querySelector(sel);
  const dusk = $(".story-dusk");
  const phone = $(".story-phone");
  const pendant = $(".story-pendant");
  const rings = [...story.querySelectorAll(".story-ring")];
  const banner = $(".story-banner");
  const page = $(".story-page");
  const track = $(".story-track");
  const captionBox = $(".story-captions");
  const prev = $(".story-prev");
  const next = $(".story-next");

  // Chat screenshots don't read at this size, so only real photos are used.
  const photos = cfg.photos.filter((p) => p.fit !== "contain").slice(0, 5);
  if (!photos.length) return;

  function addCaption(en, ar) {
    const el = document.createElement("div");
    el.className = "story-caption";
    const arEl = document.createElement("p");
    arEl.className = "story-caption-ar";
    arEl.dir = "rtl";
    arEl.lang = "ar";
    arEl.textContent = ar || "";
    const enEl = document.createElement("p");
    enEl.className = "story-caption-en";
    enEl.dir = "auto";
    enEl.textContent = en || "";
    el.append(enEl, arEl);
    captionBox.appendChild(el);
    return el;
  }

  function addSlide(photo) {
    const slide = document.createElement("div");
    slide.className = "story-slide";
    const img = document.createElement("img");
    img.src = photo.src;
    img.alt = photo.caption || "Our memory";
    img.decoding = "async";
    img.draggable = false;
    if (photo.focus) img.style.objectPosition = photo.focus;
    slide.appendChild(img);
    track.appendChild(slide);
  }

  $(".story-banner-title").textContent = `${cfg.yourName} & ${cfg.herName}`;
  $(".story-banner-text").textContent = cfg.scrollStory.notification;
  $(".story-page-title").textContent = cfg.galleryHeading;
  $(".story-page-names").textContent = `${cfg.yourName} & ${cfg.herName}`;
  const days = Math.max(0, Math.floor((Date.now() - new Date(cfg.startDateISO)) / 86400000));
  $(".story-days-num").textContent = String(days);

  const intro = addCaption(cfg.scrollStory.intro, cfg.scrollStory.introAr);
  const captions = photos.map((p) => addCaption(p.caption, p.captionAr));
  photos.forEach(addSlide);

  story.classList.add("is-ready");

  // ---------- Timeline (fractions of the pinned scroll) ----------
  const TOUCH = 0.4;
  const OPEN_START = 0.52;
  const OPEN_END = 0.72;

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => a + (b - a) * t;

  let vh = 0;
  let phoneTop = 0;
  let pendantH = 0;
  let distance = 1;
  let captionsShown = 0;

  function measure() {
    vh = $(".story-stage").clientHeight;
    phoneTop = phone.offsetTop;
    pendantH = pendant.offsetHeight;
    distance = Math.max(1, story.offsetHeight - vh);
  }

  // p: the pinned opening, 0 to 1. exit: how far the scene has scrolled away.
  function draw(p, exit) {
    const stay = 1 - smooth(span(exit, 0, 0.35));
    dusk.style.opacity = smooth(span(p, 0, 0.14)) * stay;

    // Phone rises, then gets a small knock when the pendant touches it.
    const rise = outCubic(span(p, 0, 0.26));
    const knock = Math.sin(span(p, TOUCH, TOUCH + 0.09) * Math.PI);
    phone.style.transform =
      `translate3d(0, ${mix(vh * 0.75, 0, rise) + knock * 7}px, 0) rotateX(${mix(38, 0, rise)}deg)`;
    phone.style.opacity = span(p, 0, 0.05);

    // Pendant: chain lowers, swings less as it settles, then is drawn back up.
    const drop = smooth(span(p, 0.1, TOUCH));
    const lift = smooth(span(p, TOUCH + 0.07, OPEN_END));
    const touchY = phoneTop + 10 - pendantH;
    const away = -pendantH - 40; // clears its own shadow
    const y = mix(mix(away, touchY, drop), away, lift);
    const swing = Math.sin(p * 50) * 5 * (1 - drop) + Math.sin(p * 45) * 3 * lift;
    pendant.style.transform = `translate3d(-50%, ${y}px, 0) rotate(${swing}deg)`;

    rings.forEach((ring, i) => {
      const t = span(p, TOUCH + i * 0.03, TOUCH + 0.14 + i * 0.03);
      ring.style.opacity = t > 0 && t < 1 ? (1 - t) * 0.8 : 0;
      ring.style.transform = `translate(-50%, -50%) scale(${mix(0.15, 1, outCubic(t))})`;
    });

    // Screen: notification, then the memories page grows out of it.
    const note = outCubic(span(p, TOUCH + 0.01, TOUCH + 0.07));
    const open = smooth(span(p, OPEN_START, OPEN_END));
    banner.style.opacity = note * (1 - span(open, 0, 0.4));
    banner.style.transform = `translateY(${mix(-120, 0, note)}%)`;
    page.style.clipPath =
      `inset(${mix(9, 0, open)}% ${mix(5, 0, open)}% ${mix(80, 0, open)}% round ${mix(18, 0, open)}px)`;
    page.style.opacity = span(open, 0, 0.25);
    page.style.visibility = open > 0 ? "visible" : "hidden";
    story.classList.toggle("is-open", open > 0.9 && stay > 0.5);

    const introOut = span(p, OPEN_START, 0.6);
    setCaption(intro, span(p, 0.08, 0.2) * (1 - introOut), 0, introOut * -26);
    captionsShown = span(p, 0.62, OPEN_END) * stay;
    drawCaptions();
  }

  function setCaption(el, opacity, x, y) {
    el.style.opacity = opacity;
    el.style.transform = `translate(${x}px, ${y}px)`;
  }

  // ---------- Photos: native sideways swipe, captions follow the finger ----------
  const position = () => track.scrollLeft / (track.clientWidth || 1);

  function drawCaptions() {
    const pos = position();
    captions.forEach((el, i) => {
      const off = i - pos;
      setCaption(el, clamp(1 - Math.abs(off) * 2.2) * captionsShown, off * 60, 0);
    });
    prev.disabled = pos < 0.5;
    next.disabled = pos > photos.length - 1.5;
  }

  // Remember where the arrows are heading, so quick taps add up mid-slide.
  let heading = null;
  let restTimer = 0;

  function step(direction) {
    const from = heading === null ? Math.round(position()) : heading;
    heading = Math.min(photos.length - 1, Math.max(0, from + direction));
    track.scrollTo({ left: heading * track.clientWidth, behavior: "smooth" });
  }

  function onSwipe() {
    drawCaptions();
    clearTimeout(restTimer);
    restTimer = setTimeout(() => (heading = null), 150);
  }

  prev.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  track.addEventListener("scroll", onSwipe, { passive: true });

  // ---------- Scroll loop: eases toward the scroll position, then rests ----------
  let current = -1;
  let frame = 0;

  function tick() {
    frame = 0;
    const scrolled = -story.getBoundingClientRect().top / distance;
    const target = Math.min(1 + vh / distance, Math.max(0, scrolled));
    const eased = current < 0 ? target : current + (target - current) * 0.16;
    const settled = Math.abs(target - eased) < 0.0003;
    const value = settled ? target : eased;
    if (value !== current) {
      current = value;
      draw(Math.min(1, current), Math.max(0, ((current - 1) * distance) / vh));
    }
    if (!settled) request();
  }

  function request() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function refresh() {
    measure();
    current = -1;
    request();
  }

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", refresh);
  refresh();
})();
