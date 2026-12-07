"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Group, Todo, TodoStep, User as FirestoreUser } from "@/src/lib/firestore/types";
import {
  addTodo,
  addTodoStep,
  addGroup,
  toggleTodoStep,
  updateTodo,
  deleteTodoStep,
  createRecurringTodos,
  updateTodoWithRecurrence,
  deleteTodoWithRecurrence,
} from "@/src/features/todo/api/todo-client-service";
import { useAuth } from "@/src/contexts/AuthContext";
import { showDialog, showSpinner, hideSpinner, errorLog } from "@/src/lib/functions";
import { getPartnerData } from "@/src/features/user/api/user-client-service";
import { isVisibleToUser } from "@/src/lib/visibility";
import { RecurrenceTargetRange } from "@/src/lib/recurrence";
import styles from "./TodoList.module.css";
import TodoModal, { TodoModalSaveData } from "../components/TodoModal";
import BackToHome from "@/src/components/Common/BackToHome";

interface TodoListClientProps {
  initialTodos: Todo[];
  initialGroups: Group[];
}

export default function TodoListClient({ initialTodos, initialGroups }: TodoListClientProps) {
  const { user, userData } = useAuth();
  const [todos, setTodos] = useState(initialTodos);
  const [groups, setGroups] = useState(initialGroups);
  const [filterState, setFilterState] = useState({
    couple: true,
    me: true,
    partner: false,
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepInputs, setStepInputs] = useState<Record<string, string>>({});
  const [partnerData, setPartnerData] = useState<FirestoreUser | null>(null);
  const [sortMode, setSortMode] = useState<"group" | "date" | "createdAt_desc" | "createdAt_asc">("group");

  const searchParams = useSearchParams();
  const [defaultDate, setDefaultDate] = useState("");

  useEffect(() => {
    if (!user) return;
    getPartnerData(user.uid).then((p) => setPartnerData(p));
  }, [user]);

  useEffect(() => {
    const action = searchParams.get("action");
    const date = searchParams.get("date");
    if (action === "new") {
      setEditingTodo(null);
      if (date) {
        setDefaultDate(date);
      } else {
        setDefaultDate("");
      }
      setIsModalOpen(true);
    }
  }, [searchParams]);

  useEffect(() => {
    const scrollTo = searchParams.get("scrollTo");
    if (scrollTo) {
      setTimeout(() => {
        const el = document.getElementById(`todo-${scrollTo}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add(styles.highlighted);
          setTimeout(() => {
            el.classList.remove(styles.highlighted);
          }, 2000);
        }
      }, 500);
    }
  }, [searchParams]);

  const handleToggleComplete = async (todo: Todo) => {
    try {
      await updateTodo(todo.id, { isCompleted: !todo.isCompleted });
      setTodos(todos.map(t => t.id === todo.id ? { ...t, isCompleted: !t.isCompleted } : t));
    } catch (e) {
      errorLog("TODO完了トグル", e);
      showDialog("更新に失敗しました");
    }
  };

  const handleSaveTodo = async (
    data: TodoModalSaveData,
    targetRange?: RecurrenceTargetRange
  ) => {
    if (!data.title || !user) return;
    setIsSubmitting(true);
    showSpinner();
    try {
      if (editingTodo) {
        const nextIsCompleted =
          data.isCompleted !== undefined ? data.isCompleted : editingTodo.isCompleted;
        const results = await updateTodoWithRecurrence(
          editingTodo,
          {
            title: data.title,
            groupId: data.groupId,
            type: data.type,
            isPrivate: data.isPrivate,
            uid: data.uid,
            date: data.date || "",
            dateMode: data.dateMode || "due",
            steps: data.steps || [],
            isCompleted: nextIsCompleted,
          },
          targetRange,
          todos
        );
        const updateMap = new Map(results.map((r) => [r.id, r.updates]));
        setTodos((prev) =>
          prev.map((t) => {
            const updates = updateMap.get(t.id);
            return updates ? { ...t, ...updates } : t;
          })
        );
      } else if (data.isRecurring && data.recurrenceConfig && data.date) {
        const addedTodos = await createRecurringTodos(
          {
            title: data.title,
            groupId: data.groupId,
            type: data.type,
            isPrivate: data.isPrivate,
            uid: data.uid,
            date: data.date,
            dateMode: data.dateMode || "due",
            steps: data.steps || [],
          },
          data.recurrenceConfig
        );
        setTodos((prev) => [...addedTodos, ...prev]);
      } else {
        const docRef = await addTodo({
          title: data.title,
          type: data.type,
          isPrivate: data.isPrivate,
          uid: data.uid,
          groupId: data.groupId,
          dateMode: data.dateMode || "due",
          date: data.date || "",
          steps: data.steps || [],
        });
        const newTodo: Todo = {
          id: docRef.id,
          title: data.title,
          type: data.type,
          isPrivate: data.isPrivate,
          uid: data.uid,
          groupId: data.groupId,
          dateMode: data.dateMode || "due",
          date: data.date || "",
          isCompleted: false,
          steps: data.steps || [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        setTodos((prev) => [newTodo, ...prev]);
      }
      setIsModalOpen(false);
      setEditingTodo(null);
    } catch (e) {
      console.error("Failed to save todo:", e);
      errorLog("TODO保存", e);
      showDialog("保存に失敗しました");
    } finally {
      setIsSubmitting(false);
      hideSpinner();
    }
  };

  const handleCopyTodo = async () => {
    // 即時登録は行わず、新規作成モードとしてeditingTodoを解除（ダイアログは開いたまま）
    setEditingTodo(null);
  };

  const handleAddStep = async (todoId: string) => {
    const title = stepInputs[todoId] || "";
    if (!title.trim()) {
      showDialog("ステップの内容を入力してください", true);
      return;
    }
    showSpinner();
    try {
      const newStep = await addTodoStep(todoId, title);
      setStepInputs((prev) => ({ ...prev, [todoId]: "" }));
      setTodos((prev) =>
        prev.map((t) =>
          t.id === todoId
            ? {
                ...t,
                steps: newStep ? [...(t.steps || []), newStep] : t.steps,
              }
            : t,
        ),
      );
    } catch (e) {
      errorLog("TODOステップ追加", e);
      showDialog("追加に失敗しました");
    } finally {
      hideSpinner();
    }
  };

  const handleToggleStep = async (todoId: string, step: TodoStep) => {
    showSpinner();
    try {
      await toggleTodoStep(todoId, step.id);
      setTodos((prev) =>
        prev.map((t) =>
          t.id === todoId
            ? {
                ...t,
                steps: (t.steps || []).map((s) => (s.id === step.id ? { ...s, isCompleted: !s.isCompleted, updatedAt: Date.now() } : s)),
              }
            : t,
        ),
      );
    } catch (e) {
      errorLog("TODOステップトグル", e);
      showDialog("更新に失敗しました");
    } finally {
      hideSpinner();
    }
  };

  const handleDeleteTodo = async (
    todoId: string,
    targetRange?: RecurrenceTargetRange
  ) => {
    const targetTodo = todos.find((t) => t.id === todoId);
    if (!targetRange) {
      const msg = targetTodo?.isRecurring
        ? "この繰り返しTODO（この1件のみ）を削除しますか？\n※すべて一括削除する場合は編集画面の削除から行えます。"
        : "本当にこのTODOを削除しますか？";
      const confirmed = await showDialog(msg);
      if (!confirmed) return;
    }
    showSpinner();
    try {
      const deletedIds = await deleteTodoWithRecurrence(
        todoId,
        targetTodo?.recurrenceId,
        targetRange,
        todos
      );
      const deletedSet = new Set(deletedIds);
      setTodos((prev) => prev.filter((t) => !deletedSet.has(t.id)));
      setIsModalOpen(false);
      setEditingTodo(null);
    } catch (e) {
      errorLog("TODO削除", e);
      showDialog("削除に失敗しました");
    } finally {
      hideSpinner();
    }
  };

  const handleDeleteStep = async (todoId: string, stepId: string) => {
    showSpinner();
    try {
      await deleteTodoStep(todoId, stepId);
      setTodos((prev) =>
        prev.map((t) =>
          t.id === todoId
            ? {
                ...t,
                steps: (t.steps || []).filter((s) => s.id !== stepId),
              }
            : t,
        ),
      );
    } catch (e) {
      errorLog("TODOステップ削除", e);
      showDialog("ステップの削除に失敗しました");
    } finally {
      hideSpinner();
    }
  };

  const handleAddGroup = async () => {
    const name = await showDialog("新しいグループ名を入力してください", false, true) as string;
    if (!name || !user) return;
    try {
      const docRef = await addGroup(name, "todo", user.uid);
      const newGroup = {
        id: docRef.id,
        name,
        type: "todo" as const,
        uid: user.uid,
        createdAt: Date.now(),
      };
      setGroups((prev) => [...prev, newGroup]);
    } catch (e) {
      errorLog("TODOグループ追加", e);
      showDialog("グループ追加に失敗しました");
    }
  };

  const visibleTodos = useMemo(() => {
    if (!user) return [];
    return todos.filter((t) => {
      if (!isVisibleToUser(t, user.uid)) return false;
      if (t.type === "couple") return filterState.couple;
      const isMe = t.uid === user.uid;
      if (isMe) return filterState.me;
      return filterState.partner;
    });
  }, [todos, filterState, user]);

  const groupNameById = useMemo(() => {
    const map = new Map<string, string>();
    groups.forEach((g) => map.set(g.id, g.name));
    map.set("", "未分類");
    return map;
  }, [groups]);

  const groupOrder = useMemo(() => {
    return [...groups.map((g) => g.id), ""];
  }, [groups]);

  const myLabel = userData?.nickname || "自分";
  const partnerLabel = partnerData?.nickname || "相手";

  const toggleFilter = (key: "couple" | "me" | "partner") => {
    const next = { ...filterState, [key]: !filterState[key] };
    if (!next.couple && !next.me && !next.partner) {
      showDialog("いずれかを選択してください", true);
      return;
    }
    setFilterState(next);
  };

  const renderTodoItems = (list: Todo[]) => {
    return list.map((todo) => (
      <div key={todo.id} id={`todo-${todo.id}`} className={`${styles.todoItem} ${todo.isCompleted ? styles.completed : ""}`}>
        <div className={styles.todoTop}>
          <input
            type="checkbox"
            className={styles.todoCheckbox}
            checked={todo.isCompleted}
            onChange={() => handleToggleComplete(todo)}
          />
          <div className={styles.todoInfo}>
            <div className={styles.todoTitle}>
              <span
                className={`${styles.badge} ${
                  todo.type === "couple"
                    ? styles.badgeCouple
                    : todo.uid === user?.uid
                      ? styles.badgeMe
                      : styles.badgePartner
                }`}
              >
                {todo.type === "couple" ? "2人" : todo.uid === user?.uid ? myLabel : partnerLabel}
              </span>
              {todo.isPrivate && (
                <span className={styles.badgePrivate} title="パートナーには表示されません">
                  <i className="fa-solid fa-lock"></i> 自分専用
                </span>
              )}
              <span className={todo.isCompleted ? styles.titleCompleted : ""}>
                {todo.title}
              </span>
            </div>
            <div className={styles.todoMeta}>
              {todo.date && (
                <span className={styles.dateText}>
                  <i className="fa-regular fa-calendar" style={{marginRight: "4px"}}></i>
                  {todo.date.replace(/-/g, '/')} {todo.dateMode === 'on' ? 'に' : 'まで'}
                </span>
              )}
              {todo.isRecurring && (
                <span className={styles.badgeRecurring} title="繰り返しTODO">
                  <i className="fa-solid fa-repeat"></i> 繰り返し
                </span>
              )}
            </div>
          </div>
          <div className={styles.todoActions}>
            <button
              className={styles.editTodoBtn}
              onClick={() => {
                setEditingTodo(todo);
                setIsModalOpen(true);
              }}
              title="TODOを編集"
            >
              <i className="fa-solid fa-pen"></i>
            </button>
            <button
              className={styles.deleteTodoBtn}
              onClick={() => handleDeleteTodo(todo.id)}
              title="TODOを削除"
            >
              <i className="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>

        <div className={styles.steps}>
          {(todo.steps || []).length > 0 && (
            <div className={styles.stepsList}>
              {(todo.steps || []).map((step) => (
                <div key={step.id} className={`${styles.stepItem} ${step.isCompleted ? styles.completed : ""}`}>
                  <input
                    type="checkbox"
                    className={styles.stepCheckbox}
                    checked={step.isCompleted}
                    onChange={() => handleToggleStep(todo.id, step)}
                  />
                  <span className={`${styles.stepTitle} ${step.isCompleted ? styles.stepTitleCompleted : ""}`}>{step.title}</span>
                  <button
                    type="button"
                    className={styles.deleteStepBtn}
                    onClick={() => handleDeleteStep(todo.id, step.id)}
                    title="ステップを削除"
                  >
                    <i className="fa-solid fa-xmark"></i>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className={styles.stepAdd}>
            <input
              type="text"
              className={styles.stepInput}
              placeholder="例: お店に電話する"
              value={stepInputs[todo.id] || ""}
              onChange={(e) => setStepInputs((prev) => ({ ...prev, [todo.id]: e.target.value }))}
            />
            <button className={styles.stepAddBtn} onClick={() => handleAddStep(todo.id)}>
              + ステップ追加
            </button>
          </div>
        </div>
      </div>
    ));
  };

  const renderTodoList = (list: Todo[]) => {
    const hasAny = list.length > 0;
    if (!hasAny) {
      return <div style={{ textAlign: "center", color: "#ccc", padding: "20px" }}>TODOはありません</div>;
    }

    if (sortMode === "group") {
      const byGroup: Record<string, Todo[]> = {};
      list.forEach((t) => {
        const key = t.groupId || "";
        if (!byGroup[key]) byGroup[key] = [];
        byGroup[key].push(t);
      });

      return (
        <div className="grouped-list">
          {groupOrder.map((groupId) => {
            const groupTodos = byGroup[groupId] || [];
            if (groupTodos.length === 0) return null;
            return (
              <div key={groupId} className={styles.groupBlock}>
                <div className={styles.groupTitle}>{groupNameById.get(groupId) || "未分類"}</div>
                <div className={styles.todoList}>
                  {renderTodoItems(groupTodos)}
                </div>
              </div>
            );
          })}
        </div>
      );
    } else {
      const sortedList = [...list].sort((a, b) => {
        if (sortMode === "date") {
          if (a.date && b.date) {
            if (a.date < b.date) return -1;
            if (a.date > b.date) return 1;
            return a.createdAt - b.createdAt;
          } else if (a.date) {
            return -1;
          } else if (b.date) {
            return 1;
          } else {
            return a.createdAt - b.createdAt;
          }
        } else if (sortMode === "createdAt_desc") {
          return b.createdAt - a.createdAt;
        } else {
          return a.createdAt - b.createdAt;
        }
      });

      return (
        <div className={styles.todoList}>
          {renderTodoItems(sortedList)}
        </div>
      );
    }
  };

  return (
    <div className="page-container">

      <div className={styles.todoHeader}>
        <div className="card-title-main"><i className="fa-solid fa-list-check"></i> TODO List</div>
        <div className={styles.headerBtns}>
          <button onClick={() => { setEditingTodo(null); setIsModalOpen(true); }} className={styles.addTodoBtn}>+ TODOを追加</button>
        </div>
      </div>

      <div className={styles.controlsRow}>
        <div className={styles.filterTabs}>
          <button
            className={`${styles.tab} ${filterState.couple ? styles.active : ""}`}
            onClick={() => toggleFilter("couple")}
          >
            2人
          </button>
          <button
            className={`${styles.tab} ${filterState.me ? styles.active : ""}`}
            onClick={() => toggleFilter("me")}
          >
            {myLabel}
          </button>
          <button
            className={`${styles.tab} ${filterState.partner ? styles.active : ""}`}
            onClick={() => toggleFilter("partner")}
          >
            {partnerLabel}
          </button>
        </div>
        <select
          className={styles.sortSelect}
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as any)}
        >
          <option value="group">グループごと</option>
          <option value="date">日付順</option>
          <option value="createdAt_desc">新しい順</option>
          <option value="createdAt_asc">古い順</option>
        </select>
      </div>

      <div className="content-card">
        <div className="card-title-main"><i className="fa-solid fa-hourglass-half"></i> 未完了</div>
        {renderTodoList(visibleTodos.filter((t) => !t.isCompleted))}
      </div>

      <div className="content-card">
        <div className="card-title-main"><i className="fa-solid fa-check"></i> 完了</div>
        {renderTodoList(visibleTodos.filter((t) => t.isCompleted))}
      </div>

      <TodoModal
        isOpen={isModalOpen}
        todo={editingTodo}
        groups={groups}
        defaultDate={defaultDate}
        currentUserId={user?.uid || ""}
        partnerUid={partnerData?.id}
        myNickname={myLabel}
        partnerNickname={partnerLabel}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTodo(null);
        }}
        onSave={handleSaveTodo}
        onDelete={handleDeleteTodo}
        onToggleComplete={handleToggleComplete}
        onCopy={handleCopyTodo}
        isSubmitting={isSubmitting}
        onAddGroup={handleAddGroup}
      />

      <BackToHome />
    </div>
  );
}
