import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpClient } from '../http/client';
import { RebrickableError } from '../http/errors';
import { createFakeFetch, page } from './fake-fetch';

const BASE = 'https://rebrickable.com/api/v3';

const client = (fetch: typeof globalThis.fetch, overrides = {}) =>
  new HttpClient({ apiKey: 'test-key', fetch, minRequestInterval: 0, ...overrides });

describe('HttpClient', () => {
  it('requires an API key', () => {
    expect(() => new HttpClient({ apiKey: '' })).toThrow(/API key/);
  });

  it('authenticates and builds the request URL', async () => {
    const fake = createFakeFetch({ body: { ok: true } });

    const data = await client(fake.fetch).get('/lego/sets/', {
      query: { page_size: 1, search: undefined },
    });

    expect(data).toEqual({ ok: true });
    expect(fake.urls()).toEqual([`${BASE}/lego/sets/?page_size=1`]);
    expect(fake.headers().get('authorization')).toBe('key test-key');
    expect(fake.headers().get('accept')).toBe('application/json');
  });

  it('keeps the path of a custom base URL', async () => {
    const fake = createFakeFetch({ body: {} });

    await client(fake.fetch, { baseUrl: 'http://localhost:8080/proxy/v3/' }).get('/lego/sets/');

    expect(fake.urls()).toEqual(['http://localhost:8080/proxy/v3/lego/sets/']);
  });

  it('throws a RebrickableError with the response detail', async () => {
    const fake = createFakeFetch({ status: 404, body: { detail: 'Not found.' } });

    const error = await client(fake.fetch)
      .get('/lego/sets/111-111/')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RebrickableError);
    expect(error).toMatchObject({
      status: 404,
      detail: 'Not found.',
      url: `${BASE}/lego/sets/111-111/`,
      retries: 0,
    });
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects maxRetries %s',
    (maxRetries) => {
      expect(() => new HttpClient({ apiKey: 'test-key', maxRetries })).toThrow(
        /maxRetries must be a whole number/,
      );
    },
  );

  describe('user token redaction', () => {
    it.each([
      ['a token path', '/users/abc123/sets/', '/users/:user_token/sets/'],
      ['a badge', '/users/badges/12/', '/users/badges/12/'],
      ['the login path', '/users/_token/', '/users/_token/'],
    ])('reports the right URL for %s', async (_, path, reported) => {
      const fake = createFakeFetch({ status: 404, body: { detail: 'Not found.' } });

      await expect(client(fake.fetch).get(path)).rejects.toMatchObject({
        url: `${BASE}${reported}`,
      });
    });
  });

  it('keeps non-JSON error bodies as text', async () => {
    const fake = createFakeFetch({ status: 502, body: '<html>Bad Gateway</html>' });

    await expect(client(fake.fetch).get('/lego/sets/')).rejects.toMatchObject({
      status: 502,
      body: '<html>Bad Gateway</html>',
      detail: undefined,
    });
  });

  describe('rate limiting', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('spaces requests by the minimum interval', async () => {
      const fake = createFakeFetch({ body: 1 }, { body: 2 }, { body: 3 });
      const http = client(fake.fetch, { minRequestInterval: 1000 });

      const results = Promise.all([http.get('/a/'), http.get('/b/'), http.get('/c/')]);

      await vi.advanceTimersByTimeAsync(0);
      expect(fake.fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1000);
      expect(fake.fetch).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1000);
      expect(fake.fetch).toHaveBeenCalledTimes(3);
      await expect(results).resolves.toEqual([1, 2, 3]);
    });

    it('retries throttled requests after the delay Rebrickable asks for', async () => {
      const fake = createFakeFetch(
        {
          status: 429,
          body: { detail: 'Request was throttled. Expected available in 2 seconds.' },
        },
        { body: { ok: true } },
      );

      const result = client(fake.fetch).get('/lego/sets/');

      await vi.advanceTimersByTimeAsync(1999);
      expect(fake.fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      await expect(result).resolves.toEqual({ ok: true });
      expect(fake.fetch).toHaveBeenCalledTimes(2);
    });

    it('prefers the Retry-After header', async () => {
      const fake = createFakeFetch(
        { status: 429, headers: { 'retry-after': '5' }, body: {} },
        { body: { ok: true } },
      );

      const result = client(fake.fetch).get('/lego/sets/');

      await vi.advanceTimersByTimeAsync(4999);
      expect(fake.fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      await expect(result).resolves.toEqual({ ok: true });
    });

    it('gives up after maxRetries', async () => {
      const throttled = { status: 429, headers: { 'retry-after': '1' }, body: {} };
      const fake = createFakeFetch(throttled, throttled, throttled);

      const result = client(fake.fetch, { maxRetries: 2 })
        .get('/lego/sets/')
        .catch((e: unknown) => e);

      await vi.advanceTimersByTimeAsync(2000);
      const error = await result;
      expect(error).toBeInstanceOf(RebrickableError);
      expect(error).toMatchObject({ status: 429, retries: 2 });
      expect(String((error as Error).message)).toContain('failed with 429 after 2 retries');
      expect(fake.fetch).toHaveBeenCalledTimes(3);
    });

    it('does not retry when maxRetries is 0', async () => {
      const fake = createFakeFetch({ status: 429, headers: { 'retry-after': '1' }, body: {} });

      await expect(client(fake.fetch, { maxRetries: 0 }).get('/lego/sets/')).rejects.toMatchObject({
        status: 429,
        retries: 0,
      });
      expect(fake.fetch).toHaveBeenCalledTimes(1);
    });

    it('stops waiting when the request is aborted', async () => {
      const fake = createFakeFetch({ body: 1 }, { body: 2 });
      const http = client(fake.fetch, { minRequestInterval: 1000 });
      const controller = new AbortController();

      await http.get('/a/');
      const second = http.get('/b/', { signal: controller.signal }).catch((e: unknown) => e);
      controller.abort(new Error('cancelled'));

      expect(await second).toEqual(new Error('cancelled'));
      expect(fake.fetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('writes', () => {
    it.each(['post', 'put', 'patch'] as const)(
      'sends one object as a form with %s',
      async (verb) => {
        const fake = createFakeFetch({ status: 201, body: { id: 7 } });

        const data = await client(fake.fetch)[verb]('/users/abc/setlists/', {
          body: { name: 'Wishlist & spares', num_sets: 2, is_buildable: false, extra: undefined },
        });

        expect(data).toEqual({ id: 7 });
        expect(fake.method()).toBe(verb.toUpperCase());
        expect(fake.urls()).toEqual([`${BASE}/users/abc/setlists/`]);
        expect(fake.headers().get('content-type')).toBe('application/x-www-form-urlencoded');
        expect(fake.headers().get('authorization')).toBe('key test-key');
        expect(fake.body()).toBe('name=Wishlist+%26+spares&num_sets=2&is_buildable=false');
      },
    );

    it('sends an array as JSON', async () => {
      const fake = createFakeFetch({ status: 201, body: [] });
      const sets = [
        { set_num: '8043-1', quantity: 1 },
        { set_num: '8110-1', quantity: 2, include_spares: false },
      ];

      await client(fake.fetch).post('/users/abc/sets/', { body: sets });

      expect(fake.headers().get('content-type')).toBe('application/json');
      expect(fake.body()).toBe(JSON.stringify(sets));
    });

    it('sends no body or content type when there is no body', async () => {
      const fake = createFakeFetch({ body: {} });

      await client(fake.fetch).post('/users/_token/');

      expect(fake.body()).toBeNull();
      expect(fake.headers().has('content-type')).toBe(false);
    });

    it('rejects unsupported form values without a request', async () => {
      const fake = createFakeFetch();

      await expect(
        client(fake.fetch).post('/users/abc/setlists/', { body: { name: ['a', 'b'] } }),
      ).rejects.toThrow(new TypeError('Unsupported value for form field "name"'));
      expect(fake.fetch).not.toHaveBeenCalled();
    });

    it('deletes and resolves with nothing on an empty 204', async () => {
      const fake = createFakeFetch({ status: 204 });

      await expect(client(fake.fetch).delete('/users/abc/setlists/7/')).resolves.toBeUndefined();
      expect(fake.method()).toBe('DELETE');
      expect(fake.body()).toBeNull();
    });

    it('throws a RebrickableError with the validation body', async () => {
      const body = { name: ['This field is required.'] };
      const fake = createFakeFetch({ status: 400, body });

      await expect(
        client(fake.fetch).post('/users/abc/setlists/', { body: {} }),
      ).rejects.toMatchObject({ status: 400, body });
    });

    it('resends the same body after a 429', async () => {
      vi.useFakeTimers();
      const fake = createFakeFetch(
        { status: 429, headers: { 'retry-after': '1' }, body: {} },
        { status: 201, body: { id: 7 } },
      );

      const result = client(fake.fetch).post('/users/abc/setlists/', {
        body: { name: 'Wishlist' },
      });
      await vi.advanceTimersByTimeAsync(1000);
      vi.useRealTimers();

      await expect(result).resolves.toEqual({ id: 7 });
      expect(fake.body(1)).toBe(fake.body(0));
      expect(fake.headers(1).get('content-type')).toBe('application/x-www-form-urlencoded');
    });

    it('gives up on a write after maxRetries', async () => {
      vi.useFakeTimers();
      const throttled = { status: 429, headers: { 'retry-after': '1' }, body: {} };
      const fake = createFakeFetch(throttled, throttled);

      const result = client(fake.fetch, { maxRetries: 1 })
        .post('/users/abc/setlists/', { body: { name: 'Wishlist' } })
        .catch((e: unknown) => e);
      await vi.advanceTimersByTimeAsync(1000);
      vi.useRealTimers();

      expect(await result).toMatchObject({ status: 429, retries: 1 });
      expect(String(((await result) as Error).message)).toContain('after 1 retry:');
      expect(fake.fetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('paginate', () => {
    it('follows next links until the last page', async () => {
      const fake = createFakeFetch(
        { body: page([1, 2], `${BASE}/lego/sets/?page=2&page_size=2`) },
        { body: page([3]) },
      );

      const items: number[] = [];
      for await (const item of client(fake.fetch).paginate<number>('/lego/sets/', {
        query: { page_size: 2 },
      })) {
        items.push(item);
      }

      expect(items).toEqual([1, 2, 3]);
      expect(fake.urls()).toEqual([
        `${BASE}/lego/sets/?page_size=2`,
        `${BASE}/lego/sets/?page=2&page_size=2`,
      ]);
    });

    it('refuses to send the API key to another host', async () => {
      const fake = createFakeFetch({
        body: page([1], 'https://evil.example.com/lego/sets/?page=2'),
      });

      const iterator = client(fake.fetch).paginate<number>('/lego/sets/');

      await expect(iterator.next()).resolves.toEqual({ value: 1, done: false });
      await expect(iterator.next()).rejects.toThrow(/outside the API base URL/);
      expect(fake.fetch).toHaveBeenCalledTimes(1);
    });

    it('defaults page_size to the maximum and ignores page', async () => {
      const fake = createFakeFetch({ body: page([1]) });

      const iterator = client(fake.fetch).paginate<number>('/lego/sets/', {
        query: { page: 3, search: 'x-wing' },
      });
      await iterator.next();

      expect(fake.urls()).toEqual([`${BASE}/lego/sets/?search=x-wing&page_size=1000`]);
    });

    it('keeps an explicit page_size', async () => {
      const fake = createFakeFetch({ body: page([1]) });

      await client(fake.fetch)
        .paginate<number>('/lego/sets/', { query: { page_size: 50 } })
        .next();

      expect(fake.urls()).toEqual([`${BASE}/lego/sets/?page_size=50`]);
    });
  });

  describe('page_size validation', () => {
    it.each([0, 1001, 2.5, '100'])('rejects page_size %j without a request', async (size) => {
      const fake = createFakeFetch();
      const http = client(fake.fetch);

      await expect(http.get('/lego/sets/', { query: { page_size: size } })).rejects.toThrow(
        RangeError,
      );
      await expect(
        http.paginate('/lego/sets/', { query: { page_size: size } }).next(),
      ).rejects.toThrow(/page_size must be a whole number from 1 to 1000/);
      expect(fake.fetch).not.toHaveBeenCalled();
    });

    it('accepts the boundaries and leaves page_size unset for single pages', async () => {
      const fake = createFakeFetch({ body: {} }, { body: {} }, { body: {} });
      const http = client(fake.fetch);

      await http.get('/lego/sets/', { query: { page_size: 1 } });
      await http.get('/lego/sets/', { query: { page_size: 1000 } });
      await http.get('/lego/sets/');

      expect(fake.urls()).toEqual([
        `${BASE}/lego/sets/?page_size=1`,
        `${BASE}/lego/sets/?page_size=1000`,
        `${BASE}/lego/sets/`,
      ]);
    });
  });

  describe('numeric ID validation', () => {
    it.each([
      ['theme_id', '158,171', '"158,171"'],
      ['in_theme_id', 'abc', '"abc"'],
      ['part_cat_id', 1.5, '1.5'],
      ['color_id', Number.NaN, 'NaN'],
    ])('rejects %s = %s without a request', async (param, value, shown) => {
      const fake = createFakeFetch();
      const http = client(fake.fetch);
      const query = { [param]: value };

      await expect(http.get('/lego/sets/', { query })).rejects.toThrow(
        new TypeError(`${param} must be a whole number, got ${shown}`),
      );
      await expect(http.paginate('/lego/sets/', { query }).next()).rejects.toThrow(TypeError);
      expect(fake.fetch).not.toHaveBeenCalled();
    });

    it('accepts whole numbers, including 0 and negative IDs', async () => {
      const fake = createFakeFetch({ body: {} }, { body: {} }, { body: {} });
      const http = client(fake.fetch);

      await http.get('/lego/parts/', { query: { color_id: 0 } });
      await http.get('/lego/parts/', { query: { color_id: -1 } });
      await http.get('/lego/sets/', { query: { theme_id: 158 } });

      expect(fake.urls()).toEqual([
        `${BASE}/lego/parts/?color_id=0`,
        `${BASE}/lego/parts/?color_id=-1`,
        `${BASE}/lego/sets/?theme_id=158`,
      ]);
    });
  });
});
