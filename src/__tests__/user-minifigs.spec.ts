import { describe, expect, it } from 'vitest';
import type { UserMinifig } from '../models';
import { Rebrickable } from '../rebrickable';
import { createFakeFetch, page } from './fake-fetch';
import usersMinifigs from './fixtures/users.minifigs.json';

const BASE = 'https://rebrickable.com/api/v3';
const TOKEN = 'a'.repeat(64);
const USER = `${BASE}/users/${TOKEN}`;

const setup = (...responses: Parameters<typeof createFakeFetch>) => {
  const fake = createFakeFetch(...responses);
  const rebrickable = new Rebrickable({
    apiKey: 'test-key',
    fetch: fake.fetch,
    minRequestInterval: 0,
  });
  return { ...fake, me: rebrickable.user(TOKEN) };
};

describe('UserMinifigsResource', () => {
  it('lists the minifigs in the user’s sets with filters', async () => {
    const { me, urls } = setup({ body: usersMinifigs.body });

    const { results } = await me.minifigs.list({ fig_set_num: 'fig-002520', search: 'gunner' });

    expect(results[0]?.minifig.set_num).toMatch(/^fig-/);
    expect(results[0]?.quantity).toBeGreaterThan(0);
    expect(urls()).toEqual([`${USER}/minifigs/?fig_set_num=fig-002520&search=gunner`]);
  });

  it('iterates over every minifig', async () => {
    const [first, second] = usersMinifigs.body.results;
    const { me, urls } = setup(
      { body: page([first], `${USER}/minifigs/?page=2&page_size=1000`) },
      { body: page([second]) },
    );

    const all: UserMinifig[] = [];
    for await (const minifig of me.minifigs.listAll()) all.push(minifig);

    expect(all).toEqual([first, second]);
    expect(urls()).toEqual([
      `${USER}/minifigs/?page_size=1000`,
      `${USER}/minifigs/?page=2&page_size=1000`,
    ]);
  });
});
