import { db } from "@/src/lib/firebase";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { toPlainObject } from "@/src/lib/firestore/utils";
import { Todo, TodoStep, Group } from "@/src/lib/firestore/types";
import {
  RecurrenceConfig,
  RecurrenceTargetRange,
  generateRecurrenceDates,
  generateRecurrenceId,
  getDaysDiff,
  shiftDateString,
} from "@/src/lib/recurrence";

export async function getGroups(type: "todo" | "wishlist"): Promise<Group[]> {
  const groupsRef = collection(db, "groups");
  const q = query(groupsRef, where("type", "==", type));
  const snap = await getDocs(q);
  return snap.docs.map(doc => toPlainObject(doc) as Group);
}

export async function addTodo(data: Partial<Todo>) {
  const todosRef = collection(db, "todos");
  return await addDoc(todosRef, {
    ...data,
    isCompleted: data.isCompleted ?? false,
    steps: data.steps ?? [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function getTodosByRecurrenceId(recurrenceId: string): Promise<Todo[]> {
  const todosRef = collection(db, "todos");
  const q = query(todosRef, where("recurrenceId", "==", recurrenceId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => toPlainObject(d) as Todo);
}

/**
 * 繰り返し設定に基づいて複数のTODOを一括作成する
 */
export async function createRecurringTodos(
  baseData: {
    title: string;
    groupId: string;
    type: "personal" | "couple";
    isPrivate: boolean;
    uid: string;
    date: string;
    dateMode: "due" | "on";
    steps: TodoStep[];
  },
  recurrenceConfig: RecurrenceConfig
): Promise<Todo[]> {
  const targetDates = generateRecurrenceDates(baseData.date, recurrenceConfig);
  const recurrenceId = generateRecurrenceId();
  const now = Date.now();

  const creations = targetDates.map(async (d, idx) => {
    const clonedSteps: TodoStep[] = (baseData.steps || []).map((s, sIdx) => ({
      ...s,
      id: `${now}_${idx}_${sIdx}_${Math.random().toString(36).slice(2, 6)}`,
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
    }));
    const itemPayload: Partial<Todo> = {
      title: baseData.title,
      groupId: baseData.groupId,
      type: baseData.type,
      isPrivate: baseData.isPrivate,
      uid: baseData.uid,
      date: d,
      dateMode: baseData.dateMode,
      steps: clonedSteps,
      isCompleted: false,
      isRecurring: true,
      recurrenceId,
    };
    const docRef = await addTodo(itemPayload);
    return {
      id: docRef.id,
      title: baseData.title,
      groupId: baseData.groupId,
      type: baseData.type,
      isPrivate: baseData.isPrivate,
      uid: baseData.uid,
      date: d,
      dateMode: baseData.dateMode,
      steps: clonedSteps,
      isCompleted: false,
      isRecurring: true,
      recurrenceId,
      createdAt: now,
      updatedAt: now,
    } as Todo;
  });

  return Promise.all(creations);
}

/**
 * 繰り返しTODO（単体変更または一括変更）を更新する
 */
export async function updateTodoWithRecurrence(
  editingTodo: Todo,
  data: {
    title: string;
    groupId: string;
    type: "personal" | "couple";
    isPrivate: boolean;
    uid: string;
    date: string;
    dateMode: "due" | "on";
    steps: TodoStep[];
    isCompleted: boolean;
  },
  targetRange?: RecurrenceTargetRange,
  knownTodos?: Todo[]
): Promise<{ id: string; updates: Partial<Todo> }[]> {
  if (editingTodo.isRecurring && targetRange === "only") {
    const singleUpdate: Partial<Todo> = {
      ...data,
      isRecurring: false,
      recurrenceId: "",
    };
    await updateTodo(editingTodo.id, singleUpdate);
    return [{ id: editingTodo.id, updates: singleUpdate }];
  }

  if (editingTodo.isRecurring && targetRange === "all" && editingTodo.recurrenceId) {
    const matchedLocal = (knownTodos || []).filter(
      (t) => t.recurrenceId === editingTodo.recurrenceId
    );
    const recurringTodos =
      matchedLocal.length > 0
        ? matchedLocal
        : await getTodosByRecurrenceId(editingTodo.recurrenceId);

    const diffDays =
      editingTodo.date && data.date ? getDaysDiff(editingTodo.date, data.date) : 0;

    return Promise.all(
      recurringTodos.map(async (t) => {
        const nextDate = !data.date
          ? ""
          : t.date
            ? shiftDateString(t.date, diffDays)
            : data.date;
        const updates: Partial<Todo> = {
          title: data.title,
          groupId: data.groupId,
          type: data.type,
          isPrivate: data.isPrivate,
          uid: data.uid,
          date: nextDate,
          dateMode: data.dateMode,
          steps: data.steps,
          // 編集対象本人のみ完了状態を反映し、他の繰り返しTODOの完了状態は維持する
          isCompleted: t.id === editingTodo.id ? data.isCompleted : t.isCompleted,
        };
        await updateTodo(t.id, updates);
        return { id: t.id, updates };
      })
    );
  }

  await updateTodo(editingTodo.id, data);
  return [{ id: editingTodo.id, updates: data }];
}

/**
 * 繰り返しTODO（単体削除または一括削除）を削除する
 */
export async function deleteTodoWithRecurrence(
  todoId: string,
  recurrenceId?: string,
  targetRange?: RecurrenceTargetRange,
  knownTodos?: Todo[]
): Promise<string[]> {
  if (targetRange === "all" && recurrenceId) {
    const matchedLocal = (knownTodos || []).filter(
      (t) => t.recurrenceId === recurrenceId
    );
    const recurringTodos =
      matchedLocal.length > 0
        ? matchedLocal
        : await getTodosByRecurrenceId(recurrenceId);

    await Promise.all(recurringTodos.map((t) => deleteTodo(t.id)));
    return recurringTodos.map((t) => t.id);
  }

  await deleteTodo(todoId);
  return [todoId];
}

export async function updateTodo(id: string, data: Partial<Todo>) {
  const todoRef = doc(db, "todos", id);
  return await updateDoc(todoRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTodo(id: string) {
  const todoRef = doc(db, "todos", id);
  return await deleteDoc(todoRef);
}

export async function addTodoStep(todoId: string, title: string): Promise<TodoStep | undefined> {
  const trimmed = title.trim();
  if (!trimmed) return;

  const todoRef = doc(db, "todos", todoId);
  const snap = await getDoc(todoRef);
  if (!snap.exists()) return;

  const todoData = snap.data() as Partial<Todo>;
  const currentSteps = Array.isArray(todoData.steps) ? (todoData.steps as TodoStep[]) : [];
  const now = Date.now();
  const id = `${now}_${Math.random().toString(36).slice(2, 10)}`;
  const newStep: TodoStep = { id, title: trimmed, isCompleted: false, createdAt: now, updatedAt: now };
  const nextSteps: TodoStep[] = [...currentSteps, newStep];

  await updateDoc(todoRef, {
    steps: nextSteps,
    updatedAt: serverTimestamp(),
  });
  return newStep;
}

export async function toggleTodoStep(todoId: string, stepId: string) {
  const todoRef = doc(db, "todos", todoId);
  const snap = await getDoc(todoRef);
  if (!snap.exists()) return;

  const todoData = snap.data() as Partial<Todo>;
  const currentSteps = Array.isArray(todoData.steps) ? todoData.steps : [];
  const now = Date.now();
  const nextSteps = currentSteps.map((s) =>
    s.id === stepId ? { ...s, isCompleted: !s.isCompleted, updatedAt: now } : s,
  );

  return await updateDoc(todoRef, {
    steps: nextSteps,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteTodoStep(todoId: string, stepId: string) {
  const todoRef = doc(db, "todos", todoId);
  const snap = await getDoc(todoRef);
  if (!snap.exists()) return;

  const todoData = snap.data() as Partial<Todo>;
  const currentSteps = Array.isArray(todoData.steps) ? todoData.steps : [];
  const nextSteps = currentSteps.filter((s) => s.id !== stepId);

  return await updateDoc(todoRef, {
    steps: nextSteps,
    updatedAt: serverTimestamp(),
  });
}

export async function addGroup(name: string, type: "todo" | "wishlist" | "anniversary", uid: string) {
  const groupsRef = collection(db, "groups");
  return await addDoc(groupsRef, {
    name,
    type,
    uid,
    createdAt: serverTimestamp(),
  });
}
