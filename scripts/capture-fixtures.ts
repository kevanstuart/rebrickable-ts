/**
 * Captures real Rebrickable API responses as JSON fixtures, used to check the
 * models and as fake responses in unit tests.
 *
 * Usage: yarn fixtures   (reads REBRICKABLE_API_KEY from .env)
 *
 * Makes about 30 requests, one every 1.1 seconds. The API key is sent as a
 * header and never written to disk.
 *
 * With REBRICKABLE_USERNAME and REBRICKABLE_PASSWORD also set, it logs in and
 * captures user endpoints too. Use a throwaway test account: these fixtures are
 * committed. The user token is replaced with `:user_token`, and `sanitize`
 * replaces personal fields with placeholders before anything is saved.
 */
import { mkdir, writeFile } from 'node:fs/promises';

const BASE_URL = 'https://rebrickable.com/api/v3';
const OUT_DIR = new URL('../src/__tests__/fixtures/', import.meta.url);
const REQUEST_INTERVAL = 1100;

/** Fixture name → request path. Small page sizes keep the fixtures readable. */
const CAPTURES: Record<string, string> = {
  'badges.list': '/users/badges/?page_size=3',
  'badges.get': '/users/badges/1/',

  'colors.list': '/lego/colors/?page_size=3',
  'colors.get': '/lego/colors/4/',

  'elements.get': '/lego/elements/4244370/',

  'minifigs.list': '/lego/minifigs/?page_size=3&in_theme_id=158',
  'minifigs.get': '/lego/minifigs/fig-010697/',
  'minifigs.parts': '/lego/minifigs/fig-010697/parts/?page_size=3',
  'minifigs.parts.details': '/lego/minifigs/fig-010697/parts/?page_size=3&inc_part_details=1',
  'minifigs.sets': '/lego/minifigs/fig-010697/sets/?page_size=3',

  'part-categories.list': '/lego/part_categories/?page_size=3',
  'part-categories.get': '/lego/part_categories/11/',

  'parts.list': '/lego/parts/?page_size=3&part_cat_id=11',
  'parts.list.details': '/lego/parts/?page_size=3&part_cat_id=11&inc_part_details=1',
  'parts.get': '/lego/parts/3001/',
  'parts.get.printed': '/lego/parts/3005pr0025/',
  'parts.colors': '/lego/parts/3001/colors/?page_size=3',
  'parts.color': '/lego/parts/3001/colors/4/',
  'parts.color-sets': '/lego/parts/3001/colors/4/sets/?page_size=3',

  'sets.list': '/lego/sets/?page_size=3&theme_id=158',
  'sets.get': '/lego/sets/75034-1/',
  'sets.alternates': '/lego/sets/30386-1/alternates/?page_size=3',
  'sets.minifigs': '/lego/sets/75034-1/minifigs/?page_size=3',
  'sets.parts': '/lego/sets/75034-1/parts/?page_size=3',
  'sets.parts.details': '/lego/sets/75034-1/parts/?page_size=3&inc_part_details=1',

  'themes.list': '/lego/themes/?page_size=3',
  'themes.get': '/lego/themes/158/',

  'errors.not-found': '/lego/sets/111-111/',
};

/** Fixture name → user request path; `:user_token` and `:list_id` are filled in after logging in */
const USER_CAPTURES: Record<string, string> = {
  'users.profile': '/users/:user_token/profile/',
  'users.build': '/users/:user_token/build/75034-1/',
  'users.sets': '/users/:user_token/sets/?page_size=3',
  'users.set': '/users/:user_token/sets/8043-1/',
  'users.setlists': '/users/:user_token/setlists/',
  'users.setlist': '/users/:user_token/setlists/:list_id/',
  'users.setlist-sets': '/users/:user_token/setlists/:list_id/sets/?page_size=3',
  'users.setlist-set': '/users/:user_token/setlists/:list_id/sets/75034-1/',
};

/**
 * The test account's "Fixtures" Set List is kept holding exactly these sets,
 * so user fixtures come out the same from any machine or a fresh account.
 */
const FIXTURE_LIST = 'Fixtures';
const FIXTURE_SETS = [
  { set_num: '75034-1', quantity: 1 },
  { set_num: '8043-1', quantity: 1 },
  { set_num: '30386-1', quantity: 2 },
];

/** Fixture name → user part request path, captured from the "Fixtures" Part List */
const USER_PART_CAPTURES: Record<string, string> = {
  'users.partlists': '/users/:user_token/partlists/',
  'users.partlist': '/users/:user_token/partlists/:list_id/',
  'users.partlist-parts': '/users/:user_token/partlists/:list_id/parts/?page_size=3',
  'users.partlist-parts.details':
    '/users/:user_token/partlists/:list_id/parts/?page_size=1&inc_part_details=1',
  'users.partlist-part': '/users/:user_token/partlists/:list_id/parts/3001/4/',
  'users.parts': '/users/:user_token/parts/?page_size=3',
  // users/parts with inc_part_details always fails with a 502, so it isn't captured
  'users.allparts': '/users/:user_token/allparts/?page_size=3',
};

/** The test account's "Fixtures" Part List is kept holding exactly these parts */
const FIXTURE_PARTS = [
  { part_num: '3001', color_id: 4, quantity: 10 },
  { part_num: '3002', color_id: 1, quantity: 20 },
  { part_num: '3003', color_id: 15, quantity: 5 },
];

/** Fixture name → user request path for lost parts and minifigs */
const USER_LOST_CAPTURES: Record<string, string> = {
  'users.lost-parts': '/users/:user_token/lost_parts/',
  'users.minifigs': '/users/:user_token/minifigs/?page_size=3',
};

/** The test account keeps one lost part: the first inventory line of this set, from FIXTURE_SETS */
const FIXTURE_LOST_SET = '75034-1';

/** Set and Part Lists the live tests create; any left behind by a failed run are deleted */
const LIVE_TEST_LIST_PREFIX = 'live-test-';

/** Personal fields replaced before saving, with reserved example values */
const PLACEHOLDERS: Record<string, string> = {
  email: 'user@example.com',
  last_ip: '192.0.2.1',
};

/** Sets that should contain other sets; the first non-empty one is saved as `sets.subsets`. */
const SUBSET_CANDIDATES = ['65771-1', '66708-1', '66456-1', 'K7140-1', '5004406-1'];

const apiKey = process.env.REBRICKABLE_API_KEY;
if (!apiKey) {
  console.error('REBRICKABLE_API_KEY is not set. Copy .env.example to .env and add your key.');
  process.exit(1);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Body = Record<string, string | number | boolean> | readonly object[];

const request = async (
  path: string,
  method = 'GET',
  body?: Body,
): Promise<{ status: number; body: unknown }> => {
  await sleep(REQUEST_INTERVAL);
  const json = Array.isArray(body);
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      Authorization: `key ${apiKey}`,
      ...(body && {
        'Content-Type': json ? 'application/json' : 'application/x-www-form-urlencoded',
      }),
    },
    ...(body && {
      body: json
        ? JSON.stringify(body)
        : new URLSearchParams(
            Object.entries(body).map(([key, value]): [string, string] => [key, String(value)]),
          ).toString(),
    }),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

/** Replaces personal fields at any depth, and the user token anywhere it appears */
const sanitize = (value: unknown, token: string): unknown => {
  if (typeof value === 'string') return value.replaceAll(token, ':user_token');
  if (Array.isArray(value)) return value.map((item) => sanitize(item, token));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        key in PLACEHOLDERS && item !== null ? PLACEHOLDERS[key] : sanitize(item, token),
      ]),
    );
  }
  return value;
};

const save = async (name: string, path: string, status: number, body: unknown) => {
  const fixture = { request: path, status, captured: new Date().toISOString(), body };
  await writeFile(new URL(`${name}.json`, OUT_DIR), `${JSON.stringify(fixture, null, 2)}\n`);
};

await mkdir(OUT_DIR, { recursive: true });
const failures: string[] = [];

for (const [name, path] of Object.entries(CAPTURES)) {
  const { status, body } = await request(path);
  const expected = name === 'errors.not-found' ? status === 404 : status === 200;

  // Never overwrite a good fixture with an unexpected response
  if (expected) await save(name, path, status, body);
  console.log(`${expected ? 'ok  ' : 'FAIL'} ${status} ${name}`);
  if (!expected) failures.push(`${name} (${status})`);
}

let subsetsFound = false;
for (const setNum of SUBSET_CANDIDATES) {
  const path = `/lego/sets/${setNum}/sets/?page_size=3`;
  const { status, body } = await request(path);
  const count = (body as { count?: number } | null)?.count ?? 0;

  if (status === 200 && count > 0) {
    await save('sets.subsets', path, status, body);
    console.log(`ok   ${status} sets.subsets (${setNum})`);
    subsetsFound = true;
    break;
  }
}
if (!subsetsFound) failures.push('sets.subsets (no candidate set contained other sets)');

const { REBRICKABLE_USERNAME: username, REBRICKABLE_PASSWORD: password } = process.env;

if (username && password) {
  const invalid = await request('/users/_token/', 'POST', {
    username,
    password: 'not-the-password',
  });
  if (invalid.status === 403) {
    await save('errors.invalid-credentials', '/users/_token/', 403, invalid.body);
  } else {
    failures.push(`errors.invalid-credentials (${invalid.status})`);
  }

  const login = await request('/users/_token/', 'POST', { username, password });
  const token = (login.body as { user_token?: string } | null)?.user_token;

  if (token) {
    const user = `/users/${token}`;
    /** Saves a user response with the token and personal fields replaced */
    const saveUser = (name: string, path: string, status: number, body: unknown) =>
      save(name, sanitize(path, token) as string, status, sanitize(body, token));
    const check = (name: string, status: number, expected: number) => {
      const ok = status === expected;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${status} ${name}`);
      if (!ok) failures.push(`${name} (${status})`);
      return ok;
    };

    // Seed: one "Fixtures" list holding exactly FIXTURE_SETS, and no stray live-test lists
    type SetListsBody = { results: { id: number; name: string }[] };
    type ListSetsBody = { results: { quantity: number; set: { set_num: string } }[] };
    const lists = ((await request(`${user}/setlists/?page_size=1000`)).body as SetListsBody)
      .results;

    for (const stray of lists.filter((list) => list.name.startsWith(LIVE_TEST_LIST_PREFIX))) {
      await request(`${user}/setlists/${stray.id}/`, 'DELETE');
      console.log(`seed     deleted leftover list ${stray.name}`);
    }

    let listId = lists.find((list) => list.name === FIXTURE_LIST)?.id;
    if (listId === undefined) {
      const created = await request(`${user}/setlists/`, 'POST', { name: FIXTURE_LIST });
      listId = (created.body as { id: number }).id;
      console.log(`seed     created list ${FIXTURE_LIST}`);
    }
    const list = `${user}/setlists/${listId}`;

    const current = ((await request(`${list}/sets/?page_size=1000`)).body as ListSetsBody).results;
    for (const { set, quantity } of current) {
      const wanted = FIXTURE_SETS.find((fixture) => fixture.set_num === set.set_num);
      if (!wanted) {
        await request(`${list}/sets/${set.set_num}/`, 'DELETE');
        console.log(`seed     removed ${set.set_num}`);
      } else if (wanted.quantity !== quantity) {
        await request(`${list}/sets/${set.set_num}/`, 'PATCH', { quantity: wanted.quantity });
        console.log(`seed     set ${set.set_num} quantity to ${wanted.quantity}`);
      }
    }
    const missing = FIXTURE_SETS.filter(
      (wanted) => !current.some(({ set }) => set.set_num === wanted.set_num),
    );
    if (missing.length > 0) {
      await request(`${list}/sets/`, 'POST', missing);
      console.log(`seed     added ${missing.map((fixture) => fixture.set_num).join(', ')}`);
    }

    // Reads
    for (const [name, template] of Object.entries(USER_CAPTURES)) {
      const path = template.replace('/users/:user_token', user).replace(':list_id', String(listId));
      const { status, body } = await request(path);
      if (check(name, status, 200)) await saveUser(name, path, status, body);
    }

    // Writes, on a temporary list that is deleted at the end
    const temp = await request(`${user}/setlists/`, 'POST', {
      name: `${LIVE_TEST_LIST_PREFIX}fixtures`,
    });
    const tempId = (temp.body as { id?: number } | null)?.id;
    if (check('users.setlist.created', temp.status, 201) && tempId !== undefined) {
      await saveUser('users.setlist.created', `${user}/setlists/`, temp.status, temp.body);
      const tempList = `${user}/setlists/${tempId}`;

      const writes: [name: string, path: string, method: string, body: Body, status: number][] = [
        [
          'users.setlist.updated',
          `${tempList}/`,
          'PATCH',
          { name: `${LIVE_TEST_LIST_PREFIX}renamed` },
          200,
        ],
        ['users.setlist-set.added', `${tempList}/sets/`, 'POST', { set_num: '10270-1' }, 201],
        [
          'users.setlist-sets.added',
          `${tempList}/sets/`,
          'POST',
          [{ set_num: '10270-1' }, { set_num: '21309-1', quantity: 2 }],
          201,
        ],
        ['users.setlist-set.updated', `${tempList}/sets/10270-1/`, 'PATCH', { quantity: 3 }, 200],
        ['errors.set-already-in-list', `${tempList}/sets/`, 'POST', { set_num: '10270-1' }, 400],
      ];
      for (const [name, path, method, body, status] of writes) {
        const response = await request(path, method, body);
        if (check(name, response.status, status)) {
          await saveUser(name, path, response.status, response.body);
        }
      }

      const deleted = await request(`${tempList}/`, 'DELETE');
      check('delete temporary list', deleted.status, 204);
    }

    // Setting a fixture set's quantity to its current value changes nothing
    const setUpdate = `${user}/sets/8043-1/`;
    const updated = await request(setUpdate, 'PUT', { quantity: 1 });
    if (check('users.set.updated', updated.status, 200)) {
      await saveUser('users.set.updated', setUpdate, updated.status, updated.body);
    }

    // Part lists: seed a "Fixtures" Part List holding exactly FIXTURE_PARTS
    type PartListsBody = { results: { id: number; name: string }[] };
    type ListPartsBody = {
      results: { quantity: number; part: { part_num: string }; color: { id: number } }[];
    };
    const partLists = ((await request(`${user}/partlists/?page_size=1000`)).body as PartListsBody)
      .results;

    for (const stray of partLists.filter((l) => l.name.startsWith(LIVE_TEST_LIST_PREFIX))) {
      await request(`${user}/partlists/${stray.id}/`, 'DELETE');
      console.log(`seed     deleted leftover part list ${stray.name}`);
    }

    let partListId = partLists.find((l) => l.name === FIXTURE_LIST)?.id;
    if (partListId === undefined) {
      const created = await request(`${user}/partlists/`, 'POST', { name: FIXTURE_LIST });
      partListId = (created.body as { id: number }).id;
      console.log(`seed     created part list ${FIXTURE_LIST}`);
    }
    const partList = `${user}/partlists/${partListId}`;
    const samePart = (
      a: { part_num: string; color_id: number },
      partNum: string,
      colorId: number,
    ) => a.part_num === partNum && a.color_id === colorId;

    const currentParts = (
      (await request(`${partList}/parts/?page_size=1000`)).body as ListPartsBody
    ).results;
    for (const { part, color, quantity } of currentParts) {
      const detail = `${partList}/parts/${part.part_num}/${color.id}/`;
      const wanted = FIXTURE_PARTS.find((p) => samePart(p, part.part_num, color.id));
      if (!wanted) {
        await request(detail, 'DELETE');
        console.log(`seed     removed part ${part.part_num}/${color.id}`);
      } else if (wanted.quantity !== quantity) {
        await request(detail, 'PUT', { quantity: wanted.quantity });
        console.log(
          `seed     set part ${part.part_num}/${color.id} quantity to ${wanted.quantity}`,
        );
      }
    }
    const missingParts = FIXTURE_PARTS.filter(
      (wanted) =>
        !currentParts.some(({ part, color }) => samePart(wanted, part.part_num, color.id)),
    );
    if (missingParts.length > 0) {
      await request(`${partList}/parts/`, 'POST', missingParts);
      console.log(`seed     added parts ${missingParts.map((p) => p.part_num).join(', ')}`);
    }

    for (const [name, template] of Object.entries(USER_PART_CAPTURES)) {
      const path = template
        .replace('/users/:user_token', user)
        .replace(':list_id', String(partListId));
      const { status, body } = await request(path);
      if (check(name, status, 200)) await saveUser(name, path, status, body);
    }

    const tempParts = await request(`${user}/partlists/`, 'POST', {
      name: `${LIVE_TEST_LIST_PREFIX}fixtures`,
    });
    const tempPartsId = (tempParts.body as { id?: number } | null)?.id;
    if (check('users.partlist.created', tempParts.status, 201) && tempPartsId !== undefined) {
      await saveUser('users.partlist.created', `${user}/partlists/`, 201, tempParts.body);
      const tempPartList = `${user}/partlists/${tempPartsId}`;

      const writes: [name: string, path: string, method: string, body: Body, status: number][] = [
        [
          'users.partlist.updated',
          `${tempPartList}/`,
          'PATCH',
          { name: `${LIVE_TEST_LIST_PREFIX}renamed` },
          200,
        ],
        [
          'users.partlist-part.added',
          `${tempPartList}/parts/`,
          'POST',
          { part_num: '3001', color_id: 4, quantity: 10 },
          201,
        ],
        [
          'users.partlist-parts.added',
          `${tempPartList}/parts/`,
          'POST',
          [
            { part_num: '3001', color_id: 4, quantity: 5 },
            { part_num: '3002', color_id: 1, quantity: 20 },
          ],
          201,
        ],
        [
          'users.partlist-part.updated',
          `${tempPartList}/parts/3001/4/`,
          'PUT',
          { quantity: 7 },
          200,
        ],
        [
          'errors.part-already-in-list',
          `${tempPartList}/parts/`,
          'POST',
          { part_num: '3001', color_id: 4, quantity: 1 },
          400,
        ],
      ];
      for (const [name, path, method, body, status] of writes) {
        const response = await request(path, method, body);
        if (check(name, response.status, status)) {
          await saveUser(name, path, response.status, response.body);
        }
      }

      const deleted = await request(`${tempPartList}/`, 'DELETE');
      check('delete temporary part list', deleted.status, 204);
    }

    // Lost parts: keep exactly one, the first inventory line of FIXTURE_LOST_SET
    type InventoryBody = { results: { inv_part_id: number }[] };
    type LostPartsBody = {
      results: { lost_part_id: number; lost_quantity: number; inv_part: { inv_part_id: number } }[];
    };
    const inventory = (
      (await request(`/lego/sets/${FIXTURE_LOST_SET}/parts/?page_size=3`)).body as InventoryBody
    ).results.map((line) => line.inv_part_id);
    const [keptInvPart, firstWriteInvPart, secondWriteInvPart] = inventory;

    if (
      keptInvPart === undefined ||
      firstWriteInvPart === undefined ||
      secondWriteInvPart === undefined
    ) {
      failures.push(`lost parts (${FIXTURE_LOST_SET} has fewer than 3 inventory lines)`);
    } else {
      const lostParts = `${user}/lost_parts`;
      const listLost = async () =>
        ((await request(`${lostParts}/?page_size=1000`)).body as LostPartsBody).results;

      let keptFound = false;
      for (const lost of await listLost()) {
        if (lost.inv_part.inv_part_id === keptInvPart && lost.lost_quantity === 1 && !keptFound) {
          keptFound = true;
          continue;
        }
        await request(`${lostParts}/${lost.lost_part_id}/`, 'DELETE');
        console.log(`seed     removed lost part ${lost.lost_part_id}`);
      }
      if (!keptFound) {
        await request(`${lostParts}/`, 'POST', { inv_part_id: keptInvPart, lost_quantity: 1 });
        console.log(`seed     added lost part for inventory line ${keptInvPart}`);
      }

      for (const [name, template] of Object.entries(USER_LOST_CAPTURES)) {
        const path = template.replace('/users/:user_token', user);
        const { status, body } = await request(path);
        if (check(name, status, 200)) await saveUser(name, path, status, body);
      }

      const writes: [name: string, body: Body, status: number][] = [
        ['users.lost-part.added', { inv_part_id: firstWriteInvPart, lost_quantity: 1 }, 201],
        [
          'users.lost-parts.added',
          [
            { inv_part_id: firstWriteInvPart, lost_quantity: 1 },
            { inv_part_id: secondWriteInvPart, lost_quantity: 2 },
          ],
          201,
        ],
        ['errors.lost-part-exists', { inv_part_id: firstWriteInvPart }, 400],
      ];
      for (const [name, body, status] of writes) {
        const response = await request(`${lostParts}/`, 'POST', body);
        if (check(name, response.status, status)) {
          await saveUser(name, `${lostParts}/`, response.status, response.body);
        }
      }

      for (const lost of await listLost()) {
        if (lost.inv_part.inv_part_id !== keptInvPart) {
          await request(`${lostParts}/${lost.lost_part_id}/`, 'DELETE');
        }
      }
    }
  } else {
    failures.push(`login (${login.status}); check REBRICKABLE_USERNAME and REBRICKABLE_PASSWORD`);
  }
} else {
  console.log(
    'skip     users.* (set REBRICKABLE_USERNAME and REBRICKABLE_PASSWORD to capture them)',
  );
}

if (failures.length > 0) {
  console.error(`\n${failures.length} capture(s) need attention:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log(`\nSaved fixtures to ${OUT_DIR.pathname}`);
