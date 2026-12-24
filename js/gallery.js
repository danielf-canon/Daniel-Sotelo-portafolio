import { fetchJson, getBookingUrl, normalizeKey, sanitizeUrl } from "./main.js";

let allItems = [];
let visibleItems = [];
let activeIndex = 0;

const grid = document.querySelector("#gallery-grid");
const dialog = document.querySelector("#lightbox");
const imgEl = document.querySelector("#lightbox-img");
const captionEl = document.querySelector("#lightbox-caption");
const ctaEl = document.querySelector("#lightbox-cta");
const closeBtn = document.querySelector(".lightbox__close");
const prevBtn = document.querySelector("#lightbox-prev");
const nextBtn = document.querySelector("#lightbox-next");
const chips = document.querySelectorAll(".filters .chip");

function updateLightboxNav() {
  const hasMultiple = visibleItems.length > 1;
  if (prevBtn) prevBtn.hidden = !hasMultiple;
  if (nextBtn) nextBtn.hidden = !hasMultiple;
}

function showSlide(index) {
  if (!visibleItems.length || !dialog || !imgEl || !captionEl || !ctaEl) return;

  activeIndex = (index + visibleItems.length) % visibleItems.length;
  const item = visibleItems[activeIndex];
  const fullSrc = item.fullSrc || item.thumbSrc;

  if (fullSrc) {
    imgEl.src = fullSrc;
  } else {
    imgEl.removeAttribute("src");
  }
  imgEl.alt = item.alt || item.caption || "Corte de cabello";

  const captionParts = [item.caption, item.duracion].filter(Boolean);
  captionEl.textContent = captionParts.join(" · ");
  ctaEl.href = sanitizeUrl(item.bookingUrl, false) || getBookingUrl();
  updateLightboxNav();
}

function openLightbox(index) {
  if (!dialog) return;
  showSlide(index);
  dialog.showModal();
}

function renderGallery(filter = "todos") {
  if (!grid) return;

  const targetFilter = normalizeKey(filter);
  visibleItems =
    targetFilter === "todos"
      ? allItems
      : allItems.filter((item) => item.categoryKey === targetFilter);

  if (!visibleItems.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent =
      "Aún no hay fotos en esta categoría. Explora los demás trabajos o revisa Instagram.";
    grid.replaceChildren(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  visibleItems.forEach((item, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "gallery-card";
    card.setAttribute("aria-label", `Ver foto: ${item.caption || item.alt || "Corte"}`);

    const img = document.createElement("img");
    img.src = item.thumbSrc;
    img.alt = item.alt || item.caption || "Corte realizado por Daniel Sotelo";
    img.width = 400;
    img.height = 500;
    img.loading = "lazy";

    card.append(img);
    card.addEventListener("click", () => openLightbox(index));
    fragment.append(card);
  });

  grid.replaceChildren(fragment);
}

function bindEvents() {
  chips.forEach((chip) => {
    chip.addEventListener("click", () => {
      chips.forEach((btn) => {
        btn.classList.remove("is-active");
        btn.setAttribute("aria-pressed", "false");
      });
      chip.classList.add("is-active");
      chip.setAttribute("aria-pressed", "true");
      renderGallery(chip.dataset.filter || "todos");
    });
  });

  closeBtn?.addEventListener("click", () => dialog?.close());
  prevBtn?.addEventListener("click", () => showSlide(activeIndex - 1));
  nextBtn?.addEventListener("click", () => showSlide(activeIndex + 1));

  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  dialog?.addEventListener("close", () => {
    imgEl?.removeAttribute("src");
  });

  window.addEventListener("keydown", (event) => {
    if (!dialog?.open || visibleItems.length <= 1) return;
    if (event.key === "ArrowLeft") showSlide(activeIndex - 1);
    if (event.key === "ArrowRight") showSlide(activeIndex + 1);
  });
}

async function initGallery() {
  bindEvents();
  try {
    const data = await fetchJson("data/portafolio.json");
    allItems = (Array.isArray(data) ? data : [])
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const thumbSrc = sanitizeUrl(item.thumb, true);
        const fullSrc = sanitizeUrl(item.full, true);
        const displaySrc = thumbSrc || fullSrc;
        if (!displaySrc) return null;
        return {
          ...item,
          thumbSrc: displaySrc,
          fullSrc: fullSrc || displaySrc,
          categoryKey: normalizeKey(item.categoria),
        };
      })
      .filter(Boolean);
    renderGallery("todos");
  } catch (error) {
    console.warn("No se pudo cargar data/portafolio.json:", error);
    renderGallery("todos");
  }
}

initGallery();