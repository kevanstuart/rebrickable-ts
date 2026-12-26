# rebrickable-client

A typed, zero-dependency TypeScript client for the [Rebrickable API v3](https://rebrickable.com/api/v3/docs/): LEGO sets, parts, minifigs, colors, themes and elements.

> **Unofficial.** This package is not affiliated with or endorsed by Rebrickable.

- Fully typed requests and responses, with models checked against real API responses
- Built-in rate limiting and automatic retries on `429 Too Many Requests`
- Async iteration over every page of a list
- No runtime dependencies; ships ESM, CommonJS and type definitions

## Install

```sh
npm install rebrickable-client
```

Requires Node.js 18 or later, or any runtime with a global `fetch`. You'll need a free Rebrickable API key, from your account settings under API.

## Quick start

```ts
import { Rebrickable } from 'rebrickable-client';

const rebrickable = new Rebrickable({ apiKey: 'your-api-key' });

const set = await rebrickable.sets.get('75034-1');
console.log(set.name, set.num_parts); // Death Star Troopers 100
```

## Resources

| Resource | Methods |
|---|---|
| `sets` | `list`, `listAll`, `get`, `alternates`, `minifigs`, `parts`, `subsets` |
| `minifigs` | `list`, `listAll`, `get`, `parts`, `sets` |
| `parts` | `list`, `listAll`, `get`, `colors`, `color`, `colorSets` |
| `colors` | `list`, `listAll`, `get` |
| `themes` | `list`, `listAll`, `get` |
| `partCategories` | `list`, `listAll`, `get` |
| `elements` | `get` |
| `badges` | `list`, `listAll`, `get` |

After `rebrickable.login()`:

| Resource | Methods |
|---|---|
| `me` | `profile`, `build`, `token` |
| `me.sets` | `list`, `listAll`, `get`, `add`, `update`, `remove`, `sync` |
| `me.setLists` | `list`, `listAll`, `get`, `create`, `update`, `delete` |
| `me.setLists.sets` | `list`, `get`, `add`, `update`, `remove` |
| `me.parts` | `list`, `listAll` |
| `me.partLists` | `list`, `listAll`, `get`, `create`, `update`, `delete` |
| `me.partLists.parts` | `list`, `get`, `add`, `update`, `remove` |
| `me.allParts` | `list`, `listAll` |
| `me.lostParts` | `list`, `listAll`, `add`, `remove` |
| `me.minifigs` | `list`, `listAll` |

Filters use the API's own parameter names, so the [Rebrickable docs](https://rebrickable.com/api/v3/docs/) apply directly:

```ts
const starWars = await rebrickable.sets.list({ theme_id: 158, min_year: 2020, ordering: '-year' });
const bricks = await rebrickable.parts.list({ part_nums: ['3001', '3002'] });
```

## Pagination

`list` returns one page, with the API's default of 100 results. `listAll` iterates over every result, fetching pages as needed with the maximum page size of 1000:

```ts
for await (const theme of rebrickable.themes.listAll()) {
  console.log(theme.id, theme.name);
}

// Node 22+: collect everything into an array
const colors = await Array.fromAsync(rebrickable.colors.listAll());
```

Pages are only fetched as you iterate, so `break` stops further requests.

## Part details

Lists and inventories return a basic `Part`. Pass `inc_part_details: true` to get the full `PartDetails` (years, prints, molds, alternates), and the result is typed to match:

```ts
const { results } = await rebrickable.sets.parts('75034-1', { inc_part_details: true });
console.log(results[0]?.part.year_from);
```

## User accounts

Calls about a user's own collection need that user's token as well as your API key. Log in once, then keep the token so you don't have to log in again:

```ts
const me = await rebrickable.login('username-or-email', 'password');
const profile = await me.profile();
const build = await me.build('75034-1'); // how much of a set they can build
console.log(`${build.pct_owned.toFixed(0)}% owned`);

// Later, without the password
const sameUser = rebrickable.user(savedToken); // savedToken = me.token
```

Treat the token like a password. It isn't shown by `console.log` or `JSON.stringify`, and it's replaced with `:user_token` in error URLs. A saved token can stop working, for example after the user logs out of the Rebrickable website; requests then fail with a 404, and `login()` gets a new token.

### Sets and Set Lists

A user's sets live in Set Lists. `me.sets` works across the whole collection, and `me.setLists.sets` works inside one list:

```ts
const { results } = await me.sets.list({ theme_id: 158 });

const wishlist = await me.setLists.create({ name: 'Wishlist' });
await me.setLists.sets.add(wishlist.id, { set_num: '75034-1' });
await me.setLists.sets.add(wishlist.id, [{ set_num: '8043-1' }, { set_num: '10270-1', quantity: 2 }]);
await me.setLists.sets.update(wishlist.id, '10270-1', { quantity: 1 });
```

Adding one set rejects if it can't be added. Adding several resolves with only the sets that were added; sets already there are skipped.

`me.sets.sync(sets)` **replaces the whole collection**: any set not in the list is removed. It needs a Default Set List for Imports in the user's Rebrickable settings.

### Parts and Part Lists

Part Lists hold loose parts, identified by part number and color:

```ts
const spares = await me.partLists.create({ name: 'Spares' });
await me.partLists.parts.add(spares.id, { part_num: '3001', color_id: 4, quantity: 10 });
await me.partLists.parts.update(spares.id, '3001', 4, { quantity: 7 });

const { results } = await me.partLists.parts.list(spares.id, { inc_part_details: true });
```

`me.parts` lists the parts in every Part List. `me.allParts` adds the parts of the user's sets; Rebrickable warns it's expensive to calculate, so call it sparingly. Neither accepts `inc_part_details`: Rebrickable fails those requests, so ask a single Part List for details instead.

### Lost parts and minifigs

A lost part is a line from a set's inventory, identified by its `inv_part_id`. Build matches then count it as missing:

```ts
const { results } = await rebrickable.sets.parts('75034-1');
const lost = await me.lostParts.add({ inv_part_id: results[0].inv_part_id, lost_quantity: 1 });

// Found it again
await me.lostParts.remove(lost.lost_part_id);
```

Rebrickable doesn't check that the user owns the set the part comes from.

`me.minifigs` lists the minifigs in the user's sets. It's read-only, because Rebrickable works them out from the sets.

## Errors

A failed request throws a `RebrickableError` with the HTTP status and Rebrickable's error detail:

```ts
import { RebrickableError } from 'rebrickable-client';

try {
  await rebrickable.sets.get('111-111');
} catch (error) {
  if (error instanceof RebrickableError && error.status === 404) {
    console.log('No such set:', error.detail);
  }
}
```

Invalid input is rejected before any request is sent: an empty ID, a `page_size` outside 1–1000, or a numeric ID filter that isn't a whole number.

## Rate limiting

Rebrickable allows about one request per second. Each client spaces its requests to match, and retries throttled requests after the delay Rebrickable asks for. Create **one** client and share it, so every request draws on the same budget:

```ts
const client = new Rebrickable({
  apiKey: 'your-api-key',
  minRequestInterval: 1000, // milliseconds between requests (default)
  maxRetries: 3, // retries after a 429 response (default); 0 turns retries off
});
```

Writes are retried too. That's safe because Rebrickable rejects a throttled request before acting on it, so a retried `add` can't add anything twice.

When the retries run out, the request rejects with a `RebrickableError` whose `status` is 429 and whose `retries` says how many were made:

```ts
try {
  await me.sets.add({ set_num: '75034-1' });
} catch (error) {
  if (error instanceof RebrickableError && error.status === 429) {
    console.log(`Still throttled after ${error.retries} retries; try again later.`);
  }
}
```

## Cancelling requests

Every method accepts an `AbortSignal`, which also cancels a request still waiting for its turn:

```ts
const controller = new AbortController();
setTimeout(() => controller.abort(), 5000);

const minifig = await rebrickable.minifigs.get('fig-010697', { signal: controller.signal });
```

## Custom fetch

Pass your own `fetch` to add logging, route through a proxy, or stub responses in tests:

```ts
const loggingFetch: typeof fetch = async (input, init) => {
  console.log('GET', String(input));
  return fetch(input, init);
};

const logged = new Rebrickable({ apiKey: 'your-api-key', fetch: loggingFetch });
```

## Types

Every model and input type is exported, for example `LegoSet`, `Part`, `PartDetails`, `Minifig` and `ListSetsInput`:

```ts
import type { LegoSet } from 'rebrickable-client';

const describe = (set: LegoSet) => `${set.name} (${set.year})`;
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
