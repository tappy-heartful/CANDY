export interface PrivateVisibleItem {
  uid?: string;
  isPrivate?: boolean;
}

/**
 * 自分専用フラグ (isPrivate) を考慮し、指定ユーザーに閲覧権限があるか判定する。
 * - isPrivate !== true (false または未設定): デフォルトとして双方に閲覧可能
 * - isPrivate === true: 作成者本人 (item.uid === currentUserId) のみ閲覧可能
 */
export function isVisibleToUser(
  item: PrivateVisibleItem,
  currentUserId?: string | null
): boolean {
  if (item.isPrivate !== true) return true;
  if (!currentUserId) return false;
  return item.uid === currentUserId;
}

/**
 * 配列から指定ユーザーに閲覧可能なアイテムのみを抽出する
 */
export function filterVisibleItems<T extends PrivateVisibleItem>(
  items: T[],
  currentUserId?: string | null
): T[] {
  return items.filter((item) => isVisibleToUser(item, currentUserId));
}
