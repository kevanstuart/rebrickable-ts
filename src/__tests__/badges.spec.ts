import { describe, expect, it } from 'vitest';
import type { Badge } from '../models';
import { Rebrickable } from '../rebrickable';
import { createFakeFetch, page } from './fake-fetch';
import badgesGet from './fixtures/badges.get.json';
import badgesList from './fixtures/badges.list.json';

const BASE = 'https://rebrickable.com/api/v3';

const setup = (...responses: Parameters<typeof createFakeFetch>) => {
  const fake = createFakeFetch(...responses);
  const rebrickable = new Rebrickable({
    apiKey: 'test-key',
    fetch: fake.fetch,
    minRequestInterval: 0,
  });
  return { ...fake, badges: rebrickable.badges };
};

describe('BadgesResource', () => {
  it('lists badges with paging and ordering', async () => {
    const { badges, urls } = setup({ body: badgesList.body });

    const data = await badges.list({ page: 2, page_size: 3, ordering: 'name' });

    expect(data).toEqual(badgesList.body);
    expect(urls()).toEqual([`${BASE}/users/badges/?page=2&page_size=3&ordering=name`]);
  });

  it('iterates over every badge across pages', async () => {
    const [first, second] = badgesList.body.results;
    const { badges, urls } = setup(
      { body: page([first], `${BASE}/users/badges/?page=2&page_size=1000`) },
      { body: page([second]) },
    );

    const all: Badge[] = [];
    for await (const badge of badges.listAll()) all.push(badge);

    expect(all).toEqual([first, second]);
    expect(urls()).toEqual([
      `${BASE}/users/badges/?page_size=1000`,
      `${BASE}/users/badges/?page=2&page_size=1000`,
    ]);
  });

  it('does not accept a page when iterating over every badge', () => {
    const { badges } = setup();

    // @ts-expect-error listAll walks every page itself
    badges.listAll({ page: 2 });
  });

  it('gets a single badge by ID', async () => {
    const { badges, urls } = setup({ body: badgesGet.body });

    const badge = await badges.get(1);

    expect(badge).toEqual(badgesGet.body);
    expect(badge.descr).toBe('Submit your first approved MOC.');
    expect(urls()).toEqual([`${BASE}/users/badges/1/`]);
  });

  it('only accepts a numeric badge ID', async () => {
    const { badges, fetch } = setup();

    // @ts-expect-error badge IDs are numbers
    await expect(badges.get('')).rejects.toThrow(/id/);
    expect(fetch).not.toHaveBeenCalled();
  });
});
