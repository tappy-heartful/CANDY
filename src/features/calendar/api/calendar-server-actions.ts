"use server";

import { db } from "@/src/lib/firebase";
import { collection, query, getDocs, orderBy } from "firebase/firestore";
import { CalendarEvent } from "@/src/lib/firestore/types";
import { toPlainObject } from "@/src/lib/firestore/utils";
import { filterVisibleItems } from "@/src/lib/visibility";

export async function getEvents(currentUserId?: string) {
  const ref = collection(db, "events");
  const q = query(ref, orderBy("startDate", "asc"));
  const snap = await getDocs(q);

  const items = snap.docs.map(doc => toPlainObject(doc) as CalendarEvent);
  return filterVisibleItems(items, currentUserId ?? null);
}
