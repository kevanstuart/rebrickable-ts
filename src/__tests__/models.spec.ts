import { describe, expect, it } from 'vitest';
import type {
  AddedUserPart,
  AddedUserSet,
  APIResourceList,
  Badge,
  BatchAddedLostPart,
  BatchAddedUserSet,
  CollectionPart,
  Color,
  Element,
  LegoSet,
  LostPart,
  Minifig,
  MinifigPart,
  MinifigSet,
  Part,
  PartCategory,
  PartColor,
  PartColorDetails,
  PartDetails,
  PartList,
  SetAlternate,
  SetBuild,
  SetInventoryItem,
  SetList,
  SetListSetQuantity,
  SetMinifig,
  SetPart,
  Theme,
  UserMinifig,
  UserPart,
  UserPartQuantity,
  UserProfile,
  UserSet,
  UserSetQuantity,
} from '../models';
import badgesGet from './fixtures/badges.get.json';
import badgesList from './fixtures/badges.list.json';
import colorsGet from './fixtures/colors.get.json';
import colorsList from './fixtures/colors.list.json';
import elementsGet from './fixtures/elements.get.json';
import minifigsGet from './fixtures/minifigs.get.json';
import minifigsList from './fixtures/minifigs.list.json';
import minifigsPartsDetails from './fixtures/minifigs.parts.details.json';
import minifigsParts from './fixtures/minifigs.parts.json';
import minifigsSets from './fixtures/minifigs.sets.json';
import partCategoriesGet from './fixtures/part-categories.get.json';
import partCategoriesList from './fixtures/part-categories.list.json';
import partsColor from './fixtures/parts.color.json';
import partsColorSets from './fixtures/parts.color-sets.json';
import partsColors from './fixtures/parts.colors.json';
import partsGet from './fixtures/parts.get.json';
import partsGetPrinted from './fixtures/parts.get.printed.json';
import partsListDetails from './fixtures/parts.list.details.json';
import partsList from './fixtures/parts.list.json';
import setsAlternates from './fixtures/sets.alternates.json';
import setsGet from './fixtures/sets.get.json';
import setsList from './fixtures/sets.list.json';
import setsMinifigs from './fixtures/sets.minifigs.json';
import setsPartsDetails from './fixtures/sets.parts.details.json';
import setsParts from './fixtures/sets.parts.json';
import setsSubsets from './fixtures/sets.subsets.json';
import themesGet from './fixtures/themes.get.json';
import themesList from './fixtures/themes.list.json';
import usersAllparts from './fixtures/users.allparts.json';
import usersBuild from './fixtures/users.build.json';
import usersLostPartAdded from './fixtures/users.lost-part.added.json';
import usersLostPartsAdded from './fixtures/users.lost-parts.added.json';
import usersLostParts from './fixtures/users.lost-parts.json';
import usersMinifigs from './fixtures/users.minifigs.json';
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
import usersProfile from './fixtures/users.profile.json';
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

/**
 * Checks that the models match real API responses captured by `yarn fixtures`.
 * The typed assignments are the real test: if a model claims a field the API
 * doesn't send, or types it differently, `yarn typecheck` fails.
 */
describe('models match captured API responses', () => {
  it('badges', () => {
    const checked: unknown[] = [
      badgesGet.body satisfies Badge,
      badgesList.body satisfies APIResourceList<Badge>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('colors', () => {
    const checked: unknown[] = [
      colorsGet.body satisfies Color,
      colorsList.body satisfies APIResourceList<Color>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('elements', () => {
    const checked: unknown[] = [elementsGet.body satisfies Element];

    expect(checked).not.toContain(undefined);
  });

  it('minifigs', () => {
    const checked: unknown[] = [
      minifigsList.body satisfies APIResourceList<Minifig>,
      minifigsGet.body satisfies Minifig,
      minifigsParts.body satisfies APIResourceList<MinifigPart>,
      minifigsPartsDetails.body satisfies APIResourceList<MinifigPart<PartDetails>>,
      minifigsSets.body satisfies APIResourceList<MinifigSet>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('part categories', () => {
    const checked: unknown[] = [
      partCategoriesGet.body satisfies PartCategory,
      partCategoriesList.body satisfies APIResourceList<PartCategory>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('parts', () => {
    const checked: unknown[] = [
      partsList.body satisfies APIResourceList<Part>,
      partsListDetails.body satisfies APIResourceList<PartDetails>,
      partsGet.body satisfies PartDetails,
      partsGetPrinted.body satisfies PartDetails,
      partsColors.body satisfies APIResourceList<PartColor>,
      partsColor.body satisfies PartColorDetails,
      partsColorSets.body satisfies APIResourceList<LegoSet>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('sets', () => {
    const checked: unknown[] = [
      setsGet.body satisfies LegoSet,
      setsList.body satisfies APIResourceList<LegoSet>,
      setsAlternates.body satisfies APIResourceList<SetAlternate>,
      setsMinifigs.body satisfies APIResourceList<SetMinifig>,
      setsParts.body satisfies APIResourceList<SetPart>,
      setsPartsDetails.body satisfies APIResourceList<SetPart<PartDetails>>,
      setsSubsets.body satisfies APIResourceList<SetInventoryItem>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('themes', () => {
    const checked: unknown[] = [
      themesGet.body satisfies Theme,
      themesList.body satisfies APIResourceList<Theme>,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('fixtures without details do not include the detail-only part fields', () => {
    const [line] = setsParts.body.results;

    expect(line?.part).not.toHaveProperty('year_from');
    expect(line?.part).not.toHaveProperty('print_of');
  });

  it('users', () => {
    const checked: unknown[] = [
      usersProfile.body satisfies UserProfile,
      usersBuild.body satisfies SetBuild,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('user sets and set lists', () => {
    const checked: unknown[] = [
      usersSets.body satisfies APIResourceList<UserSet>,
      usersSet.body satisfies UserSet,
      usersSetUpdated.body satisfies UserSetQuantity,
      usersSetlists.body satisfies APIResourceList<SetList>,
      usersSetlist.body satisfies SetList,
      usersSetlistCreated.body satisfies SetList,
      usersSetlistUpdated.body satisfies SetList,
      usersSetlistSets.body satisfies APIResourceList<UserSet>,
      usersSetlistSet.body satisfies UserSet,
      usersSetlistSetAdded.body satisfies AddedUserSet,
      usersSetlistSetsAdded.body satisfies BatchAddedUserSet[],
      usersSetlistSetUpdated.body satisfies SetListSetQuantity,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('user parts and part lists', () => {
    const checked: unknown[] = [
      usersParts.body satisfies APIResourceList<UserPart>,
      usersAllparts.body satisfies APIResourceList<CollectionPart>,
      usersPartlists.body satisfies APIResourceList<PartList>,
      usersPartlist.body satisfies PartList,
      usersPartlistCreated.body satisfies PartList,
      usersPartlistUpdated.body satisfies PartList,
      usersPartlistParts.body satisfies APIResourceList<UserPart>,
      usersPartlistPartsDetails.body satisfies APIResourceList<UserPart<PartDetails>>,
      usersPartlistPart.body satisfies UserPart,
      usersPartlistPartAdded.body satisfies AddedUserPart,
      usersPartlistPartsAdded.body satisfies AddedUserPart[],
      usersPartlistPartUpdated.body satisfies UserPartQuantity,
    ];

    expect(checked).not.toContain(undefined);
  });

  it('user lost parts and minifigs', () => {
    const checked: unknown[] = [
      usersLostParts.body satisfies APIResourceList<LostPart>,
      usersLostPartAdded.body satisfies LostPart,
      usersLostPartsAdded.body satisfies BatchAddedLostPart[],
      usersMinifigs.body satisfies APIResourceList<UserMinifig>,
    ];

    expect(checked).not.toContain(undefined);
  });
});
