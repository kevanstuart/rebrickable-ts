import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Rebrickable, RebrickableError, type UserResource } from '..';

const apiKey = process.env.REBRICKABLE_API_KEY;
/** A throwaway test account, never a real one: the user tests read and change it */
const { REBRICKABLE_USERNAME: username, REBRICKABLE_PASSWORD: password } = process.env;

/**
 * Hits the real Rebrickable API.
 * With great API keys comes great responsibility.
 *
 * Every resource lives in this one file so all requests share one client,
 * and so one rate limit. Separate files would run in parallel and could
 * exceed Rebrickable's one request per second.
 */
describe.skipIf(!apiKey)('live API', { timeout: 30_000 }, () => {
  let rebrickable: Rebrickable;

  beforeAll(() => {
    rebrickable = new Rebrickable({ apiKey: apiKey ?? '' });
  });

  describe('badges', () => {
    it('gets a badge by ID', async () => {
      const badge = await rebrickable.badges.get(1);

      expect(badge).toMatchObject({ id: 1, code: expect.any(String), level: 1 });
    });

    it('lists badges', async () => {
      const badges = await rebrickable.badges.list({ page_size: 5 });

      expect(badges.count).toBeGreaterThan(0);
      expect(badges.results).toHaveLength(5);
    });
  });

  describe('colors', () => {
    it('gets a color by ID', async () => {
      const color = await rebrickable.colors.get(4);

      expect(color).toMatchObject({ id: 4, name: 'Red', is_trans: false });
    });

    it('lists colors', async () => {
      const colors = await rebrickable.colors.list({ page_size: 5 });

      expect(colors.count).toBeGreaterThan(0);
      expect(colors.results).toHaveLength(5);
    });
  });

  describe('elements', () => {
    it('gets an element by element ID', async () => {
      const element = await rebrickable.elements.get('4244370');

      expect(element).toMatchObject({
        element_id: '4244370',
        design_id: '50746',
        part: { part_num: '54200', year_from: expect.any(Number) },
        color: { id: 15, name: 'White' },
      });
    });
  });

  describe('minifigs', () => {
    it('gets a minifig by its number', async () => {
      const minifig = await rebrickable.minifigs.get('fig-010697');

      expect(minifig).toMatchObject({ set_num: 'fig-010697', num_parts: expect.any(Number) });
    });

    it('lists the parts of a minifig', async () => {
      const parts = await rebrickable.minifigs.parts('fig-010697');

      expect(parts.count).toBe(4);
      expect(parts.results[0]?.set_num).toBe('fig-010697');
    });

    it('lists the sets a minifig appears in', async () => {
      const sets = await rebrickable.minifigs.sets('fig-010697');

      expect(sets.results.map((s) => s.set_num)).toContain('30625-1');
    });
  });

  describe('part categories', () => {
    it('gets a part category by ID', async () => {
      const category = await rebrickable.partCategories.get(11);

      expect(category).toMatchObject({ id: 11, name: 'Bricks', part_count: expect.any(Number) });
    });

    it('lists part categories', async () => {
      const categories = await rebrickable.partCategories.list({ page_size: 5 });

      expect(categories.count).toBeGreaterThan(0);
      expect(categories.results).toHaveLength(5);
    });
  });

  describe('parts', () => {
    it('gets a part with its full details', async () => {
      const part = await rebrickable.parts.get('3001');

      expect(part).toMatchObject({ part_num: '3001', print_of: null });
      expect(part.molds.length).toBeGreaterThan(0);
    });

    it('lists several parts by part number', async () => {
      const parts = await rebrickable.parts.list({ part_nums: ['3001', '3002'] });

      expect(parts.results.map((p) => p.part_num).sort()).toEqual(['3001', '3002']);
    });

    it('lists the colors of a part and gets one color', async () => {
      const colors = await rebrickable.parts.colors('3001', { page_size: 3 });
      const red = await rebrickable.parts.color('3001', 4);

      expect(colors.count).toBeGreaterThan(0);
      expect(red).toMatchObject({ year_from: expect.any(Number), elements: expect.any(Array) });
    });
  });

  describe('themes', () => {
    it('gets a theme by ID', async () => {
      const theme = await rebrickable.themes.get(158);

      expect(theme).toEqual({ id: 158, parent_id: null, name: 'Star Wars' });
    });

    it('lists themes', async () => {
      const themes = await rebrickable.themes.list({ page_size: 5 });

      expect(themes.count).toBeGreaterThan(0);
      expect(themes.results).toHaveLength(5);
    });
  });

  describe('sets', () => {
    it('gets a set by set number', async () => {
      const set = await rebrickable.sets.get('75034-1');

      expect(set).toMatchObject({ set_num: '75034-1', name: expect.any(String) });
      expect(typeof set.last_modified_dt).toBe('string');
    });

    it('returns a 404 RebrickableError for an unknown set', async () => {
      const error = await rebrickable.sets.get('111-111').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(RebrickableError);
      expect(error).toMatchObject({ status: 404 });
    });

    it('lists the parts in a set', async () => {
      const parts = await rebrickable.sets.parts('75034-1', { page_size: 5 });

      expect(parts.count).toBeGreaterThan(0);
      expect(parts.results[0]).toMatchObject({
        set_num: '75034-1',
        quantity: expect.any(Number),
      });
    });
  });

  describe.skipIf(!username || !password)('user account', () => {
    let me: UserResource;

    beforeAll(async () => {
      me = await rebrickable.login(username ?? '', password ?? '');
    });

    describe('login', () => {
      it('rejects wrong credentials', async () => {
        await expect(rebrickable.login(username ?? '', 'not-the-password')).rejects.toMatchObject({
          status: 403,
        });
      });

      it('reuses a saved token', async () => {
        const profile = await rebrickable.user(me.token).profile();

        expect(profile.username).toBe(username);
      });
    });

    describe('profile and build', () => {
      it('gets the profile', async () => {
        const profile = await me.profile();

        expect(profile).toMatchObject({ username, lego: { total_sets: expect.any(Number) } });
      });

      it('gets the build match for a set', async () => {
        const build = await me.build('75034-1');

        expect(build).toMatchObject({ total_parts: expect.any(Number), build_options: {} });
      });
    });

    describe('sets', () => {
      it('reads the sets in the collection', async () => {
        const sets = await me.sets.list({ search: 'death star' });

        expect(sets.results.map(({ set }) => set.set_num)).toContain('75034-1');
        await expect(me.sets.get('8043-1')).resolves.toMatchObject({ quantity: 1 });
      });
    });

    describe('parts', () => {
      it('reads the parts in the collection', async () => {
        const parts = await me.parts.list({ part_num: '3001' });
        expect(parts.results[0]).toMatchObject({ part: { part_num: '3001' }, color: { id: 4 } });

        const all = await me.allParts.list({ page_size: 5 });
        expect(all.count).toBeGreaterThan(parts.count);
      });
    });

    describe('minifigs', () => {
      it('reads the minifigs in the collection', async () => {
        const minifigs = await me.minifigs.list();

        expect(minifigs.count).toBeGreaterThan(0);
        expect(minifigs.results[0]?.minifig.set_num).toMatch(/^fig-/);
      });
    });

    describe('lost parts', () => {
      let lostPartId: number | undefined;

      afterAll(async () => {
        if (lostPartId !== undefined) await me.lostParts.remove(lostPartId);
      });

      it('marks a part as lost and removes it again', async () => {
        const { results } = await rebrickable.sets.parts('8043-1', { page_size: 1 });
        const invPartId = results[0]?.inv_part_id ?? 0;

        const lost = await me.lostParts.add({ inv_part_id: invPartId, lost_quantity: 2 });
        lostPartId = lost.lost_part_id;
        expect(lost).toMatchObject({ lost_quantity: 2, inv_part: { set_num: '8043-1' } });

        await expect(me.lostParts.add({ inv_part_id: invPartId })).rejects.toMatchObject({
          status: 400,
        });

        await me.lostParts.remove(lost.lost_part_id);
        lostPartId = undefined;
        const remaining = await me.lostParts.list();
        expect(remaining.results.map((part) => part.lost_part_id)).not.toContain(lost.lost_part_id);
      });
    });

    describe('part lists', () => {
      let listId: number | undefined;

      afterAll(async () => {
        if (listId !== undefined) await me.partLists.delete(listId);
      });

      it('creates, fills, updates and deletes a part list', async () => {
        const list = await me.partLists.create({ name: `live-test-${Date.now()}` });
        listId = list.id;
        expect(list).toMatchObject({ num_parts: 0 });

        await expect(
          me.partLists.parts.add(list.id, { part_num: '3001', color_id: 4, quantity: 10 }),
        ).resolves.toEqual({ part_num: '3001', color_id: 4, quantity: 10 });
        const batch = await me.partLists.parts.add(list.id, [
          { part_num: '3001', color_id: 4, quantity: 5 },
          { part_num: '3002', color_id: 0, quantity: 2 },
        ]);
        expect(batch.map((part) => part.part_num)).toEqual(['3002']);

        await expect(
          me.partLists.parts.update(list.id, '3001', 4, { quantity: 7 }),
        ).resolves.toEqual({ quantity: 7 });
        await me.partLists.parts.remove(list.id, '3002', 0);

        const { results } = await me.partLists.parts.list(list.id, { inc_part_details: true });
        expect(results).toHaveLength(1);
        expect(results[0]).toMatchObject({ quantity: 7, part: { year_from: expect.any(Number) } });

        await me.partLists.delete(list.id);
        listId = undefined;
        await expect(me.partLists.get(list.id)).rejects.toMatchObject({ status: 404 });
      });
    });

    /**
     * Works on its own Set List, deleted at the end. A list left behind by a
     * failed run is deleted by the next `yarn fixtures`, as its name starts
     * with "live-test-".
     */
    describe('set lists', () => {
      let listId: number | undefined;

      afterAll(async () => {
        if (listId !== undefined) await me.setLists.delete(listId);
      });

      it('creates, fills, updates and deletes a set list', async () => {
        const list = await me.setLists.create({ name: `live-test-${Date.now()}` });
        listId = list.id;
        expect(list).toMatchObject({ num_sets: 0, is_buildable: false });

        await expect(me.setLists.update(list.id, { is_buildable: true })).resolves.toMatchObject({
          is_buildable: true,
        });

        await expect(me.setLists.sets.add(list.id, { set_num: '10270-1' })).resolves.toEqual({
          set_num: '10270-1',
          quantity: 1,
          include_spares: false,
        });
        const batch = await me.setLists.sets.add(list.id, [
          { set_num: '10270-1' },
          { set_num: '21309-1', quantity: 2 },
        ]);
        expect(batch.map((set) => set.set_num)).toEqual(['21309-1']);

        await expect(
          me.setLists.sets.update(list.id, '21309-1', { quantity: 1 }),
        ).resolves.toMatchObject({ quantity: 1 });
        await me.setLists.sets.remove(list.id, '10270-1');

        const sets = await me.setLists.sets.list(list.id);
        expect(sets.results.map(({ set }) => set.set_num)).toEqual(['21309-1']);

        await me.setLists.delete(list.id);
        listId = undefined;
        await expect(me.setLists.get(list.id)).rejects.toMatchObject({ status: 404 });
      });
    });
  });
});
