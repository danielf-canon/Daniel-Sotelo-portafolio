import { fetchJson, getBookingUrl, sanitizeUrl } from "./main.js";

const STAR_PATH =
  "M12 2.4l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.29l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z";

function createStarIcon(isFilled, size = 15) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("review-star", isFilled ? "is-filled" : "is-empty");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", STAR_PATH);
  svg.append(path);

  return svg;
}

function createStarsGroup(rating) {
  const numeric = Math.round(Number(rating));
  const clamped = Number.isFinite(numeric)
    ? Math.min(5, Math.max(1, numeric))
    : 5;

  const wrap = document.createElement("div");
  wrap.className = "review-card__stars";
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", `${clamped} de 5 estrellas`);

  for (let i = 1; i <= 5; i += 1) {
    wrap.append(createStarIcon(i <= clamped));
  }

  return wrap;
}

function getInitials(name) {
  const withoutNotes = String(name || "")
    .replace(/\(.*?\)/g, "")
    .trim();
  const words = withoutNotes
    .split(/\s+/)
    .map((word) => word.replace(/[^a-zA-ZÁÉÍÓÚÜÑáéíóúüñ]/g, ""))
    .filter(Boolean);

  if (!words.length) return "C";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function renderSummary(meta) {
  const summaryEl = document.querySelector("#reviews-summary");
  if (!summaryEl) return;

  const score = Number(meta?.calificacion);
  if (!Number.isFinite(score) || score <= 0) {
    summaryEl.replaceChildren();
    summaryEl.hidden = true;
    return;
  }

  const clampedScore = Math.min(5, score);
  const star = createStarIcon(true, 16);

  const scoreEl = document.createElement("strong");
  scoreEl.className = "reviews-summary__score";
  scoreEl.textContent = `${clampedScore.toFixed(1).replace(".", ",")} / 5`;

  summaryEl.replaceChildren(star, scoreEl);

  const totalText = String(meta?.totalTexto || "").trim();
  if (totalText) {
    const labelEl = document.createElement("span");
    labelEl.className = "reviews-summary__meta";
    labelEl.textContent = totalText;
    summaryEl.append(labelEl);
  }

  summaryEl.hidden = false;
}

function renderFooterLink(meta, fallbackUrl) {
  const footerEl = document.querySelector("#reviews-footer");
  const linkEl = document.querySelector("#reviews-source-link");
  if (!footerEl || !linkEl) return;

  const url = sanitizeUrl(meta?.fuenteUrl, false) || fallbackUrl;
  if (!url) {
    footerEl.hidden = true;
    return;
  }

  linkEl.href = url;
  const label = String(meta?.fuenteTexto || "").trim();
  if (label) linkEl.textContent = label;
  footerEl.hidden = false;
}

function renderFallback(grid, targetUrl) {
  const card = document.createElement("div");
  card.className = "empty-state";

  const text = document.createElement("p");
  text.textContent =
    "Consulta las reseñas más recientes o agenda tu turno directamente en línea.";

  const cta = document.createElement("a");
  cta.className = "btn btn--primary";
  cta.href = targetUrl;
  cta.target = "_blank";
  cta.rel = "noopener noreferrer";
  cta.textContent = "Ver perfil en Fresha";

  card.append(text, cta);
  grid.replaceChildren(card);
}

function renderReviews(grid, reviews) {
  const fragment = document.createDocumentFragment();

  reviews.forEach((item) => {
    const text = String(item?.texto || "").trim();
    if (!text) return;

    const author = String(item?.autor || "Cliente").trim();
    const service = String(item?.servicio || "").trim();
    const source = String(item?.fuente || "").trim();
    const date = String(item?.fecha || "").trim();

    const card = document.createElement("article");
    card.className = "review-card";

    const top = document.createElement("div");
    top.className = "review-card__top";
    top.append(createStarsGroup(item?.calificacion));

    if (source) {
      const sourceEl = document.createElement("span");
      sourceEl.className = "review-card__source";
      sourceEl.textContent = source;
      top.append(sourceEl);
    }

    const quote = document.createElement("blockquote");
    quote.className = "review-card__quote";
    quote.textContent = `«${text}»`;

    const footer = document.createElement("footer");
    footer.className = "review-card__footer";

    const avatar = document.createElement("span");
    avatar.className = "review-card__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = getInitials(author);

    const authorInfo = document.createElement("div");
    authorInfo.className = "review-card__author-info";

    const cite = document.createElement("cite");
    cite.className = "review-card__author";
    cite.textContent = author;
    authorInfo.append(cite);

    const metaParts = [service, date].filter(Boolean);
    if (metaParts.length) {
      const metaEl = document.createElement("span");
      metaEl.className = "review-card__meta";
      metaEl.textContent = metaParts.join(" · ");
      authorInfo.append(metaEl);
    }

    footer.append(avatar, authorInfo);
    card.append(top, quote, footer);
    fragment.append(card);
  });

  if (!fragment.childNodes.length) {
    renderFallback(grid, getBookingUrl());
    return;
  }

  grid.replaceChildren(fragment);
}

async function initReviews() {
  const grid = document.querySelector("#reviews-grid");
  if (!grid) return;

  try {
    const data = await fetchJson("data/resenas.json");
    const meta = data?.meta || {};
    const targetUrl = sanitizeUrl(meta.fuenteUrl, false) || getBookingUrl();
    const items = Array.isArray(data?.resenas)
      ? data.resenas.filter((r) => r && typeof r === "object" && String(r.texto || "").trim())
      : [];

    renderSummary(meta);

    if (!items.length) {
      renderFallback(grid, targetUrl);
      renderFooterLink({ fuenteUrl: "" }, "");
      return;
    }

    renderReviews(grid, items);
    renderFooterLink(meta, targetUrl);
  } catch (error) {
    console.warn("No se pudo cargar data/resenas.json:", error);
    renderFallback(grid, getBookingUrl());
  }
}

initReviews();