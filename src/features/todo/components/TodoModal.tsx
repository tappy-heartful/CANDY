import { useState, useEffect, useRef, useMemo } from "react";
import { Group, Todo, TodoStep } from "@/src/lib/firestore/types";
import { showDialog } from "@/src/lib/functions";
import {
  RecurrenceConfig,
  RecurrenceTargetRange,
  RecurrenceUnit,
  MonthlyRecurrenceOption,
  YearlyRecurrenceOption,
  calculateDefaultRecurrenceEndDate,
  getRecurrenceOptionTexts,
  generateRecurrenceDates,
} from "@/src/lib/recurrence";
import styles from "../views/TodoList.module.css";

export interface TodoModalSaveData {
  title: string;
  groupId: string;
  type: "personal" | "couple";
  isPrivate: boolean;
  uid: string;
  date?: string;
  dateMode?: "due" | "on";
  steps?: TodoStep[];
  isCompleted?: boolean;
  isRecurring?: boolean;
  recurrenceConfig?: RecurrenceConfig;
}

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
  onSave: (data: TodoModalSaveData, targetRange?: RecurrenceTargetRange) => Promise<void>;
  isSubmitting: boolean;
  onAddGroup?: () => void;
  onDelete?: (todoId: string, targetRange?: RecurrenceTargetRange) => Promise<void>;
  onToggleComplete?: (todo: Todo) => Promise<void>;
  onCopy?: (data: TodoModalSaveData) => Promise<void>;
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
  onCopy,
}: TodoModalProps) {
  const [isCopyMode, setIsCopyMode] = useState(false);
  const isEdit = Boolean(todo && !isCopyMode);

  const [title, setTitle] = useState("");
  const [groupId, setGroupId] = useState("");
  const [type, setType] = useState<"personal" | "couple">("personal");
  const [isPrivate, setIsPrivate] = useState(false);
  const [uid, setUid] = useState("");
  const [date, setDate] = useState("");
  const [dateMode, setDateMode] = useState<"due" | "on">("due");
  const [steps, setSteps] = useState<TodoStep[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCopying] = useState(false);

  // 繰り返し設定ステート（新規作成時・日付入力ありの場合のみ有効）
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState(1);
  const [recurrenceUnit, setRecurrenceUnit] = useState<RecurrenceUnit>("week");
  const [monthlyOption, setMonthlyOption] = useState<MonthlyRecurrenceOption>("dayOfMonth");
  const [yearlyOption, setYearlyOption] = useState<YearlyRecurrenceOption>("dayOfYear");
  const [recurrenceEndDate, setRecurrenceEndDate] = useState("");

  // 繰り返しTODOの編集・削除時の適用範囲確認ポップアップ
  const [confirmMode, setConfirmMode] = useState<"save" | "delete" | null>(null);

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
      setConfirmMode(null);
      setIsRecurring(false);
      setRecurrenceInterval(1);
      setRecurrenceUnit("week");
      setMonthlyOption("dayOfMonth");
      setYearlyOption("dayOfYear");

      if (todo) {
        setTitle(todo.title);
        setGroupId(todo.groupId || "");
        setType(todo.type);
        setIsPrivate(Boolean(todo.isPrivate));
        setUid(todo.uid || currentUserId);
        setDate(todo.date || "");
        setDateMode(todo.dateMode || "due");
        setSteps(todo.steps || []);
        setIsCompleted(!!todo.isCompleted);
        setRecurrenceEndDate(
          todo.date ? calculateDefaultRecurrenceEndDate(todo.date, "week") : ""
        );
      } else {
        const initDate = defaultDate || "";
        setTitle("");
        setGroupId(getDefaultGroupId(groups));
        setType("personal");
        setIsPrivate(false);
        setUid(currentUserId);
        setDate(initDate);
        setDateMode("due");
        setSteps([]);
        setIsCompleted(false);
        setRecurrenceEndDate(
          initDate ? calculateDefaultRecurrenceEndDate(initDate, "week") : ""
        );
      }
      prevGroupsLength.current = groups.length;
      isInitialized.current = groups.length > 0;
    } else {
      isInitialized.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, todo, defaultDate]);

  // 日付または繰り返し単位変更時にデフォルト終了日を更新
  useEffect(() => {
    if (date && recurrenceUnit) {
      setRecurrenceEndDate(calculateDefaultRecurrenceEndDate(date, recurrenceUnit));
    } else if (!date) {
      setIsRecurring(false);
      setRecurrenceEndDate("");
    }
  }, [date, recurrenceUnit]);

  const recurrenceOptionTexts = useMemo(() => getRecurrenceOptionTexts(date), [date]);

  const previewRecurrenceCount = useMemo(() => {
    if (isEdit || !isRecurring || !date || !recurrenceEndDate || recurrenceEndDate < date) {
      return 0;
    }
    return generateRecurrenceDates(date, {
      interval: recurrenceInterval,
      unit: recurrenceUnit,
      monthlyOption,
      yearlyOption,
      endDate: recurrenceEndDate,
    }).length;
  }, [
    isEdit,
    isRecurring,
    date,
    recurrenceInterval,
    recurrenceUnit,
    monthlyOption,
    yearlyOption,
    recurrenceEndDate,
  ]);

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

  const executeSave = async (targetRange?: RecurrenceTargetRange) => {
    const cleanSteps = steps.filter((s) => s.title.trim() !== "");
    const finalType = isPrivate ? "personal" : type;
    const finalUid = isPrivate ? currentUserId : (uid || currentUserId);

    const payload: TodoModalSaveData = {
      title: title.trim(),
      groupId,
      type: finalType,
      isPrivate,
      uid: finalUid,
      date,
      dateMode,
      isCompleted,
      steps: cleanSteps,
    };

    if (!isEdit && isRecurring && date) {
      payload.isRecurring = true;
      payload.recurrenceConfig = {
        interval: recurrenceInterval,
        unit: recurrenceUnit,
        monthlyOption,
        yearlyOption,
        endDate: recurrenceEndDate,
      };
    }

    await onSave(payload, targetRange);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      showDialog("タイトルを入力してください", true);
      return;
    }

    if (!isEdit && isRecurring && date) {
      if (!recurrenceEndDate || recurrenceEndDate < date) {
        showDialog("繰り返し終了日は日付以降に設定してください", true);
        return;
      }
    }

    if (isEdit && todo?.isRecurring) {
      setConfirmMode("save");
      return;
    }

    await executeSave();
  };

  const handleDeleteClick = async () => {
    if (!todo || !onDelete) return;

    if (todo.isRecurring) {
      setConfirmMode("delete");
      return;
    }

    setIsDeleting(true);
    await onDelete(todo.id);
    setIsDeleting(false);
  };

  const handleConfirmAction = async (targetRange: RecurrenceTargetRange) => {
    const mode = confirmMode;
    setConfirmMode(null);
    if (mode === "save") {
      await executeSave(targetRange);
    } else if (mode === "delete" && todo && onDelete) {
      setIsDeleting(true);
      await onDelete(todo.id, targetRange);
      setIsDeleting(false);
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
    setIsRecurring(false);
    setSteps((prev) => prev.map((s) => ({ ...s, isCompleted: false })));

    if (onCopy) {
      const cleanSteps = steps
        .filter((s) => s.title.trim() !== "")
        .map((s) => ({ ...s, isCompleted: false }));

      onCopy({
        title: title.trim(),
        groupId,
        type: isPrivate ? "personal" : type,
        isPrivate,
        uid: isPrivate ? currentUserId : (uid || currentUserId),
        date,
        dateMode,
        steps: cleanSteps,
        isRecurring: false,
      });
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.todoModal} onClick={(e) => e.stopPropagation()}>
        {confirmMode && (
          <div className={styles.confirmOverlay}>
            <div className={styles.confirmBox}>
              <div className={styles.confirmMessage}>
                このTODOは繰り返しTODOの一部です。<br />
                {confirmMode === "save" ? "変更" : "削除"}の適用範囲を選択してください。
              </div>
              <div className={styles.confirmButtons}>
                <button
                  type="button"
                  className={`${styles.confirmBtn} ${styles.btnConfirmOnly}`}
                  onClick={() => handleConfirmAction("only")}
                >
                  このTODOのみ{confirmMode === "save" ? "変更" : "削除"}
                </button>
                <button
                  type="button"
                  className={`${styles.confirmBtn} ${styles.btnConfirmAll}`}
                  onClick={() => handleConfirmAction("all")}
                >
                  すべての繰り返しTODOを一括{confirmMode === "save" ? "変更" : "削除"}
                </button>
                <button
                  type="button"
                  className={`${styles.confirmBtn} ${styles.btnConfirmCancel}`}
                  onClick={() => setConfirmMode(null)}
                >
                  キャンセル
                </button>
              </div>
            </div>
          </div>
        )}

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
            <label className={styles.inputLabel} htmlFor="todo-date-input">日付 (オプション)</label>
            <div className={styles.dateRowModal}>
              <input
                id="todo-date-input"
                type="date"
                className={styles.modalInputDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <select
                aria-label="日付の種別"
                className={styles.modalSelectMode}
                value={dateMode}
                onChange={(e) => setDateMode(e.target.value as "due" | "on")}
              >
                <option value="due">まで</option>
                <option value="on">に</option>
              </select>
            </div>
          </div>

          {/* 繰り返し登録（新規作成時かつ日付が設定されているとき） */}
          {!isEdit && date && (
            <div className={styles.formGroup}>
              <div className={styles.privateToggleRow}>
                <label className={styles.privateToggleLabel} htmlFor="todo-is-recurring">
                  <i className="fa-solid fa-repeat" style={{ marginRight: "6px", color: isRecurring ? "#4db6ac" : "#999" }}></i>
                  繰り返し登録する
                </label>
                <label className={styles.toggleSwitch}>
                  <input
                    id="todo-is-recurring"
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              {isRecurring && (
                <div className={styles.recurrenceSettings}>
                  <div className={styles.recurrenceRow}>
                    <select
                      aria-label="繰り返し間隔"
                      className={styles.recurrenceSelect}
                      value={recurrenceInterval}
                      onChange={(e) => setRecurrenceInterval(Number(e.target.value))}
                    >
                      {[...Array(30)].map((_, idx) => (
                        <option key={idx + 1} value={idx + 1}>
                          {idx + 1}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="繰り返し単位"
                      className={styles.recurrenceSelect}
                      value={recurrenceUnit}
                      onChange={(e) => setRecurrenceUnit(e.target.value as RecurrenceUnit)}
                    >
                      <option value="day">日</option>
                      <option value="week">週</option>
                      <option value="month">月</option>
                      <option value="year">年</option>
                    </select>
                    <span>ごと</span>
                  </div>

                  {recurrenceUnit === "month" && (
                    <div className={styles.recurrenceRadioGroup}>
                      <label className={styles.recurrenceRadioLabel}>
                        <input
                          type="radio"
                          name="todoMonthlyOption"
                          value="dayOfMonth"
                          checked={monthlyOption === "dayOfMonth"}
                          onChange={() => setMonthlyOption("dayOfMonth")}
                        />
                        {recurrenceOptionTexts.dayOfMonth}
                      </label>
                      <label className={styles.recurrenceRadioLabel}>
                        <input
                          type="radio"
                          name="todoMonthlyOption"
                          value="dayOfWeek"
                          checked={monthlyOption === "dayOfWeek"}
                          onChange={() => setMonthlyOption("dayOfWeek")}
                        />
                        {recurrenceOptionTexts.dayOfWeek}
                      </label>
                    </div>
                  )}

                  {recurrenceUnit === "year" && (
                    <div className={styles.recurrenceRadioGroup}>
                      <label className={styles.recurrenceRadioLabel}>
                        <input
                          type="radio"
                          name="todoYearlyOption"
                          value="dayOfYear"
                          checked={yearlyOption === "dayOfYear"}
                          onChange={() => setYearlyOption("dayOfYear")}
                        />
                        {recurrenceOptionTexts.dayOfYear}
                      </label>
                      <label className={styles.recurrenceRadioLabel}>
                        <input
                          type="radio"
                          name="todoYearlyOption"
                          value="dayOfWeekOfYear"
                          checked={yearlyOption === "dayOfWeekOfYear"}
                          onChange={() => setYearlyOption("dayOfWeekOfYear")}
                        />
                        {recurrenceOptionTexts.dayOfWeekOfYear}
                      </label>
                    </div>
                  )}

                  <div>
                    <label className={styles.inputLabel} htmlFor="todo-recurrence-end-date">
                      繰り返し終了日
                    </label>
                    <input
                      id="todo-recurrence-end-date"
                      type="date"
                      className={styles.modalInputDate}
                      value={recurrenceEndDate}
                      onChange={(e) => setRecurrenceEndDate(e.target.value)}
                      min={date}
                      required
                    />
                  </div>

                  {previewRecurrenceCount > 0 && (
                    <p className={styles.recurrencePreview}>
                      全 <strong>{previewRecurrenceCount}件</strong> のTODOとして登録されます
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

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
                onClick={handleDeleteClick}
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
