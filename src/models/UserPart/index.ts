import type { Color } from '../Color';
import type { OrderingParameters, PaginationParameters } from '../Common';
import type { Part } from '../Part';

/** One of the user's Part Lists, for loose parts not counted in their sets */
export interface PartList {
  id: number;
  name: string;
  /** Whether the list's parts count towards build matches */
  is_buildable: boolean;
  /** Rebrickable caches this count, so it can lag behind the list's real contents */
  num_parts: number;
}

/**
 * A part in one of the user's Part Lists. `part` is `PartDetails` when the
 * list is requested with `inc_part_details`.
 */
export interface UserPart<P extends Part = Part> {
  list_id: number;
  quantity: number;
  part: P;
  color: Color;
}

/** A part in the user's whole collection, from their Part Lists and the sets in their Set Lists */
export interface CollectionPart {
  quantity: number;
  part: Part;
  /** As `Color`, but `is_trans` can be `null` here */
  color: Omit<Color, 'is_trans'> & { is_trans: boolean | null };
}

/** A part as confirmed by an add, alone or in a batch */
export interface AddedUserPart {
  part_num: string;
  color_id: number;
  quantity: number;
}

/** Response from updating a part in a Part List */
export type UserPartQuantity = Pick<UserPart, 'quantity'>;

/** Filters shared by the user's parts and their whole collection */
export interface PartFilters {
  part_num?: string;
  part_cat_id?: number;
  color_id?: number;
}

/**
 * Rebrickable documents `inc_part_details` here, but every request with it
 * fails with a 502, so it's left out. Part Lists support it:
 * `me.partLists.parts.list(listId, { inc_part_details: true })`.
 */
export interface ListUserPartsInput extends PaginationParameters, OrderingParameters, PartFilters {
  search?: string;
}

export interface ListCollectionPartsInput extends PaginationParameters, PartFilters {}

export interface ListPartListsInput extends PaginationParameters {}

export interface CreatePartListInput {
  name: string;
  /** Whether the list's parts count towards build matches */
  is_buildable?: boolean;
}

/** Fields to change on a Part List; anything left out stays the same */
export type UpdatePartListInput = Partial<CreatePartListInput>;

export interface PartListPartsInput extends PaginationParameters, OrderingParameters {
  /** Return the full details for each part */
  inc_part_details?: boolean;
}

export interface AddUserPartInput {
  part_num: string;
  color_id: number;
  quantity: number;
}

export interface UpdateUserPartInput {
  quantity: number;
}
