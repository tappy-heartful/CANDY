import { db } from "@/src/lib/firebase";
import { collection, query, where, getDocs, orderBy, doc, getDoc } from "firebase/firestore";
import { Todo, Group } from "@/src/lib/firestore/types";
import { toPlainObject } from "@/src/lib/firestore/utils";
import { isVisibleToUser } from "@/src/lib/visibility";

/**
 * TODOリストを取得する
 * 自分が見れるもの：自分のTODO + 2人のTODO + 相手のTODO（ただし isPrivate: true の自分専用は本人のみ）
 */
export async function getTodos(uid: string) {
  const todosRef = collection(db, "todos");
  const q = query(todosRef, orderBy("createdAt", "desc"));
  const snap = await getDocs(q);

  const allTodos = snap.docs.map((doc) => toPlainObject(doc) as Todo);

  return allTodos.filter(
    (t) =>
      isVisibleToUser(t, uid) &&
      (t.uid === uid || t.type === "couple" || t.type === "personal")
  );
}

export async function getGroups(type: "todo" | "wishlist") {
  const groupsRef = collection(db, "groups");
  const q = query(groupsRef, where("type", "==", type));
  const snap = await getDocs(q);
  return snap.docs.map(doc => toPlainObject(doc) as Group);
}
