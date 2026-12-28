import { createServer } from 'node:http';

const SPOONACULAR = 'https://api.spoonacular.com';
const CACHE_MS = 60 * 60 * 1000; // Spoonacular allows caching for up to one hour
const CACHE_MAX = 500;
const DAY_MS = 24 * 60 * 60 * 1000;

// The only requests the app makes. Anything else is refused.
const ROUTES = [
  { path: /^\/recipes\/random$/, params: ['number'], cache: false },
  {
    path: /^\/recipes\/complexSearch$/,
    params: [
      'query', 'number', 'type', 'diet', 'addRecipeInformation',
      'minServings', 'maxServings', 'minReadyInMinutes', 'maxReadyInMinutes',
    ],
    cache: true,
  },
  { path: /^\/recipes\/\d+\/information$/, params: [], cache: true },
];
const MAX_RESULTS = 10;

/**
 * Forwards CookMate's recipe requests to Spoonacular, adding the key on the server.
 * verifyToken(token) returns the signed-in user's id, or throws.
 */
export function createApp({ apiKey, verifyToken, fetchImpl = fetch, dailyLimit = 100, now = Date.now }) {
  const cache = new Map(); // url -> { body, expires }
  let usage = new Map(); // user id -> requests sent to Spoonacular today
  let usageDay = 0;

  const overLimit = (uid) => {
    const today = Math.floor(now() / DAY_MS);
    if (today !== usageDay) {
      usage = new Map();
      usageDay = today;
    }
    const count = usage.get(uid) || 0;
    if (count >= dailyLimit) return true;
    usage.set(uid, count + 1);
    return false;
  };

  const handle = async (req) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return [405, { error: 'Method not allowed' }];
    if (url.pathname === '/') return [200, { status: 'ok', service: 'cookmate-api' }];

    const route = ROUTES.find((r) => r.path.test(url.pathname));
    if (!route) return [404, { error: 'Not found' }];

    let uid;
    try {
      uid = await verifyToken((req.headers.authorization || '').replace(/^Bearer /, ''));
    } catch {
      return [401, { error: 'Sign in to CookMate first' }];
    }
    if (!apiKey) return [503, { error: 'The recipe service is not set up' }];

    const target = new URL(url.pathname, SPOONACULAR);
    for (const name of route.params) {
      const value = url.searchParams.get(name);
      if (value) target.searchParams.set(name, value);
    }
    if (target.searchParams.has('number')) {
      const number = Number(target.searchParams.get('number'));
      target.searchParams.set('number', String(Math.min(Math.max(Math.trunc(number) || 1, 1), MAX_RESULTS)));
    }

    const cached = route.cache && cache.get(target.href);
    if (cached && cached.expires > now()) return [200, cached.body];

    if (overLimit(uid)) return [429, { error: 'Daily recipe limit reached. Try again tomorrow.' }];

    const response = await fetchImpl(target.href, {
      headers: { 'x-api-key': apiKey },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      console.error(`Spoonacular answered ${response.status} for ${url.pathname}`);
      // 402 is Spoonacular's "daily quota used up"
      if (response.status === 402 || response.status === 429) {
        return [429, { error: 'CookMate is out of recipe requests for now. Try again later.' }];
      }
      return response.status === 404
        ? [404, { error: 'Recipe not found' }]
        : [502, { error: 'The recipe service had a problem' }];
    }
    const body = await response.json();
    if (route.cache) {
      cache.delete(target.href);
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
      cache.set(target.href, { body, expires: now() + CACHE_MS });
    }
    return [200, body];
  };

  return createServer(async (req, res) => {
    // Any site may call this: access comes from the sign-in token, not the origin
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();

    let status, body;
    try {
      [status, body] = await handle(req);
    } catch (error) {
      console.error('Request failed:', error.message);
      [status, body] = [502, { error: 'The recipe service had a problem' }];
    }
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  });
}
