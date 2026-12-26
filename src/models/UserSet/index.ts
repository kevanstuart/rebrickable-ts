import type { OrderingParameters, PaginationParameters } from '../Common';
import type { LegoSet, ListSetsInput } from '../Set';

/** One of the user's Set Lists */
export interface SetList {
  id: number;
  name: string;
  /** Whether the list's sets count towards build matches */
  is_buildable: boolean;
  /** Rebrickable caches this count, so it can lag behind the list's real contents */
  num_sets: number;
}

/** A set in the user's collection, or in one of their Set Lists */
export interface UserSet {
  /** The Set List holding it. Merged across lists in `me.sets`, so only exact if the set is in one list */
  list_id: number;
  quantity: number;
  include_spares: boolean;
  set: LegoSet;
}

/** A set as confirmed by adding it on its own */
export interface AddedUserSet {
  set_num: string;
  quantity: number;
  include_spares: boolean;
}

/**
 * A set as confirmed by a batch add or a sync. Rebrickable echoes back only
 * the fields that were sent, so only `set_num` is certain.
 */
export type BatchAddedUserSet = Pick<AddedUserSet, 'set_num'> & Partial<AddedUserSet>;

/** Response from updating a set across the whole collection */
export type UserSetQuantity = Pick<UserSet, 'quantity'>;

/** Response from updating a set in one Set List */
export type SetListSetQuantity = Pick<UserSet, 'quantity' | 'include_spares'>;

export interface ListUserSetsInput extends ListSetsInput {
  set_num?: string;
}

export interface AddUserSetInput {
  set_num: string;
  /** @defaultValue 1 */
  quantity?: number;
  /** Whether the set's spare parts count as owned */
  include_spares?: boolean;
}

export interface UpdateUserSetInput {
  /** The new total across all Set Lists; `0` removes the set */
  quantity: number;
}

export interface ListSetListsInput extends PaginationParameters {}

export interface CreateSetListInput {
  name: string;
  /** Whether the list's sets count towards build matches */
  is_buildable?: boolean;
}

/** Fields to change on a Set List; anything left out stays the same */
export type UpdateSetListInput = Partial<CreateSetListInput>;

export interface SetListSetsInput extends PaginationParameters, OrderingParameters {}

/** Fields to change on a set in a Set List; anything left out stays the same */
export interface UpdateSetListSetInput {
  quantity?: number;
  include_spares?: boolean;
}
