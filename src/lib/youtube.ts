/**
 * Utilities for analyzing and handling YouTube URLs and playlists on the frontend.
 */

const YOUTUBE_HOST_RE = /(?:youtube\.com|youtu\.be)/i;
const YOUTUBE_URL_IN_TEXT_RE =
  /https?:\/\/(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^\s"']+/i;
const YOUTUBE_HREF_RE =
  /href=["'](https?:\/\/(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^"']+)["']/i;

function parseUrlSafely(raw: string): URL | null {
  try {
    const withProtocol =
      raw.startsWith("http://") || raw.startsWith("https://") ? raw : `https://${raw}`;
    return new URL(withProtocol);
  } catch {
    return null;
  }
}

function isPrivatePlaylistId(listId: string): boolean {
  const upper = listId.toUpperCase();
  return upper.startsWith("LL") || upper.startsWith("WL");
}

function extractVideoIdFromUrl(urlObj: URL): string | null {
  const paramId = urlObj.searchParams.get("v");
  if (paramId) return paramId;

  if (urlObj.hostname.toLowerCase().includes("youtu.be")) {
    return urlObj.pathname.replace(/^\/+/, "").split("/")[0] || null;
  }

  for (const prefix of ["/embed/", "/shorts/"]) {
    if (urlObj.pathname.includes(prefix)) {
      return urlObj.pathname.split(prefix)[1]?.split("/")[0] || null;
    }
  }
  return null;
}

export function optimizeThumbnailUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.includes("i.ytimg.com/vi/") || trimmed.includes("img.youtube.com/vi/")) {
    if (trimmed.includes("/hqdefault.jpg")) {
      return trimmed.replace("/hqdefault.jpg", "/maxresdefault.jpg");
    }
  }
  return trimmed;
}

/**
 * Right-sized thumbnail URL for small list rows (32–64px) and ambient color sampling.
 * Avoids decoding 1280×720 maxresdefault JPEGs for tiny thumbnails and prevents 404 fallbacks.
 */
export function optimizeSmallThumbnailUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.includes("i.ytimg.com/vi/") || trimmed.includes("img.youtube.com/vi/")) {
    return trimmed
      .replace("/maxresdefault.jpg", "/mqdefault.jpg")
      .replace("/sddefault.jpg", "/mqdefault.jpg")
      .replace("/hqdefault.jpg", "/mqdefault.jpg");
  }
  return trimmed;
}

export function isYouTubePlaylistUrl(query: string): boolean {
  if (!query || typeof query !== "string") return false;
  const trimmed = query.trim();

  if (!YOUTUBE_HOST_RE.test(trimmed) || !/[?&]list=/i.test(trimmed)) {
    return false;
  }

  const urlObj = parseUrlSafely(trimmed);
  if (urlObj) {
    const listId = urlObj.searchParams.get("list");
    return Boolean(listId && !isPrivatePlaylistId(listId));
  }

  const match = trimmed.match(/[?&]list=([^&#]+)/i);
  return Boolean(match?.[1] && !isPrivatePlaylistId(match[1]));
}

export function cleanPlaylistUrl(query: string): string {
  if (!query) return "";
  const trimmed = query.trim();
  const urlObj = parseUrlSafely(trimmed);
  if (!urlObj) return trimmed;

  const listId = urlObj.searchParams.get("list");
  const videoId = urlObj.searchParams.get("v");
  if (!listId) return trimmed;

  // YouTube Mixes (RD...) need the video parameter to anchor the radio mix
  if (listId.toUpperCase().startsWith("RD") && videoId) {
    return `https://www.youtube.com/watch?v=${videoId}&list=${listId}`;
  }

  return `https://www.youtube.com/playlist?list=${listId}`;
}

/**
 * Strips playlist parameters (list, index, start_radio) from a YouTube URL
 * so normal paste/submit ignores the playlist and adds only the single song.
 */
export function stripPlaylistFromUrl(query: string): string {
  if (!query || typeof query !== "string") return "";
  const trimmed = query.trim();

  if (!YOUTUBE_HOST_RE.test(trimmed)) {
    return trimmed;
  }

  const urlObj = parseUrlSafely(trimmed);
  if (urlObj) {
    const videoId = extractVideoIdFromUrl(urlObj);
    return videoId ? `https://www.youtube.com/watch?v=${videoId}` : trimmed;
  }

  const vMatch = trimmed.match(/[?&]v=([^&#]+)/i);
  return vMatch?.[1] ? `https://www.youtube.com/watch?v=${vMatch[1]}` : trimmed;
}

/**
 * Detects if a URL or string is a valid YouTube or YouTube Music link.
 */
export function isYouTubeUrl(query: string): boolean {
  if (!query || typeof query !== "string") return false;
  const trimmed = query.trim();
  return /^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/\S+$/i.test(trimmed);
}

function readDragPayload(dataTransfer: Pick<DataTransfer, "getData">, mimeType: string): string {
  try {
    return dataTransfer.getData(mimeType);
  } catch {
    return "";
  }
}

function extractFromUriList(uriList: string): string | null {
  if (!uriList) return null;
  for (const line of uriList.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && isYouTubeUrl(trimmed)) {
      return trimmed;
    }
  }
  return null;
}

function extractFromPlainText(plainText: string): string | null {
  if (!plainText) return null;
  const trimmed = plainText.trim();
  if (isYouTubeUrl(trimmed)) return trimmed;
  return plainText.match(YOUTUBE_URL_IN_TEXT_RE)?.[0] ?? null;
}

function extractFromHtml(html: string): string | null {
  if (!html) return null;
  return html.match(YOUTUBE_HREF_RE)?.[1] ?? html.match(YOUTUBE_URL_IN_TEXT_RE)?.[0] ?? null;
}

/**
 * Extracts a YouTube URL from a drag-and-drop DataTransfer object.
 * Supports text/uri-list, text/plain, and text/html drag payloads.
 */
export function extractYouTubeUrlFromDataTransfer(
  dataTransfer: Pick<DataTransfer, "getData"> | null,
): string | null {
  if (!dataTransfer) return null;

  return (
    extractFromUriList(readDragPayload(dataTransfer, "text/uri-list")) ??
    extractFromPlainText(readDragPayload(dataTransfer, "text/plain")) ??
    extractFromHtml(readDragPayload(dataTransfer, "text/html"))
  );
}

export const YOUTUBE_PLACEHOLDER_MAX_WIDTH = 120;

export function resolveYoutubeFallbackSrc(src: string): string | null {
  if (!src.includes("/maxresdefault.")) {
    return null;
  }
  return src
    .replace("/vi_webp/", "/vi/")
    .replace(/\/maxresdefault\.(?:jpg|webp)/, "/hqdefault.jpg");
}
