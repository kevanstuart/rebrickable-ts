import { describe, expect, it } from 'vitest';
import { RebrickableError } from '../http/errors';
import { Rebrickable } from '../rebrickable';
import { createFakeFetch } from './fake-fetch';
import invalidCredentials from './fixtures/errors.invalid-credentials.json';
import usersBuild from './fixtures/users.build.json';
import usersProfile from './fixtures/users.profile.json';

const BASE = 'https://rebrickable.com/api/v3';
const TOKEN = 'a'.repeat(64);

const setup = (...responses: Parameters<typeof createFakeFetch>) => {
  const fake = createFakeFetch(...responses);
  const rebrickable = new Rebrickable({
    apiKey: 'test-key',
    fetch: fake.fetch,
    minRequestInterval: 0,
  });
  return { ...fake, rebrickable };
};

describe('Rebrickable.login', () => {
  it('posts the credentials as a form and returns the user', async () => {
    const { rebrickable, urls, method, body, headers } = setup({ body: { user_token: TOKEN } });

    const me = await rebrickable.login('builder@example.com', 'p@ss&word');

    expect(me.token).toBe(TOKEN);
    expect(urls()).toEqual([`${BASE}/users/_token/`]);
    expect(method()).toBe('POST');
    expect(headers().get('content-type')).toBe('application/x-www-form-urlencoded');
    expect(body()).toBe('username=builder%40example.com&password=p%40ss%26word');
  });

  it('rejects wrong credentials with a 403 RebrickableError', async () => {
    const { rebrickable } = setup({ status: 403, body: invalidCredentials.body });

    const error = await rebrickable.login('builder', 'wrong').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RebrickableError);
    expect(error).toMatchObject({ status: 403, detail: 'Invalid credentials' });
    expect(String((error as Error).message)).not.toContain('wrong');
  });

  it.each([
    ['', 'password'],
    ['builder', ''],
  ])('rejects a missing username or password without a request', async (username, password) => {
    const { rebrickable, fetch } = setup();

    await expect(rebrickable.login(username, password)).rejects.toThrow(
      new TypeError('A username and password are required'),
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('UserResource', () => {
  it('requires a token', () => {
    const { rebrickable } = setup();

    expect(() => rebrickable.user('')).toThrow(/user token/);
  });

  it('keeps the token out of console output and JSON', () => {
    const { rebrickable } = setup();
    const me = rebrickable.user(TOKEN);

    expect(JSON.stringify(me)).not.toContain(TOKEN);
    expect(Object.keys(me)).toEqual([
      'sets',
      'setLists',
      'parts',
      'partLists',
      'allParts',
      'lostParts',
      'minifigs',
    ]);
  });

  it('gets the profile', async () => {
    const { rebrickable, urls } = setup({ body: usersProfile.body });

    const profile = await rebrickable.user(TOKEN).profile();

    expect(profile).toEqual(usersProfile.body);
    expect(profile.lego.total_sets).toBe(usersProfile.body.lego.total_sets);
    expect(profile.rewards.level).toBeGreaterThan(0);
    expect(urls()).toEqual([`${BASE}/users/${TOKEN}/profile/`]);
  });

  it('gets the build match for a set', async () => {
    const { rebrickable, urls } = setup({ body: usersBuild.body });

    const build = await rebrickable.user(TOKEN).build('75034-1');

    expect(build).toEqual(usersBuild.body);
    expect(build.build_options.min_parts).toBe(50);
    expect(urls()).toEqual([`${BASE}/users/${TOKEN}/build/75034-1/`]);
  });

  it('rejects an empty set number without a request', async () => {
    const { rebrickable, fetch } = setup();

    await expect(rebrickable.user(TOKEN).build('')).rejects.toThrow(/set_num/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps the token out of errors', async () => {
    const { rebrickable } = setup({ status: 404, body: { detail: 'Not found.' } });

    const error = await rebrickable
      .user(TOKEN)
      .build('111-111')
      .catch((e: unknown) => e);

    expect(error).toMatchObject({
      status: 404,
      url: `${BASE}/users/:user_token/build/111-111/`,
    });
    expect(String((error as Error).message)).not.toContain(TOKEN);
  });
});
