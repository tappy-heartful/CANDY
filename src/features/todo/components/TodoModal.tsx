import { useState, useEffect, useRef } from "react";
import { Group, Todo, TodoStep } from "@/src/lib/firestore/types";
import { showDialog } from "@/src/lib/functions";
import styles from "../views/TodoList.module.css";

interface TodoModalProps {
  isOpen: boolean;
  todo: Todo | null; // null if creating new
  groups: Group[];
  defaultDate?: string;
  currentUserId: string;
  partnerUid?: string;
  myNickname?: string;
  partnerNickname?: string;
  onClose: () => void;
  onSave: (data: {
    title: string;
    groupId: string;
    type: "personal" | "couple";
    isPrivate: boolean;
    uid: string;
    date?: string;
    dateMode?: "due" | "on";
    dates?: { date: string; dateMode: "due" | "on" }[];
    steps?: TodoStep[];
    isCompleted?: boolean;
  }) => Promise<void>;
  isSubmitting: boolean;
  onAddGroup?: () => void;
  onDelete?: (todoId: string) => Promise<void>;
  onToggleComplete?: (todo: Todo) => Promise<void>;
  onCopy?: (data: {
    title: string;
    groupId: string;
    type: "personal" | "couple";
    isPrivate: boolean;
    uid: string;
    date?: string;
    dateMode?: "due" | "on";
    dates?: { date: string; dateMode: "due" | "on" }[];
    steps?: TodoStep[];
  }) => Promise<void>;
}

interface DateSetting {
  id: string;
  date: string;
  dateMode: "due" | "on";
}

export default function TodoModal({
  isOpen,
  todo,
  groups,
  defaultDate,
  currentUserId,
  partnerUid,
  myNickname = "自分",
  partnerNickname = "パートナー",
  onClose,
  onSave,
  isSubmitting,
  onAddGroup,
  onDelete,
  onToggleComplete,
  onCopy,
}: TodoModalProps) {
  const [isCopyMode, setIsCopyMode] = useState(false);
  const isEdit = Boolean(todo && !isCopyMode);

  const [title, setTitle] = useState("");
  const [groupId, setGroupId] = useState("");
  const [type, setType] = useState<"personal" | "couple">("personal");
  const [isPrivate, setIsPrivate] = useState(false);
  const [uid, setUid] = useState("");
  const [dateSettings, setDateSettings] = useState<DateSetting[]>([]);
  const [steps, setSteps] = useState<TodoStep[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  const prevGroupsLength = useRef(groups.length);
  const isInitialized = useRef(false);

  // グループのデフォルトIDを取得（グループID: "muWLzIvxqDvwGExKBhWb" または「日常タスク」を最優先）
  const getDefaultGroupId = (groupsList: Group[]): string => {
    if (!groupsList || groupsList.length === 0) return "";
    const idMatch = groupsList.find((g) => g.id === "muWLzIvxqDvwGExKBhWb");
    if (idMatch) return idMatch.id;
    const exactMatch = groupsList.find((g) => g.name.trim() === "日常タスク");
    if (exactMatch) return exactMatch.id;
    const partialMatch = groupsList.find((g) => g.name.includes("日常"));
    if (partialMatch) return partialMatch.id;
    return groupsList[0].id;
  };

  useEffect(() => {
    if (isOpen) {
      setIsCopyMode(false);
      if (todo) {
        setTitle(todo.title);
        setGroupId(todo.groupId || "");
        setType(todo.type);
        setIsPrivate(Boolean(todo.isPrivate));
        setUid(todo.uid || currentUserId);
        setDateSettings([
          { id: Math.random().toString(), date: todo.date || "", dateMode: todo.dateMode || "due" }
        ]);
        setSteps(todo.steps || []);
        setIsCompleted(!!todo.isCompleted);
      } else {
        setTitle("");
        setGroupId(getDefaultGroupId(groups));
        setType("personal");
        setIsPrivate(false);
        setUid(currentUserId);
        setDateSettings([
          { id: Math.random().toString(), date: defaultDate || "", dateMode: "due" }
        ]);
        setSteps([]);
        setIsCompleted(false);
      }
      prevGroupsLength.current = groups.length;
      isInitialized.current = groups.length > 0;
    } else {
      isInitialized.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, todo, defaultDate]);

  const handleAddDateSetting = () => {
    setDateSettings((prev) => [
      ...prev,
      { id: Math.random().toString(), date: "", dateMode: "due" }
    ]);
  };

  const handleRemoveDateSetting = (id: string) => {
    setDateSettings((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateDateSetting = (id: string, field: "date" | "dateMode", value: any) => {
    setDateSettings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleAddStep = () => {
    const now = Date.now();
    const id = `new_${now}_${Math.random().toString(36).slice(2, 6)}`;
    setSteps((prev) => [
      ...prev,
      { id, title: "", isCompleted: false, createdAt: now, updatedAt: now }
    ]);
  };

  const handleRemoveStep = (id: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateStepTitle = (id: string, newTitle: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: newTitle, updatedAt: Date.now() } : s))
    );
  };

  const handleToggleStepCompleted = (id: string) => {
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isCompleted: !s.isCompleted, updatedAt: Date.now() } : s))
    );
  };

  useEffect(() => {
    if (!isOpen) return;

    // 開いた時点で groups がまだ未ロードだった場合、ロード完了時に初期デフォルトグループをセット
    if (!isInitialized.current && groups.length > 0) {
      if (!todo) {
        setGroupId(getDefaultGroupId(groups));
      }
      prevGroupsLength.current = groups.length;
      isInitialized.current = true;
      return;
    }

    // モーダルが開いている間に新しくグループが追加された場合のみ、そのグループを選択状態にする
    if (isInitialized.current && groups.length > prevGroupsLength.current) {
      const newGroup = groups[groups.length - 1];
      if (newGroup) {
        setGroupId(newGroup.id);
      }
    }

    prevGroupsLength.current = groups.length;
  }, [groups, isOpen, todo]);

  if (!isOpen) return null;

  const handleSave = () => {
    const cleanSteps = steps.filter(s => s.title.trim() !== "");
    const finalType = isPrivate ? "personal" : type;
    const finalUid = isPrivate ? currentUserId : (uid || currentUserId);
    if (isEdit) {
      const firstSetting = dateSettings[0] || { date: "", dateMode: "due" };
      onSave({
        title,
        groupId,
        type: finalType,
        isPrivate,
        uid: finalUid,
        date: firstSetting.date,
        dateMode: firstSetting.dateMode as "due" | "on",
        isCompleted,
        steps: cleanSteps
      });
    } else {
      onSave({
        title,
        groupId,
        type: finalType,
        isPrivate,
        uid: finalUid,
        dates: dateSettings.map((s) => ({
          date: s.date,
          dateMode: s.dateMode as "due" | "on"
        })),
        isCompleted,
        steps: cleanSteps
      });
    }
  };

  const handleCopy = () => {
    if (!title.trim()) {
      showDialog("タイトルを入力してください");
      return;
    }
    // ボタン押下時の確認ダイアログなしで、入力内容を保持したまま新規作成モードに切り替え
    setIsCopyMode(true);
    setIsCompleted(false);
    setSteps((prev) => prev.map((s) => ({ ...s, isCompleted: false })));

    if (onCopy) {
      const cleanSteps = steps
        .filter((s) => s.title.trim() !== "")
        .map((s) => ({ ...s, isCompleted: false }));

      const firstSetting = dateSettings[0] || { date: "", dateMode: "due" };

      onCopy({
        title: title.trim(),
        groupId,
        type: isPrivate ? "personal" : type,
        isPrivate,
        uid: isPrivate ? currentUserId : (uid || currentUserId),
        date: firstSetting.date,
        dateMode: firstSetting.dateMode as "due" | "on",
        dates: dateSettings.map((s) => ({
          date: s.date,
          dateMode: s.dateMode as "due" | "on",
        })),
        steps: cleanSteps,
      });
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.todoModal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalClose} onClick={onClose}>
          <i className="fa-solid fa-xmark"></i>
        </div>
        <div className={styles.modalHeader}>
          {isEdit ? "TODOを編集" : "新しいTODO"}
        </div>
        <div className={styles.modalBody}>
          {isEdit && (
            <div className={styles.formGroup}>
              <label className={styles.inputLabel}>状態</label>
              <div className={styles.radioGroup}>
                <label className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="todoStatus"
                    value="uncompleted"
                    checked={!isCompleted}
                    onChange={() => setIsCompleted(false)}
                  />
                  未完了
                </label>
                <label className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="todoStatus"
                    value="completed"
                    checked={isCompleted}
                    onChange={() => setIsCompleted(true)}
                  />
                  完了
                </label>
              </div>
            </div>
          )}

          <div className={styles.formGroup}>
            <label className={styles.inputLabel}>タイトル</label>
            <input
              type="text"
              className={styles.modalInput}
              placeholder="例: 週末の買い物に行く"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.inputLabel}>グループ</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <select
                className={styles.modalSelect}
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                style={{ flex: 1 }}
              >
                <option value="">グループを選択</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
              {onAddGroup && (
                <button type="button" className={styles.addGroupBtn} onClick={onAddGroup}>
                  + 追加
                </button>
              )}
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.inputLabel}>共有設定</label>
            <div className={styles.radioGroup}>
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="todoType"
                  value="personal_me"
                  checked={type === "personal" && uid === currentUserId}
                  onChange={() => {
                    setType("personal");
                    setUid(currentUserId);
                  }}
                />
                {myNickname}
              </label>
              {partnerUid && (
                <label className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="todoType"
                    value="personal_partner"
                    checked={type === "personal" && uid === partnerUid}
                    onChange={() => {
                      setType("personal");
                      setIsPrivate(false);
                      setUid(partnerUid);
                    }}
                  />
                  {partnerNickname}
                </label>
              )}
              <label className={styles.radioLabel}>
                <input
                  type="radio"
                  name="todoType"
                  value="couple"
                  checked={type === "couple"}
                  onChange={() => {
                    setType("couple");
                    setIsPrivate(false);
                    setUid(todo?.uid || currentUserId);
                  }}
                />
                2人
              </label>
            </div>
          </div>

          <div className={styles.privateToggleBox}>
            <div className={styles.privateToggleRow}>
              <label className={styles.privateToggleLabel} htmlFor="todo-is-private">
                <i className="fa-solid fa-lock" style={{ marginRight: "6px", color: isPrivate ? "#9B7CC3" : "#999" }}></i>
                自分専用にする（相手に表示しない）
              </label>
              <label className={styles.toggleSwitch}>
                <input
                  id="todo-is-private"
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIsPrivate(checked);
                    if (checked) {
                      setType("personal");
                      setUid(currentUserId);
                    }
                  }}
                />
                <span className={styles.slider}></span>
              </label>
            </div>
            {isPrivate && (
              <p className={styles.privateHint}>
                {partnerNickname}の画面・カレンダー・LINE通知には表示されません（共有設定は「{myNickname}」になります）。
              </p>
            )}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.inputLabel}>日付 (オプション)</label>
            {dateSettings.map((setting) => (
              <div key={setting.id} className={styles.dateRowModal} style={{ marginBottom: '8px' }}>
                <input
                  type="date"
                  className={styles.modalInputDate}
                  value={setting.date}
                  onChange={(e) => handleUpdateDateSetting(setting.id, "date", e.target.value)}
                />
                <select
                  className={styles.modalSelectMode}
                  value={setting.dateMode}
                  onChange={(e) => handleUpdateDateSetting(setting.id, "dateMode", e.target.value as "due" | "on")}
                >
                  <option value="due">まで</option>
                  <option value="on">に</option>
                </select>
                {todo === null && dateSettings.length > 1 && (
                  <button
                    type="button"
                    className={styles.removeDateBtn}
                    onClick={() => handleRemoveDateSetting(setting.id)}
                    title="削除"
                  >
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                )}
              </div>
            ))}
            {todo === null && (
              <div style={{ display: 'flex' }}>
                <button
                  type="button"
                  className={styles.addDateBtn}
                  onClick={handleAddDateSetting}
                >
                  <i className="fa-solid fa-plus"></i> 日付を追加
                </button>
              </div>
            )}
          </div>

          <div className={styles.formGroup}>
            <label className={styles.inputLabel}>ステップ (サブタスク)</label>
            <div className={styles.stepsListModal}>
              {steps.map((step) => (
                <div key={step.id} className={styles.stepItemModal}>
                  <input
                    type="checkbox"
                    checked={step.isCompleted}
                    onChange={() => handleToggleStepCompleted(step.id)}
                    className={styles.stepCheckbox}
                  />
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => handleUpdateStepTitle(step.id, e.target.value)}
                    className={styles.stepInputModal}
                    placeholder="例: 牛乳を買う"
                  />
                  <button
                    type="button"
                    className={styles.deleteStepBtn}
                    onClick={() => handleRemoveStep(step.id)}
                    title="削除"
                  >
                    <i className="fa-solid fa-trash-can"></i>
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex' }}>
              <button
                type="button"
                className={styles.addStepBtn}
                onClick={handleAddStep}
              >
                <i className="fa-solid fa-plus"></i> ステップを追加
              </button>
            </div>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <div className={styles.footerRow}>
            {isEdit && onCopy && (
              <button
                type="button"
                className={styles.btnCopy}
                onClick={handleCopy}
                disabled={isSubmitting || isDeleting || isCopying}
                title="TODOをコピーして新規作成"
              >
                <i className="fa-solid fa-copy"></i> {isCopying ? "コピー中..." : "コピー"}
              </button>
            )}
            <button
              type="button"
              className={styles.btnSave}
              onClick={handleSave}
              disabled={isSubmitting || isDeleting || isCopying}
            >
              {isSubmitting ? "保存中..." : "保存"}
            </button>
          </div>
          <div className={styles.footerRow}>
            <button
              type="button"
              className={styles.btnCancel}
              onClick={onClose}
              disabled={isSubmitting || isDeleting || isCopying}
            >
              閉じる
            </button>
            {isEdit && onDelete && todo && (
              <button
                type="button"
                className={styles.btnDelete}
                onClick={async () => {
                  setIsDeleting(true);
                  await onDelete(todo.id);
                  setIsDeleting(false);
                }}
                disabled={isSubmitting || isDeleting || isCopying}
                title="TODOを削除"
              >
                <i className="fa-solid fa-trash-can"></i> 削除
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
