import { fetchJson, sanitizeUrl } from "./main.js";

const DEFAULT_PROFILE_URL = "https://www.instagram.com/daniel_sotelo_barber/";
const DEFAULT_HANDLE = "@daniel_sotelo_barber";

function extractArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.posts)) return payload.posts;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function isVideoUrl(url) {
  if (!url) return false;
  try {
    const pathname = new URL(url, window.location.href).pathname.toLowerCase();
    return /\.(mp4|mov|webm|m4v)$/.test(pathname);
  } catch {
    return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(url);
  }
}

function pickImageUrl(candidates) {
  for (const candidate of candidates) {
    const clean = sanitizeUrl(candidate, true);
    if (clean && !isVideoUrl(clean)) return clean;
  }
  return "";
}

function normalizePost(raw, profileUrl) {
  if (!raw || typeof raw !== "object") return null;

  const mediaType = String(raw.mediaType || raw.media_type || "IMAGE").toUpperCase();
  const isVideo = mediaType.includes("VIDEO") || mediaType.includes("REEL");

  const candidates = isVideo
    ? [
        raw.thumbnailUrl,
        raw.thumbnail_url,
        raw.sizes?.medium?.mediaUrl,
        raw.sizes?.large?.mediaUrl,
        raw.sizes?.small?.mediaUrl,
        raw.mediaUrl,
        raw.media_url,
        raw.image,
      ]
    : [
        raw.sizes?.medium?.mediaUrl,
        raw.sizes?.large?.mediaUrl,
        raw.mediaUrl,
        raw.media_url,
        raw.thumbnailUrl,
        raw.thumbnail_url,
        raw.image,
      ];

  const image = pickImageUrl(candidates);
  if (!image) return null;

  const permalink =
    sanitizeUrl(raw.permalink || raw.url || raw.link, false) || profileUrl;

  const captionRaw =
    typeof raw.caption === "string"
      ? raw.caption
      : typeof raw.prunedCaption === "string"
        ? raw.prunedCaption
        : "";

  return {
    image,
    permalink,
    mediaType,
    isVideo,
    caption: captionRaw.trim(),
  };
}

function renderFallbackCard(container, handle, profileUrl) {
  const card = document.createElement("div");
  card.className = "ig-fallback";

  const title = document.createElement("h3");
  title.textContent = `Sigue el trabajo diario en ${handle}`;

  const desc = document.createElement("p");
  desc.textContent =
    "Mira los cortes, Reels y transformaciones más recientes directamente en el perfil de Instagram.";

  const cta = document.createElement("a");
  cta.className = "btn btn--primary";
  cta.href = profileUrl;
  cta.target = "_blank";
  cta.rel = "noopener noreferrer";
  cta.textContent = "Abrir Instagram";

  card.append(title, desc, cta);
  container.replaceChildren(card);
}

function renderPosts(container, posts, handle, profileUrl) {
  if (!posts.length) {
    renderFallbackCard(container, handle, profileUrl);
    return;
  }

  const fragment = document.createDocumentFragment();

  posts.forEach((post) => {
    const link = document.createElement("a");
    link.className = "ig-card";
    link.href = post.permalink;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", post.caption || `Ver publicación de ${handle} en Instagram`);

    const img = document.createElement("img");
    img.src = post.image;
    img.alt = post.caption || `Trabajo reciente de ${handle}`;
    img.width = 400;
    img.height = 500;
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => {
      link.remove();
      if (!container.querySelector(".ig-card")) {
        renderFallbackCard(container, handle, profileUrl);
      }
    });
    link.append(img);

    if (post.isVideo || post.mediaType.includes("CAROUSEL")) {
      const badge = document.createElement("span");
      badge.className = "ig-card__badge";
      badge.textContent = post.isVideo ? "Reel" : "Galería";
      link.append(badge);
    }

    if (post.caption) {
      const caption = document.createElement("span");
      caption.className = "ig-card__caption";
      caption.textContent = post.caption;
      link.append(caption);
    }

    fragment.append(link);
  });

  container.replaceChildren(fragment);
}

async function initInstagramFeed() {
  const container = document.querySelector("#instagram-grid");
  if (!container) return;

  let config = {
    handle: DEFAULT_HANDLE,
    profileUrl: DEFAULT_PROFILE_URL,
    feedUrl: "",
    maxPosts: 6,
    timeoutMs: 5000,
    fallbackPosts: [],
  };

  try {
    const loaded = await fetchJson("data/instagram.json");
    if (loaded && typeof loaded === "object") {
      config = { ...config, ...loaded };
    }
  } catch (error) {
    console.warn("No se pudo cargar data/instagram.json:", error);
  }

  const profileUrl = sanitizeUrl(config.profileUrl, false) || DEFAULT_PROFILE_URL;
  const maxRaw = Number(config.maxPosts);
  const maxPosts = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.floor(maxRaw) : 6;
  const timeoutRaw = Number(config.timeoutMs);
  const timeoutMs = Number.isFinite(timeoutRaw) && timeoutRaw > 0 ? Math.floor(timeoutRaw) : 5000;
  const feedUrl = sanitizeUrl(config.feedUrl, false);

  let posts = [];

  if (feedUrl) {
    try {
      const payload = await fetchJson(feedUrl, timeoutMs);
      posts = extractArray(payload)
        .map((item) => normalizePost(item, profileUrl))
        .filter(Boolean)
        .slice(0, maxPosts);
    } catch (error) {
      console.warn("Feed externo de Instagram no disponible, usando respaldo:", error);
    }
  }

  if (!posts.length && Array.isArray(config.fallbackPosts)) {
    posts = config.fallbackPosts
      .map((item) => normalizePost(item, profileUrl))
      .filter(Boolean)
      .slice(0, maxPosts);
  }

  renderPosts(container, posts, config.handle || DEFAULT_HANDLE, profileUrl);
}

initInstagramFeed();