/**
 * Card Deal — vanilla port of the scroll-driven dealing grid.
 * Cards rise from the lower corners, curl like paper, then flatten into place.
 */

let SEG = 24;
let HALF = SEG / 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const imageState = new Map();
const imageWait = new Map();

function cssUrl(src) {
  return String(src).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function applyFaceState(src) {
  const state = imageState.get(src);
  document.querySelectorAll(`.cd-face[data-src="${CSS.escape(src)}"]`).forEach((face) => {
    face.classList.toggle("is-ready", state === "ready");
    face.classList.toggle("is-failed", state === "failed");
  });
}

function preloadImage(src, priority = "low") {
  if (!src) return Promise.resolve(false);
  if (imageWait.has(src)) return imageWait.get(src);

  imageState.set(src, "loading");
  const task = new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.fetchPriority = priority;
    const finish = (ok) => {
      imageState.set(src, ok ? "ready" : "failed");
      applyFaceState(src);
      resolve(ok);
    };
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => finish(true)).catch(() => finish(img.naturalWidth > 0));
      } else finish(img.naturalWidth > 0);
    };
    img.onerror = () => finish(false);
    img.src = src;
  });
  imageWait.set(src, task);
  return task;
}

function faceClass(src, painted) {
  const state = imageState.get(src);
  return [
    "cd-face",
    painted ? "cd-face--paint" : "",
    state === "ready" ? "is-ready" : "",
    state === "failed" ? "is-failed" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function faceMarkup(card, withImage) {
  const image = withImage
    ? `<img class="cd-face__img" src="${card.src}" alt="${card.title}" decoding="async" draggable="false">`
    : "";
  return `
    ${image}
    <span class="cd-face__veil"></span>
    <span class="cd-face__meta">
      <span class="cd-face__copy">
        <span class="cd-face__kicker">${card.kicker}</span>
        <span class="cd-face__title">${card.title}</span>
      </span>
      ${card.storeView || card.stores || ""}
    </span>
  `;
}

function buildFace(card, withImage = true) {
  const stack = document.createElement("div");
  stack.className = "cd-face-stack";
  stack.innerHTML = `
    <div class="${faceClass(card.src, !withImage)}" data-src="${card.src}">${faceMarkup(card, withImage)}</div>
    <span class="cd-shade cd-shade--all"></span>
    <span class="cd-shade cd-shade--right"></span>
    <span class="cd-shade cd-shade--left"></span>
  `;
  const face = stack.querySelector(".cd-face");
  if (!withImage) face.style.backgroundImage = `url("${cssUrl(card.src)}")`;

  const img = face.querySelector(".cd-face__img");
  if (img) {
    const markReady = () => {
      if (!img.naturalWidth) return;
      imageState.set(card.src, "ready");
      applyFaceState(card.src);
    };
    img.addEventListener("load", () => {
      if (typeof img.decode === "function") img.decode().then(markReady).catch(markReady);
      else markReady();
    });
    img.addEventListener("error", () => {
      imageState.set(card.src, "failed");
      applyFaceState(card.src);
    });
    if (img.complete) {
      if (img.naturalWidth) markReady();
      else {
        imageState.set(card.src, "failed");
        applyFaceState(card.src);
      }
    }
  }
  return stack;
}

function createStrip(card, side, k) {
  const a = side > 0 ? 0.5 + k / SEG : 0.5 - (k + 1) / SEG;
  const b = 1 - a - 1 / SEG;
  const pct = (v) => `calc(${(v * 100).toFixed(3)}% - 1px)`;
  const turn =
    side > 0
      ? `rotateY(calc(var(--r) * ${k === 0 ? 0.5 : 1}deg))`
      : `rotateY(calc(var(--l) * ${k === 0 ? -0.5 : -1}deg))`;

  const strip = document.createElement("div");
  strip.className = "cd-strip";
  strip.style.width = k === 0 ? `${100 / SEG}%` : "100%";
  if (side > 0) {
    strip.style.left = k === 0 ? "50%" : "100%";
    strip.style.transformOrigin = "0 50%";
  } else {
    strip.style.right = k === 0 ? "50%" : "100%";
    strip.style.transformOrigin = "100% 50%";
  }
  strip.style.transform = turn;

  const slice = document.createElement("div");
  slice.className = "cd-slice";
  slice.style.left = `${(-a * SEG * 100).toFixed(3)}%`;
  slice.style.width = `${SEG * 100}%`;
  slice.style.borderRadius = "var(--radius)";
  slice.style.clipPath = `inset(0 ${pct(b)} 0 ${pct(a)})`;
  slice.appendChild(buildFace(card, false));
  strip.appendChild(slice);

  if (k + 1 < HALF) {
    const hinge = document.createElement("div");
    hinge.className = "cd-hinge";
    hinge.appendChild(createStrip(card, side, k + 1));
    strip.appendChild(hinge);
  }

  return strip;
}

function mountCards(origin, cards, onSelect) {
  origin.replaceChildren();
  cards.forEach((card, index) => {
    const el = document.createElement("div");
    el.className = "cd-card";
    el.dataset.card = "";
    el.style.visibility = "hidden";

    const strips = document.createElement("div");
    strips.className = "cd-strips";
    strips.dataset.strips = "";
    strips.style.visibility = "hidden";

    const flat = document.createElement("div");
    flat.className = "cd-flat";
    flat.dataset.flat = "";
    flat.style.visibility = "hidden";
    flat.appendChild(buildFace(card));

    const hit = document.createElement("button");
    hit.type = "button";
    hit.className = "cd-card__hit";
    hit.setAttribute("aria-label", card.label);
    hit.addEventListener("click", (event) => {
      if (event.target.closest("[data-store-btn]")) return;
      if (el.dataset.settled !== "1") return;
      if (onSelect) onSelect(index, card);
      else if (card.href && card.href.startsWith("http")) window.open(card.href, "_blank", "noopener");
    });

    el.append(strips, flat, hit);
    if (card.stores) {
      const stores = document.createElement("div");
      stores.className = "cd-card__stores";
      stores.innerHTML = card.stores;
      stores.addEventListener("click", (event) => event.stopPropagation());
      el.appendChild(stores);
    }
    origin.appendChild(el);
  });
}

export function initCardDeal(section, options = {}) {
  const {
    cards = [],
    columns = 2,
    aspect = 0.74,
    radius = 24,
    length = 3.8,
    curl = 100,
    headroom = 0.16,
    footroom = 0.12,
    measure = null,
    segments = 24,
    onSelect = null,
  } = options;

  SEG = segments;
  HALF = SEG / 2;

  const pane = section.querySelector("[data-panel]");
  const origin = section.querySelector("[data-origin]");
  const sr = section.querySelector("[data-sr]");
  const measureEl =
    typeof measure === "string" ? document.querySelector(measure) : measure;
  if (!pane || !origin) return null;

  mountCards(origin, cards, onSelect);
  cards.forEach((card) => preloadImage(card.src, "low"));
  if (sr) {
    sr.replaceChildren(
      ...cards.map((card) => {
        const li = document.createElement("li");
        li.textContent = card.label;
        return li;
      }),
    );
  }

  const settings = { columns, aspect, length, curl, headroom, footroom };
  pane.style.setProperty("--shade", "#0d0d0d");
  pane.style.setProperty("--radius", `${radius}px`);
  pane.style.setProperty("--p", "0");
  pane.style.setProperty("--form", "0");
  pane.style.setProperty("--pan", "0");
  section.style.height = `calc(${length} * 100svh)`;

  const els = [...pane.querySelectorAll("[data-card]")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const n = els.length;
  let raf = 0;
  let then = performance.now();
  let P = -1;
  let W = 0;
  let H = 0;
  let sizes = [];
  let grid = [];
  let overflow = 0;
  let side = [];
  let pan = 0;

  const ensureStrips = (el, card) => {
    if (el.dataset.stripsReady === "1") return;
    const strips = el.children[0];
    strips.replaceChildren(createStrip(card, 1, 0), createStrip(card, -1, 0));
    el.dataset.stripsReady = "1";
  };

  const releaseStrips = (el) => {
    if (el.dataset.stripsReady !== "1") return;
    el.children[0].replaceChildren();
    el.dataset.stripsReady = "0";
  };

  const works = pane.querySelector(".cd-works");
  let lastPan = -1;
  const warmAround = (index) => {
    for (let i = index; i < Math.min(n, index + 2); i++) {
      if (els[i]) ensureStrips(els[i], cards[i]);
    }
  };

  const layout = () => {
    W = pane.clientWidth;
    H = pane.clientHeight;
    const { columns, aspect, length, headroom, footroom } = settings;

    if (measureEl) {
      const prevWorks = works ? works.style.transform : "";
      if (works) works.style.transform = "none";
      const tiles = [...measureEl.querySelectorAll(".projects-bento-tile")];
      const paneBox = pane.getBoundingClientRect();
      const cx = paneBox.left + paneBox.width / 2;
      const cy = paneBox.top + paneBox.height / 2;
      sizes = tiles.map((tile) => {
        const r = tile.getBoundingClientRect();
        return { w: r.width, h: r.height };
      });
      grid = tiles.map((tile) => {
        const r = tile.getBoundingClientRect();
        return {
          x: r.left + r.width / 2 - cx,
          y: r.top + r.height / 2 - cy,
        };
      });
      const last = tiles[tiles.length - 1];
      const lastBox = last ? last.getBoundingClientRect() : paneBox;
      overflow = Math.max(0, lastBox.bottom - paneBox.bottom + 24);
      side = grid.map((g) => (g.x < 0 ? -1 : 1));
      els.forEach((el, i) => {
        const box = sizes[i] || { w: 0, h: 0 };
        el.style.width = `${box.w}px`;
        el.style.height = `${box.h}px`;
        el.style.margin = `${-box.h / 2}px 0 0 ${-box.w / 2}px`;
      });
      if (works) works.style.transform = prevWorks;
    } else {
      const phone = W < 640;
      const cols = phone ? 1 : Math.min(columns, n);
      const rows = Math.ceil(n / cols);
      const gap = phone ? 14 : Math.min(22, Math.max(12, W * 0.014));
      const availW = Math.min(W * 0.9, 1100);
      const availH = H * (1 - headroom - footroom);
      const w = phone
        ? Math.min(availW, 520)
        : Math.min(
            (availW - gap * (cols - 1)) / cols,
            (availH - gap * (rows - 1)) / rows / aspect,
          );
      const h = w * aspect;
      sizes = els.map(() => ({ w, h }));
      const totalW = cols * w + (cols - 1) * gap;
      const totalH = rows * h + (rows - 1) * gap;
      overflow = Math.max(0, totalH - availH);
      const top = H * headroom + Math.max(0, (availH - totalH) / 2) - H / 2;
      side = els.map((_, i) =>
        cols === 1 ? (i % 2 ? 1 : -1) : i % cols < cols / 2 ? -1 : 1,
      );
      grid = els.map((_, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        return {
          x: -totalW / 2 + c * (w + gap) + w / 2,
          y: top + r * (h + gap) + h / 2,
        };
      });
      els.forEach((el, i) => {
        el.style.width = `${sizes[i].w}px`;
        el.style.height = `${sizes[i].h}px`;
        el.style.margin = `${-sizes[i].h / 2}px 0 0 ${-sizes[i].w / 2}px`;
      });
    }

    pane.style.perspective = `${Math.max(900, W * 1.1)}px`;
    const extra = measureEl ? overflow * 0.35 : overflow * 1.6;
    section.style.height = `calc(${length} * 100svh + ${Math.round(extra)}px)`;
  };

  let running = false;
  let visible = true;

  const frame = (now) => {
    const dt = Math.min(0.05, (now - then) / 1000);
    then = now;
    const { curl } = settings;

    const rect = section.getBoundingClientRect();
    const target = reduced ? 1 : clamp(-rect.top / Math.max(1, rect.height - H));
    P = P < 0 ? target : P + (target - P) * (1 - Math.exp(-dt * 7));
    pane.style.setProperty("--p", P.toFixed(4));

    const START = 0.03;
    const END = 0.9;
    const FLIGHT = n > 1 ? Math.min(0.16, (END - START) * 0.42) : 0.76;
    const STEP = n > 1 ? (END - START - FLIGHT) / (n - 1) : 0;

    let panTarget = 0;
    if (measureEl) {
      let lastFit = 0;
      grid.forEach((g, i) => {
        if (!sizes[i]) return;
        if (g.y + sizes[i].h / 2 <= H / 2 - 20) lastFit = i;
      });
      const fitRun = reduced ? 9 : (P - START - lastFit * STEP) / FLIGHT;
      if (fitRun >= 1) {
        els.forEach((_, i) => {
          const run = reduced ? 9 : (P - START - i * STEP) / FLIGHT;
          if (run <= 0 || !grid[i] || !sizes[i]) return;
          const bottom = grid[i].y + sizes[i].h / 2;
          panTarget = Math.max(panTarget, bottom - (H / 2 - 28));
        });
      }
      panTarget = clamp(panTarget, 0, overflow);
    } else {
      const pt = clamp((P - (START + FLIGHT * 0.8)) / (0.95 - (START + FLIGHT * 0.8)));
      panTarget = overflow * smooth(pt);
    }
    pan += (panTarget - pan) * (1 - Math.exp(-dt * 8));
    pane.style.setProperty("--pan", pan.toFixed(1));
    if (works) works.style.transform = `translate3d(0, ${(-pan).toFixed(1)}px, 0)`;
    const panMoved = Math.abs(pan - lastPan) > 0.15;
    lastPan = pan;

    let landed = 0;
    els.forEach((el, i) => {
      if (!grid[i] || !sizes[i]) return;
      const box = sizes[i];
      const s = side[i];
      const run = reduced ? 9 : (P - START - i * STEP) / FLIGHT;
      const t = clamp(run);
      const settled = t >= 0.999 && el.dataset.settled === "1";
      if (settled && !panMoved) {
        landed += 1;
        return;
      }

      const gY = grid[i].y - pan;
      if (t <= 0) {
        if (el.dataset.shown !== "0") {
          el.style.visibility = "hidden";
          el.dataset.shown = "0";
        }
        el.dataset.settled = "0";
        return;
      }

      if (t >= 0.999) {
        el.style.transform = `translate3d(${grid[i].x.toFixed(1)}px, ${gY.toFixed(1)}px, 0)`;
        if (el.dataset.settled !== "1") {
          el.style.visibility = "visible";
          el.children[0].style.visibility = "hidden";
          el.children[1].style.visibility = "visible";
          el.style.pointerEvents = "auto";
          el.style.willChange = "auto";
          el.style.setProperty("--sh", "0");
          el.style.setProperty("--edge-r", "0");
          el.style.setProperty("--edge-l", "0");
          releaseStrips(el);
          el.dataset.shown = "1";
          el.dataset.settled = "1";
        }
        landed += 1;
        return;
      }

      el.dataset.settled = "0";
      const e = 1 - (1 - t) ** 1.45;
      const u = 1 - e;
      const fromX = grid[i].x + s * W * 0.2;
      const fromY = H / 2 + box.h * 0.75 + H * 0.08;
      const viaX = grid[i].x + s * W * 0.03;
      const viaY = gY + H * 0.3;
      const x = u * u * fromX + 2 * u * e * viaX + e * e * grid[i].x;
      const y = u * u * fromY + 2 * u * e * viaY + e * e * gY;
      const z = Math.sin(Math.PI * t) * 140;
      const v = (1 - t) ** 1.5;
      const rx = 28 * v;
      const ry = -s * 62 * v ** 1.3;
      const rz = -s * 58 * v ** 1.2;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
      if (el.dataset.shown !== "1") {
        el.style.visibility = "visible";
        el.dataset.shown = "1";
      }
      el.style.willChange = "transform";

      const bend = reduced ? 0 : curl * (1 - t) ** 1.2;
      const inner = bend / HALF;
      const outer = (bend * 0.08) / HALF;
      const flat = bend < 0.25;
      if (!flat) {
        ensureStrips(el, cards[i]);
        warmAround(i + 1);
      } else releaseStrips(el);
      el.children[0].style.visibility = flat ? "hidden" : "visible";
      el.children[1].style.visibility = flat ? "visible" : "hidden";
      el.style.pointerEvents = t > 0.92 ? "auto" : "none";
      el.style.setProperty("--r", (s < 0 ? inner : outer).toFixed(3));
      el.style.setProperty("--l", (s < 0 ? outer : inner).toFixed(3));
      const face = Math.cos((ry * Math.PI) / 180) * Math.cos((rx * Math.PI) / 180);
      el.style.setProperty("--sh", (0.35 * (1 - face * face)).toFixed(3));
      const edge = Math.min(0.32, bend / 320).toFixed(3);
      el.style.setProperty("--edge-r", s < 0 ? edge : "0");
      el.style.setProperty("--edge-l", s < 0 ? "0" : edge);
      landed += smooth(clamp((t - 0.6) / 0.4));
    });
    pane.style.setProperty("--form", (landed / n).toFixed(3));

    const moving = Math.abs(target - P) > 1e-4;
    if (visible && moving) raf = requestAnimationFrame(frame);
    else running = false;
  };

  const wake = () => {
    if (running || !visible) return;
    running = true;
    then = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const io = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      wake();
    },
    { rootMargin: "100px" },
  );
  io.observe(section);
  addEventListener("scroll", wake, { passive: true });

  layout();
  const ro = new ResizeObserver(() => {
    layout();
    wake();
  });
  ro.observe(pane);
  if (measureEl) ro.observe(measureEl);
  if ("requestIdleCallback" in window) requestIdleCallback(() => warmAround(0), { timeout: 600 });
  else setTimeout(() => warmAround(0), 80);
  wake();

  return {
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener("scroll", wake);
      ro.disconnect();
    },
  };
}
