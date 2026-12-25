import { describe, expect, it } from 'vitest';
import type { UserSet } from '../models';
import { Rebrickable } from '../rebrickable';
import { createFakeFetch, page } from './fake-fetch';
import setAlreadyInList from './fixtures/errors.set-already-in-list.json';
import usersSet from './fixtures/users.set.json';
import usersSetUpdated from './fixtures/users.set.updated.json';
import usersSetlistCreated from './fixtures/users.setlist.created.json';
import usersSetlist from './fixtures/users.setlist.json';
import usersSetlistUpdated from './fixtures/users.setlist.updated.json';
import usersSetlistSetAdded from './fixtures/users.setlist-set.added.json';
import usersSetlistSet from './fixtures/users.setlist-set.json';
import usersSetlistSetUpdated from './fixtures/users.setlist-set.updated.json';
import usersSetlistSetsAdded from './fixtures/users.setlist-sets.added.json';
import usersSetlistSets from './fixtures/users.setlist-sets.json';
import usersSetlists from './fixtures/users.setlists.json';
import usersSets from './fixtures/users.sets.json';

const BASE = 'https://rebrickable.com/api/v3';
const TOKEN = 'a'.repeat(64);
const USER = `${BASE}/users/${TOKEN}`;
const FORM = 'application/x-www-form-urlencoded';

const setup = (...responses: Parameters<typeof createFakeFetch>) => {
  const fake = createFakeFetch(...responses);
  const rebrickable = new Rebrickable({
    apiKey: 'test-key',
    fetch: fake.fetch,
    minRequestInterval: 0,
  });
  return { ...fake, me: rebrickable.user(TOKEN) };
};

describe('UserSetsResource', () => {
  it('lists the collection with filters', async () => {
    const { me, urls } = setup({ body: usersSets.body });

    const data = await me.sets.list({ theme_id: 158, min_year: 2010, search: 'death star' });

    expect(data).toEqual(usersSets.body);
    expect(data.results[0]?.set.name).toBe('Death Star Troopers');
    expect(urls()).toEqual([`${USER}/sets/?theme_id=158&min_year=2010&search=death+star`]);
  });

  it('iterates over the whole collection', async () => {
    const [first, second] = usersSets.body.results;
    const { me, urls } = setup(
      { body: page([first], `${USER}/sets/?page=2&page_size=1000`) },
      { body: page([second]) },
    );

    const all: UserSet[] = [];
    for await (const set of me.sets.listAll()) all.push(set);

    expect(all).toEqual([first, second]);
    expect(urls()).toEqual([`${USER}/sets/?page_size=1000`, `${USER}/sets/?page=2&page_size=1000`]);
  });

  it('gets one set from the collection', async () => {
    const { me, urls } = setup({ body: usersSet.body });

    const set = await me.sets.get('8043-1');

    expect(set.list_id).toBe(usersSet.body.list_id);
    expect(urls()).toEqual([`${USER}/sets/8043-1/`]);
  });

  it('adds one set as a form', async () => {
    const added = { set_num: '10270-1', quantity: 1, include_spares: true };
    const { me, urls, method, body, headers } = setup({ status: 201, body: added });

    await expect(me.sets.add({ set_num: '10270-1', include_spares: true })).resolves.toEqual(added);
    expect(method()).toBe('POST');
    expect(urls()).toEqual([`${USER}/sets/`]);
    expect(headers().get('content-type')).toBe(FORM);
    expect(body()).toBe('set_num=10270-1&include_spares=true');
  });

  it('adds several sets as JSON', async () => {
    const { me, body, headers } = setup({ status: 201, body: usersSetlistSetsAdded.body });
    const sets = [{ set_num: '10270-1' }, { set_num: '21309-1', quantity: 2 }];

    const added = await me.sets.add(sets);

    expect(added).toEqual(usersSetlistSetsAdded.body);
    expect(headers().get('content-type')).toBe('application/json');
    expect(body()).toBe(JSON.stringify(sets));
  });

  it('types batch results with only set_num certain', async () => {
    const { me } = setup({ status: 201, body: [] });

    const [first] = await me.sets.add([{ set_num: '10270-1' }]);
    if (first) {
      const setNum: string = first.set_num;
      // @ts-expect-error a batch add echoes back only the fields sent
      const quantity: number = first.quantity;
      expect([setNum, quantity]).toBeDefined();
    }
  });

  it('updates a quantity across all set lists with PUT', async () => {
    const { me, urls, method, body } = setup({ body: usersSetUpdated.body });

    await expect(me.sets.update('8043-1', { quantity: 0 })).resolves.toEqual({ quantity: 1 });
    expect(method()).toBe('PUT');
    expect(urls()).toEqual([`${USER}/sets/8043-1/`]);
    expect(body()).toBe('quantity=0');
  });

  it('removes a set from every set list', async () => {
    const { me, urls, method } = setup({ status: 204 });

    await expect(me.sets.remove('8043-1')).resolves.toBeUndefined();
    expect(method()).toBe('DELETE');
    expect(urls()).toEqual([`${USER}/sets/8043-1/`]);
  });

  it('syncs the collection, always as JSON', async () => {
    const { me, urls, body, headers } = setup({ status: 201, body: [{ set_num: '8043-1' }] });

    await me.sets.sync([{ set_num: '8043-1' }]);

    expect(urls()).toEqual([`${USER}/sets/sync/`]);
    expect(headers().get('content-type')).toBe('application/json');
    expect(body()).toBe('[{"set_num":"8043-1"}]');
  });

  it('refuses to sync an empty list, which would remove every set', async () => {
    const { me, fetch } = setup();

    await expect(me.sets.sync([])).rejects.toThrow(RangeError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects an empty set number without a request', async () => {
    const { me, fetch } = setup();

    await expect(me.sets.get('')).rejects.toThrow(/set_num/);
    await expect(me.sets.remove('')).rejects.toThrow(/set_num/);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('SetListsResource', () => {
  const listId = usersSetlist.body.id;

  it('lists set lists', async () => {
    const { me, urls } = setup({ body: usersSetlists.body });

    await expect(me.setLists.list({ page_size: 10 })).resolves.toEqual(usersSetlists.body);
    expect(urls()).toEqual([`${USER}/setlists/?page_size=10`]);
  });

  it('gets one set list', async () => {
    const { me, urls } = setup({ body: usersSetlist.body });

    const list = await me.setLists.get(listId);

    expect(list.name).toBe('Fixtures');
    expect(urls()).toEqual([`${USER}/setlists/${listId}/`]);
  });

  it('creates a set list as a form', async () => {
    const { me, urls, method, body } = setup({ status: 201, body: usersSetlistCreated.body });

    const list = await me.setLists.create({ name: 'Wishlist', is_buildable: false });

    expect(list).toEqual(usersSetlistCreated.body);
    expect(method()).toBe('POST');
    expect(urls()).toEqual([`${USER}/setlists/`]);
    expect(body()).toBe('name=Wishlist&is_buildable=false');
  });

  it('updates only the fields given, with PATCH', async () => {
    const { me, method, body } = setup({ body: usersSetlistUpdated.body });

    await me.setLists.update(listId, { name: 'Renamed' });

    expect(method()).toBe('PATCH');
    expect(body()).toBe('name=Renamed');
  });

  it('deletes a set list', async () => {
    const { me, urls, method } = setup({ status: 204 });

    await expect(me.setLists.delete(listId)).resolves.toBeUndefined();
    expect(method()).toBe('DELETE');
    expect(urls()).toEqual([`${USER}/setlists/${listId}/`]);
  });

  it('only accepts a numeric list ID', async () => {
    const { me, fetch } = setup();

    // @ts-expect-error set list IDs are numbers
    await expect(me.setLists.get('')).rejects.toThrow(/list_id/);
    expect(fetch).not.toHaveBeenCalled();
  });

  describe('sets', () => {
    it('lists the sets in a list', async () => {
      const { me, urls } = setup({ body: usersSetlistSets.body });

      await me.setLists.sets.list(listId, { ordering: '-quantity' });

      expect(urls()).toEqual([`${USER}/setlists/${listId}/sets/?ordering=-quantity`]);
    });

    it('gets one set in a list', async () => {
      const { me, urls } = setup({ body: usersSetlistSet.body });

      const set = await me.setLists.sets.get(listId, '75034-1');

      expect(set.set.set_num).toBe('75034-1');
      expect(urls()).toEqual([`${USER}/setlists/${listId}/sets/75034-1/`]);
    });

    it('adds one set as a form', async () => {
      const { me, body } = setup({ status: 201, body: usersSetlistSetAdded.body });

      const added = await me.setLists.sets.add(listId, { set_num: '10270-1' });

      expect(added.include_spares).toBe(false);
      expect(body()).toBe('set_num=10270-1');
    });

    it('adds several sets as JSON', async () => {
      const { me, headers } = setup({ status: 201, body: usersSetlistSetsAdded.body });

      await me.setLists.sets.add(listId, [{ set_num: '21309-1', quantity: 2 }]);

      expect(headers().get('content-type')).toBe('application/json');
    });

    it('rejects a set already in the list with a 400', async () => {
      const { me } = setup({ status: 400, body: setAlreadyInList.body });

      await expect(me.setLists.sets.add(listId, { set_num: '10270-1' })).rejects.toMatchObject({
        status: 400,
        body: setAlreadyInList.body,
      });
    });

    it('updates a set in a list with PATCH', async () => {
      const { me, urls, method, body } = setup({ body: usersSetlistSetUpdated.body });

      const updated = await me.setLists.sets.update(listId, '10270-1', { quantity: 3 });

      expect(updated).toEqual({ quantity: 3, include_spares: false });
      expect(method()).toBe('PATCH');
      expect(urls()).toEqual([`${USER}/setlists/${listId}/sets/10270-1/`]);
      expect(body()).toBe('quantity=3');
    });

    it('removes a set from a list', async () => {
      const { me, urls, method } = setup({ status: 204 });

      await me.setLists.sets.remove(listId, '10270-1');

      expect(method()).toBe('DELETE');
      expect(urls()).toEqual([`${USER}/setlists/${listId}/sets/10270-1/`]);
    });
  });
});
