import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';

const start = async (t, options = {}) => {
  const calls = [];
  const app = createApp({
    apiKey: 'secret-key',
    verifyToken: async (token) => {
      if (!token.startsWith('user-')) throw new Error('bad token');
      return token;
    },
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return Response.json({ results: [] }, { status: options.upstreamStatus || 200 });
    },
    ...options,
  });
  await new Promise((resolve) => app.listen(0, resolve));
  t.after(() => app.close());
  const get = (path, token = 'user-1', init = {}) =>
    fetch(`http://localhost:${app.address().port}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      ...init,
    });
  return { get, calls };
};

test('sends the key to Spoonacular in a header and never back to the app', async (t) => {
  const { get, calls } = await start(t);
  const res = await get('/recipes/complexSearch?query=mac%20%26%20cheese&number=2');
  assert.equal(res.status, 200);
  assert.equal(new URL(calls[0].url).searchParams.get('query'), 'mac & cheese');
  assert.equal(calls[0].init.headers['x-api-key'], 'secret-key');
  assert.ok(!calls[0].url.includes('secret-key'));
  assert.ok(!(await res.text()).includes('secret-key'));
});

test('refuses people who are not signed in', async (t) => {
  const { get, calls } = await start(t);
  assert.equal((await get('/recipes/random', null)).status, 401);
  assert.equal((await get('/recipes/random', 'forged')).status, 401);
  assert.equal(calls.length, 0);
});

test('refuses other Spoonacular paths and drops unknown parameters', async (t) => {
  const { get, calls } = await start(t);
  assert.equal((await get('/food/products/search')).status, 404);
  assert.equal((await get('/recipes/abc/information')).status, 404);
  await get('/recipes/complexSearch?query=soup&number=100&fillIngredients=true');
  const params = new URL(calls[0].url).searchParams;
  assert.equal(params.get('number'), '10');
  assert.equal(params.has('fillIngredients'), false);
});

test('reuses searches and details for an hour, but not random recipes', async (t) => {
  let time = 1_000_000;
  const { get, calls } = await start(t, { now: () => time });
  await get('/recipes/7/information');
  await get('/recipes/7/information', 'user-2');
  assert.equal(calls.length, 1);
  time += 61 * 60 * 1000;
  await get('/recipes/7/information');
  assert.equal(calls.length, 2);
  await get('/recipes/random?number=1');
  await get('/recipes/random?number=1');
  assert.equal(calls.length, 4);
});

test('limits each user per day', async (t) => {
  let time = 0;
  const { get } = await start(t, { dailyLimit: 1, now: () => time });
  assert.equal((await get('/recipes/random')).status, 200);
  assert.equal((await get('/recipes/random')).status, 429);
  assert.equal((await get('/recipes/random', 'user-2')).status, 200);
  time += 24 * 60 * 60 * 1000;
  assert.equal((await get('/recipes/random')).status, 200);
});

test('reports a used-up Spoonacular quota and does not cache failures', async (t) => {
  const { get, calls } = await start(t, { upstreamStatus: 402 });
  assert.equal((await get('/recipes/7/information')).status, 429);
  await get('/recipes/7/information');
  assert.equal(calls.length, 2);
});

test('lets browsers send the sign-in header', async (t) => {
  const { get } = await start(t);
  const res = await get('/recipes/random', null, { method: 'OPTIONS' });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-headers'), 'Authorization');
});
