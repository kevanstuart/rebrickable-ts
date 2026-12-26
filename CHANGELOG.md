# Changelog

All notable changes to this package are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-26

Adds the user account endpoints: log in, then read and change a user's sets, parts, lists and lost parts.

### Added

- `badges` resource with `list`, `listAll` and `get`, for the badges users can earn on Rebrickable.
- `login(username, password)` and `user(token)`, returning a user's account with `profile()` and `build(setNum)`.
- Error URLs show `:user_token` in place of a user's token.
- `me.sets` for the user's whole collection, with `list`, `listAll`, `get`, `add`, `update`, `remove` and `sync`.
- `me.setLists` with `list`, `listAll`, `get`, `create`, `update` and `delete`, and `me.setLists.sets` for the sets in one list.
- `me.partLists` with `list`, `listAll`, `get`, `create`, `update` and `delete`, and `me.partLists.parts` for the parts in one list, with optional part details.
- `me.parts` for the parts in every Part List, and `me.allParts` for every part the user owns, including the parts of their sets.
- `me.lostParts` with `list`, `listAll`, `add` and `remove`, and `me.minifigs` for the minifigs in the user's sets.
- `add` methods take one item or an array, sent as a form or as JSON as Rebrickable expects, and type the result to match.
- `RebrickableError.retries`, the number of retries made after `429` responses before giving up. The error message says so too, for example "failed with 429 after 3 retries".

### Changed

- `maxRetries` must be a whole number from 0, and the client throws a `RangeError` otherwise.
- Releases are published from GitHub Actions with npm provenance, which links each version to the commit it was built from.

## [0.1.0] - 2026-10-26

First release.

### Added

- `Rebrickable` client covering the public LEGO catalogue: `sets`, `minifigs`, `parts`, `colors`, `themes`, `partCategories` and `elements`.
- `list` for one page and `listAll` for async iteration over every page, using the maximum page size of 1000.
- Typed part details: `inc_part_details: true` returns `PartDetails`.
- Rate limiting to about one request per second, shared across every resource of a client, with automatic retries on `429` responses.
- `RebrickableError` with the HTTP status and Rebrickable's error detail.
- Local rejection of invalid input before any request: empty IDs, `page_size` outside 1–1000, and numeric ID filters that aren't whole numbers.
- Request cancelling with `AbortSignal`, and a custom `fetch` option.
- ESM, CommonJS and type definitions, with no runtime dependencies. Supports Node.js 18 and later.

[Unreleased]: https://github.com/kevanstuart/rebrickable-ts/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/kevanstuart/rebrickable-ts/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/kevanstuart/rebrickable-ts/releases/tag/v0.1.0
