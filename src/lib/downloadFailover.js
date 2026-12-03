const COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes
const PROBE_TIMEOUT_MS = 2500;

// Maps URL -> timestamp when cooldown expires
const cooldownMap = new Map();

export function markUrlCooldown(url, durationMs = COOLDOWN_MS) {
  if (!url) return;
  cooldownMap.set(String(url).trim(), Date.now() + durationMs);
}

export function isUrlOnCooldown(url) {
  const key = String(url || '').trim();
  const until = cooldownMap.get(key);
  if (!until) return false;
  if (Date.now() > until) {
    cooldownMap.delete(key);
    return false;
  }
  return true;
}

function extractGoogleDriveFileId(url) {
  try {
    const u = new URL(url);
    if (!u.hostname.includes('drive.google.com')) return null;

    // Format: /file/d/<ID>/view
    const fileMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
    if (fileMatch?.[1]) return fileMatch[1];

    // Format: ?id=<ID>
    const idParam = u.searchParams.get('id');
    if (idParam) return idParam;

    return null;
  } catch {
    return null;
  }
}

const DRIVE_ERROR_MARKERS = [
  'too many users have viewed or downloaded this file recently',
  'quota exceeded',
  "sorry, you can't view or download this file at this time",
  'the file you have requested does not exist',
  'you need access',
  'request access',
];

async function readHeadSnippet(response, maxBytes = 16384) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let received = 0;
  let text = '';

  try {
    while (received < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    // Ignore stream abort errors after reading enough
  } finally {
    try {
      await reader.cancel();
    } catch {}
  }

  return text.toLowerCase();
}

export async function isUrlHealthy(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const driveId = extractGoogleDriveFileId(url);

    if (driveId) {
      const probeUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveId)}`;
      const res = await fetch(probeUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; LinkHealthCheck/1.0)',
        },
      });

      if (res.status === 403 || res.status === 404 || res.status === 429 || res.status >= 500) {
        return false;
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        const snippet = await readHeadSnippet(res);
        if (DRIVE_ERROR_MARKERS.some((marker) => snippet.includes(marker))) {
          return false;
        }
      } else {
        // Binary download started — cancel body immediately without downloading the file
        try {
          await res.body?.cancel();
        } catch {}
      }

      return true;
    }

    // Non-Drive URL: quick HEAD check
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: controller.signal,
    });

    if (res.status === 404 || res.status === 410 || res.status === 429 || res.status >= 500) {
      return false;
    }

    return true;
  } catch {
    // Network error / timeout -> treat as healthy fallback so we don't accidentally block valid links
    return true;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Picks the first healthy URL from allLinks using rotationOffset for load balancing.
 * Automatically skips URLs on cooldown or failing live health probes.
 */
export async function pickHealthyDownloadUrl(allLinks, { skipUrls = [], rotationOffset = 0 } = {}) {
  const unique = Array.from(new Set((allLinks || []).map((u) => String(u || '').trim()).filter(Boolean)));
  if (unique.length === 0) return { url: null, failoverUsed: false };
  if (unique.length === 1) return { url: unique[0], failoverUsed: false };

  const skipSet = new Set(skipUrls.map((u) => String(u || '').trim()).filter(Boolean));
  const start = Math.abs(Number(rotationOffset) || 0) % unique.length;
  const rotated = [...unique.slice(start), ...unique.slice(0, start)];

  const activeCandidates = rotated.filter((u) => !skipSet.has(u) && !isUrlOnCooldown(u));
  const candidates = activeCandidates.length > 0 ? activeCandidates : rotated.filter((u) => !skipSet.has(u));
  const finalPool = candidates.length > 0 ? candidates : rotated;

  let failoverUsed = activeCandidates.length < rotated.length && skipSet.size === 0;

  for (let i = 0; i < finalPool.length; i++) {
    const candidate = finalPool[i];
    const healthy = await isUrlHealthy(candidate);
    if (healthy) {
      return { url: candidate, failoverUsed: failoverUsed || i > 0 };
    }
    markUrlCooldown(candidate);
    failoverUsed = true;
  }

  return { url: finalPool[0], failoverUsed };
}
