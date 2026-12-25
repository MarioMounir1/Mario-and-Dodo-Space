/**
 * Scroll story: a heart pendant comes down on its chain, touches the phone,
 * and the phone opens our memories. Scroll position drives every frame.
 * Decorative only (the gallery below holds the same photos), so it stays
 * hidden without JS and when the visitor prefers reduced motion.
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
  const cardLayer = $(".story-cards");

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

  function addPhoto(parent, className, photo) {
    const holder = document.createElement("div");
    holder.className = className;
    const img = document.createElement("img");
    img.src = photo.src;
    img.alt = "";
    img.decoding = "async";
    if (photo.focus) img.style.objectPosition = photo.focus;
    holder.appendChild(img);
    parent.appendChild(holder);
    return holder;
  }

  $(".story-banner-title").textContent = `${cfg.yourName} & ${cfg.herName}`;
  $(".story-banner-text").textContent = cfg.scrollStory.notification;
  $(".story-page-title").textContent = cfg.galleryHeading;
  $(".story-page-names").textContent = `${cfg.yourName} & ${cfg.herName}`;
  const days = Math.max(0, Math.floor((Date.now() - new Date(cfg.startDateISO)) / 86400000));
  $(".story-days-num").textContent = String(days);

  const intro = addCaption(cfg.scrollStory.intro, cfg.scrollStory.introAr);
  const captions = photos.map((p) => addCaption(p.caption, p.captionAr));
  photos.forEach((p) => addPhoto(track, "story-slide", p));
  const cards = photos.map((p) => addPhoto(cardLayer, "story-card", p));

  story.classList.add("is-ready");

  // ---------- Timeline (fractions of the pinned scroll) ----------
  const TOUCH = 0.25;
  const SLIDES_START = 0.4;
  const SLIDES_END = 0.78;

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const outCubic = (t) => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => a + (b - a) * t;

  // Where each photo lands, as fractions of the stage, plus its tilt.
  const WIDE = [[-0.36, -0.12, -9], [-0.19, 0.13, 5], [0, -0.1, -3], [0.19, 0.14, 7], [0.36, -0.1, -6]];
  const TALL = [[-0.23, -0.27, -9], [0.23, -0.21, 7], [0, 0.01, -3], [-0.23, 0.27, 6], [0.24, 0.29, -8]];

  let vw = 0;
  let vh = 0;
  let phoneTop = 0;
  let pendantH = 0;
  let distance = 1;

  function measure() {
    const stage = $(".story-stage");
    vw = stage.clientWidth;
    vh = stage.clientHeight;
    phoneTop = phone.offsetTop;
    pendantH = pendant.offsetHeight;
    distance = Math.max(1, story.offsetHeight - vh);
  }

  function draw(p) {
    dusk.style.opacity = smooth(span(p, 0, 0.1)) * (1 - smooth(span(p, 0.84, 0.97)));

    // Phone rises, gets a small knock when touched, then gives way to the photos.
    const rise = outCubic(span(p, 0, 0.16));
    const knock = Math.sin(span(p, TOUCH, TOUCH + 0.05) * Math.PI);
    const leave = smooth(span(p, 0.8, 0.9));
    phone.style.opacity = 1 - leave;
    phone.style.transform =
      `translate3d(0, ${mix(vh * 0.75, 0, rise) + knock * 7}px, 0) ` +
      `rotateX(${mix(38, 0, rise)}deg) scale(${1 - leave * 0.22})`;

    // Pendant: chain lowers, swings less as it settles, then is drawn back up.
    const drop = smooth(span(p, 0.08, TOUCH));
    const lift = smooth(span(p, TOUCH + 0.03, SLIDES_START));
    const touchY = phoneTop + 10 - pendantH;
    const away = -pendantH - 40; // clears its own shadow
    const y = mix(mix(away, touchY, drop), away, lift);
    const swing = Math.sin(p * 95) * 5 * (1 - drop) + Math.sin(p * 80) * 3 * lift;
    pendant.style.transform = `translate3d(-50%, ${y}px, 0) rotate(${swing}deg)`;

    rings.forEach((ring, i) => {
      const t = span(p, TOUCH + i * 0.018, TOUCH + 0.08 + i * 0.018);
      ring.style.opacity = t > 0 && t < 1 ? (1 - t) * 0.8 : 0;
      ring.style.transform = `translate(-50%, -50%) scale(${mix(0.15, 1, outCubic(t))})`;
    });

    // Screen: notification, then the memories page grows out of it.
    const note = outCubic(span(p, TOUCH + 0.01, TOUCH + 0.05));
    const open = smooth(span(p, 0.32, SLIDES_START));
    banner.style.opacity = note * (1 - span(open, 0, 0.4));
    banner.style.transform = `translateY(${mix(-120, 0, note)}%)`;
    page.style.clipPath =
      `inset(${mix(9, 0, open)}% ${mix(5, 0, open)}% ${mix(80, 0, open)}% round ${mix(18, 0, open)}px)`;
    page.style.opacity = span(open, 0, 0.25);

    // Each photo rests for a while, then the next one slides in.
    const raw = span(p, SLIDES_START, SLIDES_END) * photos.length;
    const index = Math.min(photos.length - 1, Math.floor(raw));
    const turn = index < photos.length - 1 ? smooth(span(raw - index, 0.62, 1)) : 0;
    const pos = index + turn;
    track.style.transform = `translate3d(${-pos * 100}%, 0, 0)`;

    const introOut = span(p, 0.33, 0.38);
    setCaption(intro, span(p, 0.05, 0.12) * (1 - introOut), introOut);
    const captionsIn = span(p, 0.38, 0.42) * (1 - span(p, 0.79, 0.83));
    captions.forEach((el, i) => {
      const off = pos - i;
      setCaption(el, clamp(1 - Math.abs(off) * 2.2) * captionsIn, off);
    });

    // Photos leave the phone and settle on the paper as prints.
    const places = vw < 700 ? TALL : WIDE;
    cards.forEach((card, i) => {
      const t = outCubic(span(p, 0.8 + i * 0.012, 0.93 + i * 0.012));
      const [x, cy, tilt] = places[i];
      card.style.opacity = span(t, 0, 0.25);
      card.style.transform =
        `translate(-50%, -50%) translate3d(${x * vw * t}px, ${cy * vh * t}px, 0) ` +
        `rotate(${tilt * t}deg) scale(${mix(0.55, 1, t)})`;
    });
  }

  function setCaption(el, opacity, offset) {
    el.style.opacity = opacity;
    el.style.transform = `translateY(${offset * -26}px)`;
  }

  // ---------- Scroll loop: eases toward the scroll position, then rests ----------
  let current = -1;
  let frame = 0;

  function tick() {
    frame = 0;
    const target = clamp(-story.getBoundingClientRect().top / distance);
    const next = current < 0 ? target : current + (target - current) * 0.16;
    const settled = Math.abs(target - next) < 0.0002;
    const value = settled ? target : next;
    if (value !== current) {
      current = value;
      draw(current);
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
