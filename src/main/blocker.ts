// Local-only ad/tracker blocklist and URL hardening helpers. No network is used here.

const TRACKER_HOSTS = new Set<string>([
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'googletagservices.com',
  'googletagmanager.com',
  'google-analytics.com',
  'adservice.google.com',
  '2mdn.net',
  'doubleverify.com',
  'moatads.com',
  'adsafeprotected.com',
  'integralads.com',
  'amazon-adsystem.com',
  'adnxs.com',
  'adsrvr.org',
  'appnexus.com',
  'criteo.com',
  'criteo.net',
  'pubmatic.com',
  'rubiconproject.com',
  'openx.net',
  'openx.com',
  'yieldmo.com',
  'adroll.com',
  'taboola.com',
  'outbrain.com',
  'revcontent.com',
  'mgid.com',
  'zemanta.com',
  'sharethrough.com',
  'teads.tv',
  'spotxchange.com',
  'spotx.tv',
  'casalemedia.com',
  'indexww.com',
  '33across.com',
  'contextweb.com',
  'gumgum.com',
  'districtm.io',
  'adform.net',
  'smartadserver.com',
  'flashtalking.com',
  'lijit.com',
  'sovrn.com',
  'tribalfusion.com',
  'advertising.com',
  'yieldlab.net',
  'emxdgt.com',
  '1rx.io',
  '3lift.com',
  'adhigh.net',
  'adkernel.com',
  'bidswitch.net',
  'bidr.io',
  'tremorhub.com',
  'innovid.com',
  'springserve.com',
  'beachfront.com',
  'adcolony.com',
  'inmobi.com',
  'applovin.com',
  'chartboost.com',
  'vungle.com',
  'supersonicads.com',
  'tapjoy.com',
  'quantcast.com',
  'quantserve.com',
  'scorecardresearch.com',
  'imrworldwide.com',
  'krxd.net',
  'demdex.net',
  'omtrdc.net',
  'everesttech.net',
  '2o7.net',
  'adsymptotic.com',
  'agkn.com',
  'mathtag.com',
  'bluekai.com',
  'exelator.com',
  'turn.com',
  'simpli.fi',
  'tapad.com',
  'snapads.com',
  'adtech.de',
  'adtechus.com',
  'atwola.com',
  'bluelithium.com',
  'yieldmanager.com',
  'specificmedia.com',
  'tacoda.net',
  '247realmedia.com',
  'adap.tv',
  'adjust.com',
  'appsflyer.com',
  'kochava.com',
  'branch.io',
  'singular.net',
  'connect.facebook.net',
  'an.facebook.com',
  'analytics.tiktok.com',
  'ads.tiktok.com',
  'ct.pinterest.com',
  'tr.snapchat.com',
  'ads-twitter.com',
  'analytics.twitter.com',
  'ads.linkedin.com',
  'snap.licdn.com',
  'bat.bing.com',
  'clarity.ms',
  'hotjar.com',
  'hotjar.io',
  'fullstory.com',
  'mouseflow.com',
  'crazyegg.com',
  'inspectlet.com',
  'luckyorange.com',
  'smartlook.com',
  'mixpanel.com',
  'segment.com',
  'segment.io',
  'amplitude.com',
  'heap.io',
  'heapanalytics.com',
  'kissmetrics.com',
  'addthis.com',
  'sharethis.com',
  'sumo.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'adcash.com',
  'exoclick.com',
  'juicyads.com',
  'trafficjunky.com',
  'hilltopads.net',
  'clickadu.com',
  'onclickads.net',
  'adsterra.com',
  'clickaine.com',
  'bidvertiser.com',
  'plugrush.com',
  'ero-advertising.com',
  'exdynsrv.com',
  'exosrv.com',
  'an.yandex.ru',
  'mc.yandex.ru',
  'mc.yandex.com',
  'yandexadexchange.net'
]);

const BLOCKED_PATH_PATTERNS: RegExp[] = [
  /\/(ads?|adserver|advert|advertisement|advertising|sponsored|popunder|prebid|adsbygoogle|pagead)(\/|[._-]|$)/i,
  /\/(pixel|tracking-pixel|track\.js|fbevents\.js|gtag\/js)(\/|$|\?)/i
];

/** Main-frame documents are never blocked so typing a URL never gets stuck. */
export function isBlockedRequest(rawUrl: string, resourceType: string): boolean {
  if (resourceType === 'mainFrame') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (TRACKER_HOSTS.has(host)) return true;
  for (const blockedHost of TRACKER_HOSTS) {
    if (host.endsWith(`.${blockedHost}`)) return true;
  }
  const pathAndQuery = `${parsed.pathname}${parsed.search}`;
  return BLOCKED_PATH_PATTERNS.some((pattern) => pattern.test(pathAndQuery));
}

/** True for localhost, loopback and typical private LAN targets (never force HTTPS there). */
export function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true;
  if (host === '::1' || host === '0.0.0.0') return true;
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return false;
}

/** Returns an https:// version of an http:// URL, or null when no upgrade is needed or possible. */
export function upgradeToHttps(rawUrl: string): string | null {
  if (!/^http:\/\//i.test(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl);
    if (isLocalHostname(parsed.hostname)) return null;
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  }
}

const TRACKING_PARAMS = new Set(['fbclid', 'gclid', 'ref']);

/**
 * Removes utm_*, fbclid, gclid and ref query parameters.
 * Returns the original string when nothing changes.
 */
export function stripTrackingParams(rawUrl: string): string {
  if (!/^https?:\/\//i.test(rawUrl)) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.search) return rawUrl;
    const keys = [...parsed.searchParams.keys()];
    let changed = false;
    for (const key of keys) {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower)) {
        parsed.searchParams.delete(key);
        changed = true;
      }
    }
    return changed ? parsed.toString() : rawUrl;
  } catch {
    return rawUrl;
  }
}

export function blockerHostCount(): number {
  return TRACKER_HOSTS.size;
}
