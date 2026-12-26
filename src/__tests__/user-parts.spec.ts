import { describe, expect, it } from 'vitest';
import type { CollectionPart, UserPart } from '../models';
import { Rebrickable } from '../rebrickable';
import { createFakeFetch, page } from './fake-fetch';
import partAlreadyInList from './fixtures/errors.part-already-in-list.json';
import usersAllparts from './fixtures/users.allparts.json';
import usersPartlistCreated from './fixtures/users.partlist.created.json';
import usersPartlist from './fixtures/users.partlist.json';
import usersPartlistUpdated from './fixtures/users.partlist.updated.json';
import usersPartlistPartAdded from './fixtures/users.partlist-part.added.json';
import usersPartlistPart from './fixtures/users.partlist-part.json';
import usersPartlistPartUpdated from './fixtures/users.partlist-part.updated.json';
import usersPartlistPartsAdded from './fixtures/users.partlist-parts.added.json';
import usersPartlistPartsDetails from './fixtures/users.partlist-parts.details.json';
import usersPartlistParts from './fixtures/users.partlist-parts.json';
import usersPartlists from './fixtures/users.partlists.json';
import usersParts from './fixtures/users.parts.json';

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

describe('UserPartsResource', () => {
  it('lists the parts in all part lists with filters', async () => {
    const { me, urls } = setup({ body: usersParts.body });

    const data = await me.parts.list({ part_cat_id: 11, color_id: 4, search: 'brick' });

    expect(data).toEqual(usersParts.body);
    expect(urls()).toEqual([`${USER}/parts/?part_cat_id=11&color_id=4&search=brick`]);
  });

  it('iterates over every part', async () => {
    const [first, second] = usersParts.body.results;
    const { me, urls } = setup(
      { body: page([first], `${USER}/parts/?page=2&page_size=1000`) },
      { body: page([second]) },
    );

    const all: UserPart[] = [];
    for await (const part of me.parts.listAll()) all.push(part);

    expect(all).toEqual([first, second]);
    expect(urls()).toEqual([
      `${USER}/parts/?page_size=1000`,
      `${USER}/parts/?page=2&page_size=1000`,
    ]);
  });

  it('does not offer inc_part_details, which Rebrickable fails with a 502', () => {
    const { me } = setup();

    // @ts-expect-error part details only work on a single Part List
    me.parts.list({ inc_part_details: true }).catch(() => {});
  });

  it('rejects a color_id that is not a whole number without a request', async () => {
    const { me, fetch } = setup();

    // @ts-expect-error color IDs are numbers
    await expect(me.parts.list({ color_id: '4' })).rejects.toThrow(TypeError);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('CollectionPartsResource', () => {
  it('lists every part the user owns', async () => {
    const { me, urls } = setup({ body: usersAllparts.body });

    const data = await me.allParts.list({ part_num: '3001', page_size: 3 });

    expect(data).toEqual(usersAllparts.body);
    expect(urls()).toEqual([`${USER}/allparts/?part_num=3001&page_size=3`]);
  });

  it('allows a null is_trans on the color', async () => {
    const { me } = setup({ body: usersAllparts.body });

    const { results } = await me.allParts.list();
    const isTrans: boolean | null | undefined = results[0]?.color.is_trans;

    expect(isTrans === null || typeof isTrans === 'boolean').toBe(true);
  });

  it('iterates over every part the user owns', async () => {
    const [first] = usersAllparts.body.results;
    const { me, urls } = setup({ body: page([first]) });

    const all: CollectionPart[] = [];
    for await (const part of me.allParts.listAll()) all.push(part);

    expect(all).toHaveLength(1);
    expect(urls()).toEqual([`${USER}/allparts/?page_size=1000`]);
  });
});

describe('PartListsResource', () => {
  const listId = usersPartlist.body.id;

  it('lists part lists', async () => {
    const { me, urls } = setup({ body: usersPartlists.body });

    await expect(me.partLists.list()).resolves.toEqual(usersPartlists.body);
    expect(urls()).toEqual([`${USER}/partlists/`]);
  });

  it('gets one part list', async () => {
    const { me, urls } = setup({ body: usersPartlist.body });

    const list = await me.partLists.get(listId);

    expect(list.name).toBe('Fixtures');
    expect(urls()).toEqual([`${USER}/partlists/${listId}/`]);
  });

  it('creates a part list as a form', async () => {
    const { me, method, body } = setup({ status: 201, body: usersPartlistCreated.body });

    await expect(me.partLists.create({ name: 'Spares', is_buildable: true })).resolves.toEqual(
      usersPartlistCreated.body,
    );
    expect(method()).toBe('POST');
    expect(body()).toBe('name=Spares&is_buildable=true');
  });

  it('updates only the fields given, with PATCH', async () => {
    const { me, method, body } = setup({ body: usersPartlistUpdated.body });

    await me.partLists.update(listId, { is_buildable: false });

    expect(method()).toBe('PATCH');
    expect(body()).toBe('is_buildable=false');
  });

  it('deletes a part list', async () => {
    const { me, urls, method } = setup({ status: 204 });

    await me.partLists.delete(listId);

    expect(method()).toBe('DELETE');
    expect(urls()).toEqual([`${USER}/partlists/${listId}/`]);
  });

  describe('parts', () => {
    it('lists the parts in a list', async () => {
      const { me, urls } = setup({ body: usersPartlistParts.body });

      const data = await me.partLists.parts.list(listId, { ordering: 'part_num' });

      expect(data.results[0]?.color.name).toBeDefined();
      expect(urls()).toEqual([`${USER}/partlists/${listId}/parts/?ordering=part_num`]);
    });

    it('lists parts with full details when asked', async () => {
      const { me, urls } = setup({ body: usersPartlistPartsDetails.body });

      const { results } = await me.partLists.parts.list(listId, { inc_part_details: true });

      expect(results[0]?.part.year_from).toBeGreaterThan(1900);
      expect(urls()).toEqual([`${USER}/partlists/${listId}/parts/?inc_part_details=1`]);
    });

    it('types basic parts without details', async () => {
      const { me } = setup({ body: usersPartlistParts.body });

      const { results } = await me.partLists.parts.list(listId);

      // @ts-expect-error year_from needs inc_part_details
      expect(results[0]?.part.year_from).toBeUndefined();
    });

    it('gets one part in one color', async () => {
      const { me, urls } = setup({ body: usersPartlistPart.body });

      const part = await me.partLists.parts.get(listId, '3001', 4);

      expect(part).toMatchObject({ part: { part_num: '3001' }, color: { id: 4 } });
      expect(urls()).toEqual([`${USER}/partlists/${listId}/parts/3001/4/`]);
    });

    it('adds one part as a form', async () => {
      const { me, body } = setup({ status: 201, body: usersPartlistPartAdded.body });

      const added = await me.partLists.parts.add(listId, {
        part_num: '3001',
        color_id: 4,
        quantity: 10,
      });

      expect(added).toEqual({ part_num: '3001', quantity: 10, color_id: 4 });
      expect(body()).toBe('part_num=3001&color_id=4&quantity=10');
    });

    it('adds several parts as JSON and gets back only those added', async () => {
      const { me, headers } = setup({ status: 201, body: usersPartlistPartsAdded.body });

      const added = await me.partLists.parts.add(listId, [
        { part_num: '3001', color_id: 4, quantity: 5 },
        { part_num: '3002', color_id: 1, quantity: 20 },
      ]);

      expect(added.map((part) => part.part_num)).toEqual(['3002']);
      expect(headers().get('content-type')).toBe('application/json');
    });

    it('rejects a part already in the list with a 400', async () => {
      const { me } = setup({ status: 400, body: partAlreadyInList.body });

      await expect(
        me.partLists.parts.add(listId, { part_num: '3001', color_id: 4, quantity: 1 }),
      ).rejects.toMatchObject({ status: 400 });
    });

    it('updates a quantity with PUT', async () => {
      const { me, urls, method, body } = setup({ body: usersPartlistPartUpdated.body });

      await expect(me.partLists.parts.update(listId, '3001', 4, { quantity: 7 })).resolves.toEqual({
        quantity: 7,
      });
      expect(method()).toBe('PUT');
      expect(urls()).toEqual([`${USER}/partlists/${listId}/parts/3001/4/`]);
      expect(body()).toBe('quantity=7');
    });

    it('removes a part in one color', async () => {
      const { me, urls, method } = setup({ status: 204 });

      await me.partLists.parts.remove(listId, '3001', 4);

      expect(method()).toBe('DELETE');
      expect(urls()).toEqual([`${USER}/partlists/${listId}/parts/3001/4/`]);
    });

    it('accepts color 0 (Black) and rejects an empty part number', async () => {
      const { me, urls, fetch } = setup({ status: 204 });

      await expect(me.partLists.parts.get(listId, '', 4)).rejects.toThrow(/part_num/);
      expect(fetch).not.toHaveBeenCalled();
      await me.partLists.parts.remove(listId, '3001', 0);
      expect(urls()).toEqual([`${USER}/partlists/${listId}/parts/3001/0/`]);
    });
  });
});
