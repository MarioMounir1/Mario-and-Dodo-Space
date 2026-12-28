/**
 * OUR WRAPPED — full-screen year recap.
 * Slides are rebuilt from getData() on every step, so anything that syncs
 * in while the story is open shows up on the slides that follow.
 */
window.initWrapped = function initWrapped({ cfg, getData, hasArabic, sanitizeHttpUrl, onAddSong }) {
  const wrapCfg = cfg.wrapped;
  const dialog = document.getElementById("wrapped");
  const openBtn = document.getElementById("open-wrapped-btn");
  if (!wrapCfg || !dialog || !openBtn) return;

  const YEAR = wrapCfg.year;
  const DAY_MS = 86400000;
  const MAX_MOMENTS = 5;
  const MAX_PICTURES = 9;
  const MAX_SONGS = 5;
  const MOMENT_TONES = ["blush", "lantern", "cream", "orange", "rose"];

  const bars = dialog.querySelector(".wr-bars");
  const slideEl = dialog.querySelector(".wr-slide");
  const pauseBtn = dialog.querySelector(".wr-pause");
  const prevBtn = dialog.querySelector(".wr-prev");
  const nextBtn = dialog.querySelector(".wr-next");
  let currentId = "cover";
  let paused = false;

  function h(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) {
      el.textContent = text;
      el.dir = hasArabic(text) ? "rtl" : "ltr";
    }
    return el;
  }

  function picture(photo, className) {
    const img = h("img", className);
    img.src = photo.src;
    img.alt = photo.caption || "Us";
    img.addEventListener("error", () => img.remove());
    return img;
  }

  // ---------- Choosing what goes in ----------
  const inYear = (item) => !item.createdAt || new Date(item.createdAt).getFullYear() === YEAR;

  function collect() {
    const data = getData();
    const photos = data.photos.filter(inYear);
    return {
      photos,
      favIds: data.favIds,
      videos: data.videos.filter(inYear),
      songs: data.songs.filter(inYear),
      notes: data.notes.filter((n) => n.text && inYear(n)),
    };
  }

  // Hearted photos first, then our picks from config.js, then added memories with the fullest story
  function bestMoments({ photos, favIds }) {
    const picks = wrapCfg.moments;
    const score = (p) => {
      if (favIds.has(p.id)) return 2000;
      if (picks.includes(p.id)) return 1000 - picks.indexOf(p.id);
      return Math.min((p.story || "").length, 500);
    };
    return photos
      .filter((p) => p.fit !== "contain" && (p.isUserAdded || favIds.has(p.id) || picks.includes(p.id)))
      .sort((a, b) => score(b) - score(a))
      .slice(0, MAX_MOMENTS);
  }

  function bestPictures({ photos, favIds }) {
    const rank = (p) => (favIds.has(p.id) ? 2 : p.isUserAdded ? 1 : 0);
    return [cfg.coverPhoto, ...photos.filter((p) => p.fit !== "contain").sort((a, b) => rank(b) - rank(a))].slice(
      0,
      MAX_PICTURES
    );
  }

  const STOP_WORDS = new Set(
    (
      "the and you your for that this with are was but not have has had from they she him her his our all just can will when what who how its it's i'm im " +
      "out get got one too very been were them then than there here about would could should into " +
      "في من على عن الى إلى انا أنا انت إنت انتي إنتي احنا إحنا هو هي ده دي دا اللي الي ما مش لا يا و او أو ان أن إن كل كان كانت مع بس لو لما ليا ليكي ليك " +
      "بعد قبل عشان علشان حاجة حاجه اي أي كده كدا هنا فيه فيها بيكي بيك منك اوي أوي"
    ).split(" ")
  );

  // The word used most across notes and saved lines. Stretched letters count as one: "بحبككك" = "بحبك"
  function topWord({ notes }) {
    const counts = new Map();
    [...notes.map((n) => n.text), ...wrapCfg.words].forEach((text) => {
      const words = text
        .toLowerCase()
        .replace(/[\u064B-\u0652\u0640]/g, "")
        .replace(/(\p{L})\1{2,}/gu, "$1")
        .match(/[\p{L}']+/gu);
      (words || []).forEach((w) => {
        if (w.length > 2 && !STOP_WORDS.has(w)) counts.set(w, (counts.get(w) || 0) + 1);
      });
    });
    const [best] = [...counts].sort((a, b) => b[1] - a[1]);
    return best && best[1] > 1 ? { word: best[0], count: best[1] } : null;
  }

  // Saved lines, plus the longest note each of us wrote that still fits the slide
  function bestLines({ notes }) {
    const lines = wrapCfg.words.map((text) => ({ text }));
    [cfg.yourName, cfg.herName].forEach((author) => {
      const [note] = notes
        .filter((n) => n.author === author && n.text.length <= 140)
        .sort((a, b) => b.text.length - a.text.length);
      if (note) lines.push({ text: note.text, author });
    });
    return lines;
  }

  const start = new Date(cfg.startDateISO);
  const yearEnd = new Date(YEAR + 1, 0, 1);
  const daysTogether = () => Math.floor((Math.min(Date.now(), yearEnd) - start) / DAY_MS);

  // ---------- Slides ----------
  function coverSlide(el) {
    const year = h("p", "wr-year");
    year.setAttribute("aria-label", String(YEAR));
    year.style.backgroundImage = `url("${wrapCfg.coverSrc}")`;
    const digits = String(YEAR);
    year.append(h("span", "", digits.slice(0, 2)), h("span", "", digits.slice(2)));
    el.append(year, h("h2", "wr-title", "Our year, wrapped"), h("p", "wr-ar", wrapCfg.introAr));
  }

  function daysSlide(el, data) {
    const dayIndex = (ts) => {
      const d = new Date(ts);
      return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / DAY_MS);
    };
    const saved = new Set(
      [...data.photos, ...data.videos, ...data.songs, ...data.notes]
        .filter((item) => item.createdAt)
        .map((item) => dayIndex(item.createdAt))
    );
    const passed = daysTogether();
    const grid = h("div", "wr-days");
    grid.setAttribute("aria-hidden", "true");
    for (let i = 0; i < dayIndex(yearEnd); i++) {
      const state = saved.has(i) ? " is-saved" : i < passed ? " is-past" : "";
      grid.append(h("span", `wr-day${state}`, "♥"));
    }
    el.append(h("h2", "wr-title", `${passed} days of us`), grid);
    el.append(
      h(
        "p",
        "wr-body",
        saved.size
          ? "One heart for each day since 17 August. The gold ones are days we saved something here."
          : "One heart for each day since 17 August."
      )
    );
  }

  function momentSlide(photo) {
    return (el) => {
      el.append(picture(photo, "wr-print"), h("h2", "wr-title wr-title-sm wr-clamp", photo.caption || "Us"));
      if (photo.captionAr) el.append(h("p", "wr-ar wr-clamp", photo.captionAr));
      if (photo.story) el.append(h("p", "wr-body wr-clamp", photo.story));
    };
  }

  function picturesSlide(el, data) {
    const pics = bestPictures(data);
    const grid = h("div", `wr-collage${pics.length > 6 ? " is-dense" : ""}`);
    pics.forEach((p) => grid.append(picture(p)));
    el.append(h("h2", "wr-title wr-title-sm", "The pictures we kept"), grid);
  }

  function topWordSlide({ word, count }) {
    return (el) => {
      const big = h("p", "wr-word", word);
      big.style.setProperty("--len", Math.max(4, word.length));
      el.append(h("h2", "wr-title wr-title-sm", "The word we wrote most"), big, h("p", "wr-body", `${count} times on this site`));
    };
  }

  function linesSlide(el, data) {
    const lines = bestLines(data);
    const list = h("div", `wr-lines${lines.length <= 3 ? " is-few" : ""}`);
    lines.forEach(({ text, author }) => {
      const quote = h("blockquote", "wr-line");
      quote.append(h("p", "", text));
      if (author) {
        const cite = h("cite", "", author);
        cite.dir = hasArabic(text) ? "rtl" : "ltr";
        quote.append(cite);
      }
      list.append(quote);
    });
    el.append(h("h2", "wr-title wr-title-sm", "Words worth keeping"), list);
  }

  function songsSlide(el, data) {
    el.append(h("h2", "wr-title", "Our soundtrack"));
    if (!data.songs.length) {
      const add = h("button", "wr-btn", "Add our first song");
      add.type = "button";
      add.addEventListener("click", () => {
        dialog.addEventListener("close", onAddSong, { once: true });
        dialog.close();
      });
      el.append(h("p", "wr-body", "No songs saved yet. Add one and it shows up here."), add);
      return;
    }
    const list = h("ul", "wr-songs");
    data.songs.slice(0, MAX_SONGS).forEach((song) => {
      const row = h("li", "wr-song");
      const cover = h("span", "wr-song-cover", "♪");
      if (song.src) cover.append(picture({ src: song.src, caption: "" }));
      const info = h("div", "wr-song-info");
      info.append(h("strong", "", song.name || "Untitled song"));
      if (song.artist) info.append(h("span", "", song.artist));
      row.append(cover, info);
      const link = sanitizeHttpUrl(song.link);
      if (link) {
        const a = h("a", "wr-btn", "Listen");
        a.href = link;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.setAttribute("aria-label", `Listen to ${song.name || "this song"}`);
        a.addEventListener("click", () => setPaused(true));
        row.append(a);
      }
      list.append(row);
    });
    el.append(list);
  }

  function finaleSlide(el, data) {
    const word = topWord(data);
    const rows = [
      [daysTogether(), "days together"],
      [data.photos.length, "pictures"],
      [data.videos.length, "videos"],
      [data.songs.length, "songs"],
      [data.notes.length, "notes"],
    ].filter(([n]) => n > 0);

    const list = h("ul", "wr-recap");
    rows.forEach(([n, label]) => {
      const li = h("li");
      li.append(h("strong", "", String(n)), h("span", "", n === 1 ? label.replace(/s$/, "") : label));
      list.append(li);
    });
    if (word) {
      const li = h("li");
      li.append(h("strong", "", word.word), h("span", "", "our word"));
      list.append(li);
    }
    const again = h("button", "wr-btn", "Watch again");
    again.type = "button";
    again.addEventListener("click", () => show("cover"));
    el.append(
      picture(bestMoments(data)[1] || cfg.coverPhoto, "wr-print wr-print-sm"),
      h("h2", "wr-title wr-title-sm", `That was our ${YEAR}`),
      list,
      h("p", "wr-ar", cfg.letter.closingAr),
      again
    );
  }

  function buildDeck(data) {
    const word = topWord(data);
    return [
      { id: "cover", tone: "orange", render: coverSlide },
      { id: "days", tone: "navy", render: daysSlide },
      ...bestMoments(data).map((p, i) => ({
        id: `moment:${p.id}`,
        tone: MOMENT_TONES[i],
        render: momentSlide(p),
      })),
      { id: "pictures", tone: "navy", render: picturesSlide },
      ...(word ? [{ id: "word", tone: "lantern", render: topWordSlide(word) }] : []),
      { id: "lines", tone: "rose", render: linesSlide },
      { id: "songs", tone: "blush", render: songsSlide },
      { id: "finale", tone: "cream", render: finaleSlide },
    ];
  }

  // ---------- Playback ----------
  function show(id, delta = 0) {
    const data = collect();
    const deck = buildDeck(data);
    const from = Math.max(0, deck.findIndex((s) => s.id === id));
    const index = Math.min(deck.length - 1, Math.max(0, from + delta));
    const slide = deck[index];
    currentId = slide.id;

    dialog.dataset.tone = slide.tone;
    bars.replaceChildren(
      ...deck.map((_, i) => h("span", i < index ? "is-done" : i === index ? "is-current" : ""))
    );
    slideEl.className = `wr-slide wr-slide-${slide.id.split(":")[0]}`;
    slideEl.replaceChildren();
    slide.render(slideEl, data);
    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === deck.length - 1;
  }

  function setPaused(value) {
    paused = value;
    dialog.classList.toggle("is-paused", paused);
    pauseBtn.textContent = paused ? "Play" : "Pause";
  }

  // The current progress bar is the timer: its animation ending moves the story on
  bars.addEventListener("animationend", () => show(currentId, 1));
  prevBtn.addEventListener("click", () => show(currentId, -1));
  nextBtn.addEventListener("click", () => show(currentId, 1));
  pauseBtn.addEventListener("click", () => setPaused(!paused));
  dialog.querySelector(".wr-close").addEventListener("click", () => dialog.close());

  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(currentId, -1);
    if (e.key === "ArrowRight") show(currentId, 1);
  });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    slideEl.replaceChildren();
    bars.replaceChildren();
  });

  openBtn.textContent = wrapCfg.buttonText;
  openBtn.addEventListener("click", () => {
    setPaused(false);
    show("cover");
    dialog.showModal();
    document.body.style.overflow = "hidden";
  });
};
