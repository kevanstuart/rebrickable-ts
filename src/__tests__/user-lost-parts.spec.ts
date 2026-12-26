import { describe, expect, it } from 'vitest';
import type { LostPart, UserMinifig } from '../models';
import { Rebrickable } from '../rebrickable';
import { createFakeFetch, page } from './fake-fetch';
import lostPartExists from './fixtures/errors.lost-part-exists.json';
import usersLostPartAdded from './fixtures/users.lost-part.added.json';
import usersLostPartsAdded from './fixtures/users.lost-parts.added.json';
import usersLostParts from './fixtures/users.lost-parts.json';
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

describe('LostPartsResource', () => {
  it('lists lost parts with their inventory line', async () => {
    const { me, urls } = setup({ body: usersLostParts.body });

    const { results } = await me.lostParts.list({ ordering: '-lost_quantity' });

    expect(results[0]?.inv_part.set_num).toBe('75034-1');
    expect(results[0]?.lost_part_id).toEqual(expect.any(Number));
    expect(urls()).toEqual([`${USER}/lost_parts/?ordering=-lost_quantity`]);
  });

  it('iterates over every lost part', async () => {
    const [first] = usersLostParts.body.results;
    const { me, urls } = setup({ body: page([first]) });

    const all: LostPart[] = [];
    for await (const lost of me.lostParts.listAll()) all.push(lost);

    expect(all).toEqual([first]);
    expect(urls()).toEqual([`${USER}/lost_parts/?page_size=1000`]);
  });

  it('adds one lost part as a form and gets the full lost part back', async () => {
    const { me, urls, method, body } = setup({ status: 201, body: usersLostPartAdded.body });

    const lost = await me.lostParts.add({ inv_part_id: 169773, lost_quantity: 1 });

    expect(lost.inv_part.part.part_num).toEqual(expect.any(String));
    expect(method()).toBe('POST');
    expect(urls()).toEqual([`${USER}/lost_parts/`]);
    expect(body()).toBe('inv_part_id=169773&lost_quantity=1');
  });

  it('adds several lost parts as JSON and gets back only those added', async () => {
    const { me, headers } = setup({ status: 201, body: usersLostPartsAdded.body });

    const added = await me.lostParts.add([{ inv_part_id: 169773 }, { inv_part_id: 358366 }]);

    expect(added).toEqual(usersLostPartsAdded.body);
    expect(headers().get('content-type')).toBe('application/json');
  });

  it('rejects a part that is already lost with a 400', async () => {
    const { me } = setup({ status: 400, body: lostPartExists.body });

    await expect(me.lostParts.add({ inv_part_id: 169773 })).rejects.toMatchObject({
      status: 400,
      body: lostPartExists.body,
    });
  });

  it('removes a lost part by its lost_part_id', async () => {
    const { me, urls, method } = setup({ status: 204 });

    await expect(me.lostParts.remove(6312585)).resolves.toBeUndefined();
    expect(method()).toBe('DELETE');
    expect(urls()).toEqual([`${USER}/lost_parts/6312585/`]);
  });

  it('only accepts a numeric lost_part_id', async () => {
    const { me, fetch } = setup();

    // @ts-expect-error lost part IDs are numbers
    await expect(me.lostParts.remove('')).rejects.toThrow(/id/);
    expect(fetch).not.toHaveBeenCalled();
  });
});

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
