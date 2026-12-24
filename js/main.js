export const FRESHA_DEFAULT_URL =
  "https://www.fresha.com/es/a/muy-chimbita-sede-norte-170-bogota-cl-166-46-5-calle-166-465-s7dlrsj0/booking?menu=true&pId=2803457&dppub=true&employeeId=5124854";

let activeBookingUrl = FRESHA_DEFAULT_URL;

export function getBookingUrl() {
  return activeBookingUrl;
}

export function normalizeKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function toIdSlug(value) {
  return (
    normalizeKey(value)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "categoria"
  );
}

export function sanitizeUrl(rawUrl, allowRelative = true) {
  if (typeof rawUrl !== "string") return "";
  const value = rawUrl.trim();
  if (!value) return "";

  if (
    allowRelative &&
    !value.startsWith("//") &&
    !value.includes("\\") &&
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)
  ) {
    return value;
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
    return "";
  } catch {
    return "";
  }
}

export async function fetchJson(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} al cargar ${url}`);
    }
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

function syncBookingLinks(url) {
  document.querySelectorAll("[data-booking-cta]").forEach((link) => {
    link.href = url;
  });
}

function initMobileMenu() {
  const navbar = document.querySelector(".navbar");
  const toggle = document.querySelector(".navbar__toggle");
  const nav = document.querySelector("#navbar-nav");
  if (!toggle || !nav) return;

  const setOpen = (isOpen) => {
    nav.classList.toggle("is-open", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
    toggle.setAttribute("aria-label", isOpen ? "Cerrar menú" : "Abrir menú");
  };

  toggle.addEventListener("click", () => {
    setOpen(!nav.classList.contains("is-open"));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      setOpen(false);
      toggle.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (
      nav.classList.contains("is-open") &&
      navbar &&
      event.target instanceof Node &&
      !navbar.contains(event.target)
    ) {
      setOpen(false);
    }
  });

  window.matchMedia("(min-width: 768px)").addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
}

function ensureTabsContainer(list) {
  let tabsEl = document.querySelector("#servicios-tabs");
  if (!tabsEl) {
    tabsEl = document.createElement("div");
    tabsEl.id = "servicios-tabs";
    tabsEl.className = "filters service-tabs";
    tabsEl.setAttribute("role", "tablist");
    tabsEl.setAttribute("aria-label", "Filtrar servicios por categoría");
    list.parentNode?.insertBefore(tabsEl, list);
  }
  return tabsEl;
}

function formatServicePrice(service, currency = "COP") {
  if (typeof service.precioTexto === "string" && service.precioTexto.trim()) {
    return service.precioTexto.trim();
  }
  if (typeof service.precio === "number" && Number.isFinite(service.precio)) {
    const formatted = new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(service.precio);
    return service.precioDesde ? `Desde ${formatted}` : formatted;
  }
  return "";
}

function filterByCategory(services, key) {
  if (key === "destacados") return services.filter((item) => item.destacado === true);
  if (key === "todos") return services;
  return services.filter((item) => normalizeKey(item.categoria) === key);
}

function buildServiceTabs(rawCategories, services) {
  const candidates = [];

  if (Array.isArray(rawCategories) && rawCategories.length) {
    candidates.push(...rawCategories);
  } else {
    if (services.some((item) => item.destacado === true)) {
      candidates.push("Destacados");
    }
    services.forEach((item) => {
      if (item.categoria) candidates.push(item.categoria);
    });
  }

  const seen = new Set();
  const tabs = [];

  candidates.forEach((labelRaw) => {
    const label = String(labelRaw ?? "").trim();
    const key = normalizeKey(label);
    if (!label || !key || seen.has(key)) return;

    const items = filterByCategory(services, key);
    if (!items.length) return;

    seen.add(key);
    tabs.push({
      key,
      id: `service-tab-${toIdSlug(key)}`,
      label,
      items,
    });
  });

  return tabs;
}

function renderServicesFallback(list, tabsEl, baseUrl) {
  if (tabsEl) {
    tabsEl.replaceChildren();
    tabsEl.hidden = true;
  }

  list.removeAttribute("role");
  list.removeAttribute("aria-labelledby");

  const fallback = document.createElement("div");
  fallback.className = "empty-state";

  const text = document.createElement("p");
  text.textContent =
    "Consulta la lista actualizada de servicios, precios y disponibilidad directamente en Fresha.";

  const cta = document.createElement("a");
  cta.className = "btn btn--primary";
  cta.href = baseUrl;
  cta.target = "_blank";
  cta.rel = "noopener noreferrer";
  cta.textContent = "Ver menú en Fresha";

  fallback.append(text, cta);
  list.replaceChildren(fallback);
}

function renderServiceItems(list, tab, currency) {
  list.setAttribute("role", "tabpanel");
  list.setAttribute("aria-labelledby", tab.id);

  const fragment = document.createDocumentFragment();
  const isDestacadosTab = tab.key === "destacados";

  tab.items.forEach((service) => {
    const isStar = service.estrella === true;
    const card = document.createElement("article");
    card.className = isStar ? "service-item is-featured" : "service-item";

    const info = document.createElement("div");
    info.className = "service-item__info";

    const header = document.createElement("div");
    header.className = "service-item__header";

    const title = document.createElement("h3");
    title.className = "service-item__title";
    title.textContent = service.nombre || "Servicio";
    header.append(title);

    const badgeText =
      typeof service.etiqueta === "string" && service.etiqueta.trim()
        ? service.etiqueta.trim()
        : service.destacado === true && !isDestacadosTab
          ? "Destacado"
          : "";

    if (badgeText) {
      const badge = document.createElement("span");
      badge.className = "service-item__badge";
      badge.textContent = badgeText;
      header.append(badge);
    }

    info.append(header);

    const descText =
      typeof service.descripcion === "string" ? service.descripcion.trim() : "";
    if (descText) {
      const desc = document.createElement("p");
      desc.className = "service-item__desc";
      desc.textContent = descText;
      info.append(desc);
    }

    const meta = document.createElement("div");
    meta.className = "service-item__meta";

    const priceWrap = document.createElement("div");
    priceWrap.className = "service-item__pricing";

    const priceText = formatServicePrice(service, currency);
    if (priceText) {
      const price = document.createElement("span");
      price.className = "service-item__price";
      price.textContent = priceText;
      priceWrap.append(price);
    }

    if (service.duracion) {
      const duration = document.createElement("span");
      duration.className = "service-item__duration";
      duration.textContent = service.duracion;
      priceWrap.append(duration);
    }

    const cta = document.createElement("a");
    cta.className = "btn btn--service";
    cta.href = sanitizeUrl(service.bookingUrl, false) || activeBookingUrl;
    cta.target = "_blank";
    cta.rel = "noopener noreferrer";
    cta.textContent = "Agendar";

    meta.append(priceWrap, cta);
    card.append(info, meta);
    fragment.append(card);
  });

  list.replaceChildren(fragment);
}

function renderServices(data) {
  const list = document.querySelector("#servicios-list");
  const note = document.querySelector("#servicios-note");
  const quickZone = document.querySelector("#quick-zone");
  const quickHours = document.querySelector("#quick-hours");
  const locationPlaceRow = document.querySelector("#location-place-row");
  const locationPlace = document.querySelector("#location-place");
  const locationAddress = document.querySelector("#location-address");
  const locationHours = document.querySelector("#location-hours");
  if (!list) return;

  const tabsEl = ensureTabsContainer(list);
  const metaData = data?.meta || {};
  const currency = metaData.moneda || "COP";

  activeBookingUrl =
    sanitizeUrl(metaData.bookingUrl || metaData.freshaBaseUrl, false) ||
    FRESHA_DEFAULT_URL;
  syncBookingLinks(activeBookingUrl);

  if (quickZone && metaData.zona) quickZone.textContent = metaData.zona;

  if (metaData.horario) {
    if (quickHours) quickHours.textContent = metaData.horario;
    if (locationHours) locationHours.textContent = metaData.horario;
  }

  if (locationPlaceRow && locationPlace && "puntoAtencion" in metaData) {
    const placeText = String(metaData.puntoAtencion || "").trim();
    locationPlace.textContent = placeText;
    locationPlaceRow.hidden = !placeText;
  }

  if (locationAddress && metaData.direccion) {
    locationAddress.textContent = metaData.direccion;
  }

  if (note) {
    note.textContent = metaData.notaTarifas || "";
  }

  const services = Array.isArray(data?.servicios) ? data.servicios : [];
  const tabs = buildServiceTabs(data?.categorias, services);

  if (!services.length || !tabs.length) {
    renderServicesFallback(list, tabsEl, activeBookingUrl);
    return;
  }

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tabButtons = [];

  const activateTab = (index, { focus = false, userInitiated = false } = {}) => {
    const safeIndex = (index + tabs.length) % tabs.length;
    const activeTab = tabs[safeIndex];

    tabButtons.forEach((btn, btnIndex) => {
      const isSelected = btnIndex === safeIndex;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-selected", String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
    });

    const activeBtn = tabButtons[safeIndex];
    if (focus) activeBtn.focus();
    if (userInitiated) {
      activeBtn.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        inline: "nearest",
        block: "nearest",
      });
    }

    renderServiceItems(list, activeTab, currency);
  };

  const tabFragment = document.createDocumentFragment();

  tabs.forEach((tab, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = tab.id;
    btn.className = "chip";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-controls", "servicios-list");
    btn.setAttribute("aria-selected", "false");
    btn.tabIndex = -1;

    const labelSpan = document.createElement("span");
    labelSpan.textContent = tab.label;

    const countSpan = document.createElement("span");
    countSpan.className = "chip__count";
    countSpan.textContent = String(tab.items.length);

    btn.append(labelSpan, countSpan);

    btn.addEventListener("click", () => {
      activateTab(index, { userInitiated: true });
    });

    tabButtons.push(btn);
    tabFragment.append(btn);
  });

  tabsEl.replaceChildren(tabFragment);
  tabsEl.hidden = tabs.length <= 1;

  tabsEl.onkeydown = (event) => {
    const currentIndex = tabButtons.indexOf(document.activeElement);
    if (currentIndex === -1) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      activateTab(currentIndex + 1, { focus: true, userInitiated: true });
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      activateTab(currentIndex - 1, { focus: true, userInitiated: true });
    } else if (event.key === "Home") {
      event.preventDefault();
      activateTab(0, { focus: true, userInitiated: true });
    } else if (event.key === "End") {
      event.preventDefault();
      activateTab(tabs.length - 1, { focus: true, userInitiated: true });
    }
  };

  const defaultIndex = tabs.findIndex((tab) => tab.key === "destacados");
  activateTab(defaultIndex >= 0 ? defaultIndex : 0);
}

async function initServices() {
  const list = document.querySelector("#servicios-list");
  const tabsEl = document.querySelector("#servicios-tabs");
  try {
    const data = await fetchJson("data/servicios.json");
    renderServices(data);
  } catch (error) {
    console.warn("No se pudo cargar data/servicios.json:", error);
    if (list) renderServicesFallback(list, tabsEl, activeBookingUrl);
  }
}

initMobileMenu();
initServices();