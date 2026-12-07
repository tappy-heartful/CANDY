"use client";

import AuthGuard from "@/src/components/AuthGuard";
import { useAuth } from "@/src/contexts/AuthContext";
import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getWishlist } from "@/src/features/wishlist/api/wishlist-client-service";
import { getPartnerData, updateProfile } from "@/src/features/user/api/user-client-service";
import { getDailyStatuses, saveDailyStatus } from "@/src/features/home/api/daily-status-client-service";
import { notifyDailyStatusSaved, notifyDailyStatusCommented } from "@/src/features/home/api/daily-status-server-actions";
import { getEventsByMonth, getTodosForCalendar } from "@/src/features/calendar/api/calendar-client-service";
import {
  getGroups,
  addTodo,
  updateTodo,
  createRecurringTodos,
  updateTodoWithRecurrence,
  deleteTodoWithRecurrence,
} from "@/src/features/todo/api/todo-client-service";
import { getAnniversaries } from "@/src/features/anniversary/api/anniversary-client-service";
import { getAlbums, getRecentPhotos } from "@/src/features/album/api/album-client-service";
import { Wishlist, User as FirestoreUser, DailyStatus, CalendarEvent, Group, Anniversary, Todo, Photo, TodoStep, ActualBudget } from "@/src/lib/firestore/types";
import { getNextAnniversaryDiff, showDialog, errorLog } from "@/src/lib/functions";
import styles from "./Home.module.css";
import ProfileModal from "../components/ProfileModal";
import CalendarView from "@/src/features/calendar/components/CalendarView";
import DailyStatusCard from "../components/DailyStatusCard";
import DailyStatusModal from "../components/DailyStatusModal";
import { useBreadcrumb } from "@/src/contexts/BreadcrumbContext";
import GoalModal from "../components/GoalModal";
import PhotoSlideshow from "../components/PhotoSlideshow";
import TodoModal, { TodoModalSaveData } from "@/src/features/todo/components/TodoModal";
import BirthdayCelebration from "../components/BirthdayCelebration";
import FireworksCanvas from "../components/FireworksCanvas";
import ActualBudgetModal from "@/src/features/budget/components/ActualBudgetModal";
import { isTodayBirthday } from "../utils/birthday";
import { isVisibleToUser } from "@/src/lib/visibility";
import { RecurrenceTargetRange } from "@/src/lib/recurrence";

const CLOCK_THEMES = [
  "themePinkyRibbon",
  "themeMintyBubble",
  "themeMilkyStar",
  "themeSunnyCitrus",
  "themeCottonCandy",
  "themeClassicPastel",
  "themeMacaronClock",
  "themeBerryPie",
  "themeOceanPearl",
  "themeNightOwl",
  "themeRainbowPop",
  "themeNeonCyber",
  "themeMatchaLatte",
  "themeSweetDonut",
  "themeGalaxyMagic",
];

const getDiffDays = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

export default function HomeClient() {
  const { user, userData, refreshUserData } = useAuth();
  const searchParams = useSearchParams();
  const { setBreadcrumbs } = useBreadcrumb();

  useEffect(() => {
    setBreadcrumbs([]);
  }, [setBreadcrumbs]);

  const [recentWishlist, setRecentWishlist] = useState<Wishlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [partnerData, setPartnerData] = useState<FirestoreUser | null>(null);
  const [activeProfileModal, setActiveProfileModal] = useState<'partner' | 'me' | null>(null);
  const [myDailyStatus, setMyDailyStatus] = useState<DailyStatus | null>(null);
  const [partnerDailyStatus, setPartnerDailyStatus] = useState<DailyStatus | null>(null);
  const [isDailyStatusModalOpen, setIsDailyStatusModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [isGoalSubmitting, setIsGoalSubmitting] = useState(false);
  const router = useRouter();

  // カレンダー操作中の年月と収支登録モーダル
  const now = new Date();
  const [calendarYear, setCalendarYear] = useState<number>(now.getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(now.getMonth() + 1);
  const [isActualBudgetModalOpen, setIsActualBudgetModalOpen] = useState(false);

  const handleCalendarMonthChange = useCallback((year: number, month: number) => {
    setCalendarYear((prev) => (prev !== year ? year : prev));
    setCalendarMonth((prev) => (prev !== month ? month : prev));
  }, []);

  const handleActualBudgetSaved = (savedItem: ActualBudget) => {
    // 登録後は家計簿画面（該当年月・実績タブ）に遷移
    router.push(`/budget?year=${savedItem.year}&month=${savedItem.month}&tab=actual`);
  };

  useEffect(() => {
    if (searchParams.get("action") === "status") {
      setIsDailyStatusModalOpen(true);
    }
  }, [searchParams]);
  const [upcomingEvents, setUpcomingEvents] = useState<CalendarEvent[]>([]);
  const [upcomingAnniversaries, setUpcomingAnniversaries] = useState<Anniversary[]>([]);
  const [upcomingTodos, setUpcomingTodos] = useState<Todo[]>([]);
  const [overdueTodos, setOverdueTodos] = useState<Todo[]>([]);
  const [noDeadlineTodos, setNoDeadlineTodos] = useState<Todo[]>([]);
  const [wishlistGroups, setWishlistGroups] = useState<Group[]>([]);
  const [openCalendarDate, setOpenCalendarDate] = useState<string | null>(null);
  const [currentTheme, setCurrentTheme] = useState<string>("themePinkyRibbon");
  const [clockType, setClockType] = useState<"digital" | "analog">("digital");
  const [recentPhotos, setRecentPhotos] = useState<Photo[]>([]);
  const [albumsMap, setAlbumsMap] = useState<Record<string, string>>({});

  const [isStatusSubmitting, setIsStatusSubmitting] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);
  const [isTodoModalOpen, setIsTodoModalOpen] = useState(false);
  const [todoGroups, setTodoGroups] = useState<Group[]>([]);
  const [isTodoSubmitting, setIsTodoSubmitting] = useState(false);

  const [isMyBirthday, setIsMyBirthday] = useState(false);
  const [isPartnerBirthday, setIsPartnerBirthday] = useState(false);
  const [showBirthdayModal, setShowBirthdayModal] = useState(false);
  const [isFireworksActive, setIsFireworksActive] = useState(false);

  useEffect(() => {
    if (userData || partnerData) {
      const myBday = isTodayBirthday(userData?.birthday);
      const partnerBday = isTodayBirthday(partnerData?.birthday);
      setIsMyBirthday(myBday);
      setIsPartnerBirthday(partnerBday);

      if (myBday || partnerBday) {
        setIsFireworksActive(true);
        const hasBirthdayWelcomed = sessionStorage.getItem('candy.birthdayWelcomed');
        if (!hasBirthdayWelcomed) {
          setShowBirthdayModal(true);
          sessionStorage.setItem('candy.birthdayWelcomed', 'true');
        }
      }
    }
  }, [userData, partnerData]);

  const [allCalendarEvents, setAllCalendarEvents] = useState<CalendarEvent[] | null>(null);
  const [allCalendarTodos, setAllCalendarTodos] = useState<Todo[] | null>(null);

  const updateUpcomingFromEvents = useCallback((events: CalendarEvent[], currentUserId: string) => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const currentHourMin = `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`;

    const validEvents = events.filter(e => {
      if (!isVisibleToUser(e, currentUserId)) return false;
      if (e.endDate < todayStr) return false;
      if (e.endDate === todayStr && !e.isAllDay && e.endTime) {
        if (e.endTime < currentHourMin) return false;
      }
      const isCouple = (e.type || "").trim().toLowerCase() === "couple";
      const isMe = e.uid === currentUserId;
      return isCouple || isMe;
    });

    validEvents.sort((a, b) => {
      if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
      if (a.isAllDay && !b.isAllDay) return -1;
      if (!a.isAllDay && b.isAllDay) return 1;
      if (a.startTime && b.startTime) {
        return a.startTime.localeCompare(b.startTime);
      }
      return 0;
    });
    setUpcomingEvents(validEvents.slice(0, 4));
  }, []);

  const processTodos = useCallback((allTodos: Todo[], userId: string) => {
    const userTodos = allTodos.filter(t => {
      if (!isVisibleToUser(t, userId)) return false;
      if (t.isCompleted) return false;
      const isCouple = (t.type || "").trim().toLowerCase() === "couple";
      const isMe = t.uid === userId;
      if (!isCouple && !isMe) return false;
      return true;
    });

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // 1. 期限切れのTODO (昨日以前)
    const overdue = userTodos.filter(t => t.date && t.date < todayStr);
    overdue.sort((a, b) => a.date!.localeCompare(b.date!));
    setOverdueTodos(overdue);

    // 2. 直近のTODO (今日以降、直近の4件を表示)
    const upcoming = userTodos.filter(t => t.date && t.date >= todayStr);
    upcoming.sort((a, b) => a.date!.localeCompare(b.date!));
    setUpcomingTodos(upcoming.slice(0, 4));

    // 3. 期限なしのTODO (すべて)
    const noDeadline = userTodos.filter(t => !t.date || t.date === "");
    noDeadline.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    setNoDeadlineTodos(noDeadline);
  }, []);

  const handleCalendarEventsChange = useCallback((newEvents: CalendarEvent[]) => {
    setAllCalendarEvents(newEvents);
    if (user?.uid) {
      updateUpcomingFromEvents(newEvents, user.uid);
    }
  }, [user?.uid, updateUpcomingFromEvents]);

  const handleCalendarTodosChange = useCallback((newTodos: Todo[]) => {
    setAllCalendarTodos(newTodos);
    if (user?.uid) {
      processTodos(newTodos, user.uid);
    }
  }, [user?.uid, processTodos]);


  const refreshTodos = async (userId: string) => {
    try {
      const allTodos = await getTodosForCalendar(userId);
      setAllCalendarTodos(allTodos);
      processTodos(allTodos, userId);
    } catch (e) {
      console.error("Failed to refresh todos:", e);
    }
  };

  useEffect(() => {
    if (userData?.clockTheme) {
      setCurrentTheme(userData.clockTheme);
    }
    if (userData?.clockType) {
      setClockType(userData.clockType);
    }
  }, [userData]);

  useEffect(() => {
    // 全ての必須項目が揃っている場合のみデータ取得
    const hasRequired =
      userData?.nickname &&
      userData?.mbti &&
      userData?.birthday &&
      userData?.phone &&
      userData?.emergencyContact &&
      userData?.allergies &&
      userData?.medications &&
      userData?.medicalHistory &&
      userData?.dislikedFoods &&
      userData?.favoriteFoods &&
      userData?.happyThings &&
      userData?.dislikedThings &&
      userData?.prefectureCode &&
      userData?.municipalityCode;

    if (user && hasRequired) {
      const today = new Date();
      const todayYear = today.getFullYear();
      const todayMonth = today.getMonth() + 1;
      const todayStr = `${todayYear}-${String(todayMonth).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const partnerUid = userData?.partnerUid || null;

      // 段階的フェッチ（Staged Fetching）:
      // 1. 最重要: カレンダーイベント（今月分42日グリッド）を最優先で取得・即時反映
      const fetchEvents = getEventsByMonth(todayYear, todayMonth, user.uid)
        .then((allEvents) => {
          updateUpcomingFromEvents(allEvents, user.uid);
          setAllCalendarEvents(allEvents);
        })
        .catch((e) => {
          console.error("Error loading events:", e);
          errorLog(e, "HomeClient.getEventsByMonth");
        });

      // 2. 最重要: TODO（カレンダー・リスト用）を最優先で取得・即時反映
      const fetchTodos = Promise.all([getTodosForCalendar(user.uid), getGroups("todo")])
        .then(([allTodos, tGroups]) => {
          setTodoGroups(tGroups);
          setAllCalendarTodos(allTodos);
          processTodos(allTodos, user.uid);
        })
        .catch((e) => {
          console.error("Error loading todos:", e);
          errorLog(e, "HomeClient.getTodos");
        });

      // 3. コア情報: パートナー、今日の体調ステータス、記念日
      const fetchCore = Promise.all([
        getPartnerData(user.uid, partnerUid || undefined),
        getDailyStatuses(todayStr),
        getAnniversaries(user.uid, partnerUid),
      ])
        .then(([partner, statuses, anniversaries]) => {
          setPartnerData(partner);

          const myStatus = statuses.find((s) => s.uid === user.uid) || null;
          const pStatus = statuses.find((s) => s.uid !== user.uid) || null;
          setMyDailyStatus(myStatus);
          setPartnerDailyStatus(pStatus);

          const sortedAnniversaries = [...anniversaries].sort((a, b) => {
            return getNextAnniversaryDiff(a.date).diffDays - getNextAnniversaryDiff(b.date).diffDays;
          });
          setUpcomingAnniversaries(sortedAnniversaries.slice(0, 3));
        })
        .catch((e) => {
          console.error("Error loading core data:", e);
          errorLog(e, "HomeClient.getCoreData");
        });

      // 画面の主要UI（予定・TODO・ステータス・カレンダー）が揃った時点で即座にローディング解除！
      Promise.allSettled([fetchEvents, fetchTodos, fetchCore]).then(() => {
        setLoading(false);
      });

      // 4. バックグラウンド非同期: ウィッシュリスト
      getWishlist()
        .then(async (wishData) => {
          const groups = await getGroups("wishlist").catch(() => []);
          const myWishes = wishData
            .filter((w) => w.uid === user.uid)
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            .slice(0, 3);
          const partnerWishes = wishData
            .filter((w) => w.uid !== user.uid)
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
            .slice(0, 3);
          setRecentWishlist([...myWishes, ...partnerWishes]);
          setWishlistGroups(groups);
        })
        .catch((e) => {
          console.error("Error loading wishlist:", e);
          errorLog(e, "HomeClient.getWishlist");
        });

      // 5. バックグラウンド非同期: 写真・アルバム（容量が大きいため裏で取得）
      Promise.all([getRecentPhotos(50), getAlbums()])
        .then(([recentPics, albums]) => {
          const allowedAlbumIds = new Set(
            albums.filter((alb) => alb.showOnHome !== false).map((alb) => alb.id)
          );
          const eligiblePics = recentPics.filter((p) => allowedAlbumIds.has(p.albumId));
          const shuffledPics = [...eligiblePics].sort(() => 0.5 - Math.random()).slice(0, 8);
          setRecentPhotos(shuffledPics);
          const mapping: Record<string, string> = {};
          albums.forEach((alb) => {
            mapping[alb.id] = alb.name;
          });
          setAlbumsMap(mapping);
        })
        .catch((e) => {
          console.error("Error loading photos:", e);
          errorLog(e, "HomeClient.getPhotos");
        });
    }
  }, [user, userData]);

  const handleSaveTodo = async (
    data: TodoModalSaveData,
    targetRange?: RecurrenceTargetRange
  ) => {
    if (!data.title || !user) return;
    setIsTodoSubmitting(true);
    try {
      if (editingTodo) {
        const nextIsCompleted =
          data.isCompleted !== undefined ? data.isCompleted : editingTodo.isCompleted;
        await updateTodoWithRecurrence(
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
          allCalendarTodos || undefined
        );
        await refreshTodos(user.uid);
      } else if (data.isRecurring && data.recurrenceConfig && data.date) {
        await createRecurringTodos(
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
        await refreshTodos(user.uid);
      } else {
        await addTodo({
          title: data.title,
          type: data.type,
          isPrivate: data.isPrivate,
          uid: data.uid,
          groupId: data.groupId,
          dateMode: data.dateMode || "due",
          date: data.date || "",
          steps: data.steps || [],
        });
        await refreshTodos(user.uid);
      }
      setIsTodoModalOpen(false);
      setEditingTodo(null);
    } catch (e) {
      console.error("Failed to save todo on home screen:", e);
      errorLog("ホーム画面TODO保存", e);
      showDialog("保存に失敗しました");
    } finally {
      setIsTodoSubmitting(false);
    }
  };

  const handleToggleCompleteTodo = async (todo: Todo) => {
    try {
      await updateTodo(todo.id, { isCompleted: !todo.isCompleted });
      if (user) {
        await refreshTodos(user.uid);
      }
    } catch (e) {
      showDialog("更新に失敗しました");
    }
  };

  const handleDeleteTodo = async (
    todoId: string,
    targetRange?: RecurrenceTargetRange
  ) => {
    const targetTodo = (allCalendarTodos || []).find((t) => t.id === todoId);
    if (!targetRange) {
      const msg = targetTodo?.isRecurring
        ? "この繰り返しTODO（この1件のみ）を削除しますか？\n※すべて一括削除する場合は編集画面の削除から行えます。"
        : "本当にこのTODOを削除しますか？";
      const confirmed = await showDialog(msg);
      if (!confirmed) return;
    }
    try {
      await deleteTodoWithRecurrence(
        todoId,
        targetTodo?.recurrenceId,
        targetRange,
        allCalendarTodos || undefined
      );
      if (user) {
        await refreshTodos(user.uid);
      }
      setIsTodoModalOpen(false);
      setEditingTodo(null);
    } catch (e) {
      errorLog("ホーム画面TODO削除", e);
      showDialog("削除に失敗しました");
    }
  };

  const handleCopyTodo = async () => {
    // 即時登録は行わず、新規作成モードとしてeditingTodoを解除（ダイアログは開いたまま）
    setEditingTodo(null);
  };


  const handleSaveDailyStatus = async (data: Partial<DailyStatus>) => {
    setIsStatusSubmitting(true);
    try {
      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

      const submitData: any = {
        ...data,
        uid: user?.uid,
        date: todayStr,
      };
      if (myDailyStatus?.id) {
        submitData.id = myDailyStatus.id;
      }

      const docRef = await saveDailyStatus(submitData);
      setMyDailyStatus({ ...myDailyStatus, ...submitData, id: docRef.id } as DailyStatus);
      setIsDailyStatusModalOpen(false);

      if (submitData.comment && user?.uid) {
        notifyDailyStatusSaved(user.uid, submitData.comment).catch((err) =>
          console.error("Failed to send LINE notification for daily status update", err)
        );
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsStatusSubmitting(false);
    }
  };

  const handleSaveGoal = async (goal: string) => {
    if (!user) return;
    setIsGoalSubmitting(true);
    try {
      await updateProfile(user.uid, { goal });
      await refreshUserData();
      setIsGoalModalOpen(false);
    } catch (e) {
      console.error("Failed to save goal:", e);
    } finally {
      setIsGoalSubmitting(false);
    }
  };

  const handleSavePartnerComment = async (comment: string) => {
    if (!partnerDailyStatus?.id) return;
    try {
      const submitData = {
        id: partnerDailyStatus.id,
        partnerComment: comment,
      };
      await saveDailyStatus(submitData);
      setPartnerDailyStatus({
        ...partnerDailyStatus,
        partnerComment: comment,
      });

      if (comment && user?.uid && partnerDailyStatus.uid) {
        notifyDailyStatusCommented(user.uid, partnerDailyStatus.uid, comment).catch((err) =>
          console.error("Failed to send LINE notification for partner comment", err)
        );
      }
    } catch (e) {
      console.error("Failed to save partner comment", e);
    }
  };

  const handleStatusUpdate = (updated: DailyStatus) => {
    if (updated.uid === user?.uid) {
      setMyDailyStatus(updated);
    } else {
      setPartnerDailyStatus(updated);
    }
  };

  const handleCycleTheme = async () => {
    const currentIndex = CLOCK_THEMES.indexOf(currentTheme);
    const nextIndex = (currentIndex + 1) % CLOCK_THEMES.length;
    const nextThemeId = CLOCK_THEMES[nextIndex];
    setCurrentTheme(nextThemeId);

    if (user) {
      try {
        await updateProfile(user.uid, { clockTheme: nextThemeId });
      } catch (e) {
        console.error("Failed to save clock theme", e);
      }
    }
  };

  const handleToggleType = async () => {
    const nextType = clockType === "digital" ? "analog" : "digital";
    setClockType(nextType);

    if (user) {
      try {
        await updateProfile(user.uid, { clockType: nextType });
      } catch (e) {
        console.error("Failed to save clock type", e);
      }
    }
  };

  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date: Date) => {
    const h = date.getHours();
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  };

  const formatDate = (date: Date) => {
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const day = days[date.getDay()];
    return `${m}月${d}日 (${day})`;
  };


  return (
    <AuthGuard>
      <div className={`page-container ${styles.homeContainer}`}>
        {activeProfileModal === 'partner' && (
          <ProfileModal
            userData={partnerData}
            title="のプロフィール"
            onClose={() => setActiveProfileModal(null)}
          />
        )}
        {activeProfileModal === 'me' && (
          <ProfileModal
            userData={userData as FirestoreUser}
            title="のプロフィール"
            isMe={true}
            onClose={() => setActiveProfileModal(null)}
          />
        )}

        {isFireworksActive && <FireworksCanvas />}

        {showBirthdayModal && (
          <BirthdayCelebration
            isMyBirthday={isMyBirthday}
            isPartnerBirthday={isPartnerBirthday}
            myNickname={userData?.nickname || userData?.displayName || "自分"}
            partnerNickname={partnerData?.nickname || "パートナー"}
            onClose={() => setShowBirthdayModal(false)}
          />
        )}

        {(isMyBirthday || isPartnerBirthday) && (
          <div
            className={styles.birthdayBanner}
            onClick={() => setShowBirthdayModal(true)}
          >
            <div className={styles.birthdayBannerContent}>
              <span className={styles.birthdayBannerIcon}>🎆</span>
              <div>
                <div className={styles.birthdayBannerTitle}>
                  {isMyBirthday && isPartnerBirthday
                    ? `HAPPY BIRTHDAY ${userData?.nickname || "自分"} & ${partnerData?.nickname || "パートナー"}!`
                    : isMyBirthday
                    ? `HAPPY BIRTHDAY ${userData?.nickname || "自分"}!`
                    : `HAPPY BIRTHDAY ${partnerData?.nickname || "パートナー"}!`}
                </div>
                <div className={styles.birthdayBannerSub}>
                  本日は特別なお誕生日です！タップして演出を見る 🎆🥂
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button
                className={styles.birthdayBannerAction}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFireworksActive(!isFireworksActive);
                }}
                title="花火打ち上げのON/OFF切替"
              >
                <span>{isFireworksActive ? "🎆 花火OFF" : "🎆 花火ON"}</span>
              </button>
              <div className={styles.birthdayBannerAction}>
                <span>お祝い</span>
                <i className="fa-solid fa-chevron-right"></i>
              </div>
            </div>
          </div>
        )}

        <div className={`${styles.cuteClockContainer} ${styles[currentTheme]} candy-float-animation`}>
          <div className={styles.clockControls}>
            <button className={styles.cycleThemeBtn} onClick={handleCycleTheme} title="テーマを変更">
              <i className="fa-solid fa-palette"></i>
            </button>
            <button className={styles.cycleThemeBtn} onClick={handleToggleType} title="デジタル/アナログ切替">
              <i className="fa-solid fa-clock"></i>
            </button>
          </div>

          {clockType === "digital" ? (
            <>
              <div className={styles.cuteDate}>{formatDate(currentTime)}</div>
              <div className={styles.cuteTime}>{formatTime(currentTime)}</div>
            </>
          ) : (
            <div className={styles.analogClock}>
              <div className={styles.analogFace}>
                {[...Array(12)].map((_, i) => {
                  const num = i + 1;
                  const angle = num * 30;
                  return (
                    <div
                      key={num}
                      className={styles.clockNumberContainer}
                      style={{ transform: `rotate(${angle}deg)` }}
                    >
                      <div
                        className={styles.clockNumber}
                        style={{ transform: `rotate(${-angle}deg)` }}
                      >
                        {num}
                      </div>
                    </div>
                  );
                })}
                <div
                  className={styles.analogHour}
                  style={{ transform: `rotate(${(currentTime.getHours() % 12) * 30 + currentTime.getMinutes() * 0.5}deg)` }}
                />
                <div
                  className={styles.analogMinute}
                  style={{ transform: `rotate(${currentTime.getMinutes() * 6 + currentTime.getSeconds() * 0.1}deg)` }}
                />
                <div
                  className={styles.analogSecond}
                  style={{ transform: `rotate(${currentTime.getSeconds() * 6}deg)` }}
                />
                <div className={styles.analogCenter} />
              </div>
              <div className={styles.cuteDateAnalog}>{formatDate(currentTime)}</div>
            </div>
          )}
        </div>

        <div className={styles.welcomeSection}>
          <div className={styles.profileRow}>
            {/* My profile */}
            <div className={`${styles.profileImgContainer} ${isMyBirthday ? styles.birthdayProfileContainer : ''}`}>
              {isMyBirthday && <span className={styles.birthdayCrownBadge}>👑</span>}
              <img src={userData?.pictureUrl || "/icon.png"} alt="Profile" className={styles.profileImg} />
              <Link href="/user/edit" className={styles.editBadge}>
                <i className="fa-solid fa-pen"></i>
              </Link>
            </div>

            {/* Heart connector */}
            <div className={styles.heartConnector}>
              <i className="fa-solid fa-heart"></i>
            </div>

            {/* Partner profile */}
            <div className={`${styles.profileImgContainer} ${isPartnerBirthday ? styles.birthdayProfileContainer : ''}`}>
              {isPartnerBirthday && <span className={styles.birthdayCrownBadge}>👑</span>}
              <img src={partnerData?.pictureUrl || "/icon.png"} alt="Partner Profile" className={`${styles.profileImg} ${styles.partnerImg}`} />
            </div>
          </div>
          <div className={styles.greeting}>
            Hi, <span className={styles.nickname}>{userData?.nickname || userData?.displayName}</span> &{" "}
            <span className={styles.partnerNickname}>{partnerData?.nickname || "パートナー"}</span>! 🍭
          </div>

          <div className={styles.goalSection}>
            <div className={`${styles.goalCard} candy-float-delay-1`} onClick={() => setIsGoalModalOpen(true)} style={{ cursor: "pointer" }}>
              <div className={styles.goalTitle}>
                <i className="fa-solid fa-bullseye" style={{ color: "#F7A8C4" }}></i>
                <span>{userData?.nickname || userData?.displayName || "自分"}の目標</span>
                <button
                  className={styles.editGoalBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsGoalModalOpen(true);
                  }}
                  title="目標を編集"
                >
                  <i className="fa-solid fa-pen-to-square"></i>
                </button>
              </div>
              <div className={styles.goalText}>
                {userData?.goal ? (
                  userData.goal
                ) : (
                  <span className={styles.noGoal}>タップして目標を設定しましょう！</span>
                )}
              </div>
            </div>

            {partnerData && (
              <div className={`${styles.goalCard} candy-float-delay-2`}>
                <div className={styles.goalTitle}>
                  <i className="fa-solid fa-bullseye" style={{ color: "#A0E7D2" }}></i>
                  <span>{partnerData.nickname || partnerData.displayName || "パートナー"}の目標</span>
                </div>
                <div className={styles.goalText}>
                  {partnerData.goal ? (
                    partnerData.goal
                  ) : (
                    <span className={styles.noGoal}>未設定</span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* カレンダー上部の収支登録クイックバー */}
        <div className={styles.calendarTopActionBar}>
          <button
            type="button"
            className={styles.registerBudgetQuickBtn}
            onClick={() => setIsActualBudgetModalOpen(true)}
            aria-label={`${calendarYear}年${calendarMonth}月の実際の収支を登録`}
          >
            <div className={styles.quickBtnIconWrap}>
              <i className="fa-solid fa-wallet"></i>
            </div>
            <div className={styles.quickBtnTextWrap}>
              <span className={styles.quickBtnMainText}>収支を登録する</span>
              <span className={styles.quickBtnMonthBadge}>
                {calendarYear}年{calendarMonth}月
              </span>
            </div>
            <i className={`fa-solid fa-chevron-right ${styles.quickBtnArrow}`}></i>
          </button>
        </div>

        {user && (
          <CalendarView
            currentUserId={user.uid}
            myNickname={userData?.nickname || userData?.displayName || "自分"}
            partnerNickname={partnerData?.nickname || "パートナー"}
            myPictureUrl={userData?.pictureUrl}
            partnerPictureUrl={partnerData?.pictureUrl}
            openDate={openCalendarDate}
            onOpenDateClear={() => setOpenCalendarDate(null)}
            userData={userData as FirestoreUser}
            onMonthChange={handleCalendarMonthChange}
            initialEvents={allCalendarEvents}
            initialTodos={allCalendarTodos}
            initialAnniversaries={upcomingAnniversaries}
            initialTodoGroups={todoGroups}
            onEventsChange={handleCalendarEventsChange}
            onTodosChange={handleCalendarTodosChange}
          />
        )}

        {!loading && (upcomingEvents.length > 0 || upcomingTodos.length > 0 || overdueTodos.length > 0 || noDeadlineTodos.length > 0) && (
          <div className={styles.notificationList} style={{ marginBottom: '24px' }}>
            {upcomingEvents.length > 0 && (
              <div className={`${styles.notificationGroup} ${styles.groupEvent}`}>
                <div className={styles.notificationHeader}>
                  <i className={`fa-regular fa-calendar ${styles.notificationIcon}`} style={{ color: '#F7A8C4' }}></i>
                  <span className={styles.notificationText}>
                    直近のイベント
                  </span>
                </div>
                <div className={styles.notificationItems}>
                  {upcomingEvents.map(e => {
                    const [y, m, d] = e.startDate.split('-').map(Number);
                    const eventDateOnly = new Date(y, m - 1, d);
                    const days = ['日', '月', '火', '水', '木', '金', '土'];
                    const day = days[eventDateOnly.getDay()];
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const diffTime = eventDateOnly.getTime() - today.getTime();
                    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

                    let countdownText = `あと${diffDays}日`;
                    if (diffDays === 0) countdownText = "🎉 本日！";
                    else if (diffDays === 1) countdownText = "✨ 明日！";

                    // バッジ判定
                    const isCouple = (e.type || "").trim().toLowerCase() === 'couple';
                    let badgeClass = styles.badgeCouple;
                    let typeLabel = "2人";
                    if (!isCouple) {
                      if (e.uid === user?.uid) {
                        badgeClass = styles.badgeMe;
                        typeLabel = userData?.nickname || "自分";
                      } else {
                        badgeClass = styles.badgePartner;
                        typeLabel = partnerData?.nickname || "パートナー";
                      }
                    }

                    return (
                      <div key={e.id} className={styles.notificationSubItem} onClick={() => setOpenCalendarDate(e.startDate)} style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: '4px', width: '100%', boxSizing: 'border-box' }}>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <span className={`${styles.badge} ${badgeClass}`}>{typeLabel}</span>
                          {e.isPrivate && (
                            <span className={styles.badgePrivate} title="パートナーには表示されません">
                              <i className="fa-solid fa-lock"></i> 自分専用
                            </span>
                          )}
                          <span style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: '1px' }}>{y}.{String(m).padStart(2, '0')}.{String(d).padStart(2, '0')}({day})</span>
                          <span className={styles.countdownBadge}>{countdownText}</span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', marginTop: '6px' }}>
                          {/* 左側：時間表示エリア（縦並び） */}
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minWidth: '65px', paddingRight: '12px', borderRight: '1px solid #eee' }}>
                            {e.isAllDay ? (
                              <span style={{ fontSize: '12px', color: '#7a5ba0', fontWeight: 'bold' }}>終日</span>
                            ) : (
                              <>
                                <span style={{ fontSize: '12px', color: '#7a5ba0', fontWeight: 'bold', lineHeight: 1.1 }}>{e.startTime || "時間未定"}</span>
                                {e.endTime && (
                                  <span style={{ fontSize: '10px', color: '#999', lineHeight: 1.1, marginTop: '2px' }}>{e.endTime}</span>
                                )}
                              </>
                            )}
                          </div>

                          {/* 右側：イベントタイトル */}
                          <span className={styles.notificationTitle} style={{ flex: 1 }}>{e.title}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {overdueTodos.length > 0 && (
              <div className={`${styles.notificationGroup} ${styles.groupOverdue}`}>
                <div className={styles.notificationHeader}>
                  <i className={`fa-solid fa-triangle-exclamation ${styles.notificationIcon}`} style={{ color: '#c62828' }}></i>
                  <span className={styles.notificationText} style={{ color: '#c62828' }}>
                    期限切れのTODO
                  </span>
                </div>
                <div className={styles.notificationItems}>
                  {overdueTodos.map(t => {
                    const isCouple = (t.type || "").trim().toLowerCase() === 'couple';
                    let badgeClass = styles.badgeCouple;
                    let typeLabel = "2人";
                    if (!isCouple) {
                      if (t.uid === user?.uid) {
                        badgeClass = styles.badgeMe;
                        typeLabel = userData?.nickname || "自分";
                      } else {
                        badgeClass = styles.badgePartner;
                        typeLabel = partnerData?.nickname || "パートナー";
                      }
                    }

                    const [y, m, d] = t.date!.split('-').map(Number);
                    const todoDateOnly = new Date(y, m - 1, d);
                    const days = ['日', '月', '火', '水', '木', '金', '土'];
                    const day = days[todoDateOnly.getDay()];
                    const todayVal = new Date();
                    todayVal.setHours(0, 0, 0, 0);
                    const diffTime = todayVal.getTime() - todoDateOnly.getTime();
                    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

                    const countdownText = `⚠️ 遅延(${diffDays}日)`;
                    const badgeStyle = { background: '#ffebee', color: '#c62828', borderColor: '#c62828' };

                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setEditingTodo(t);
                          setIsTodoModalOpen(true);
                        }}
                        className={styles.notificationSubItem}
                        style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', boxSizing: 'border-box', cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          className={styles.todoCheckbox}
                          checked={t.isCompleted}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleToggleCompleteTodo(t);
                          }}
                        />
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span className={`${styles.badge} ${badgeClass}`}>{typeLabel}</span>
                            {t.isPrivate && (
                              <span className={styles.badgePrivate} title="パートナーには表示されません">
                                <i className="fa-solid fa-lock"></i> 自分専用
                              </span>
                            )}
                            <span style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: '1px' }}>{y}.{String(m).padStart(2, '0')}.{String(d).padStart(2, '0')}({day})</span>
                            <span className={styles.countdownBadge} style={badgeStyle}>{countdownText}</span>
                          </div>
                          <span className={`${styles.notificationTitle} ${t.isCompleted ? styles.titleCompleted : ""}`}>{t.title}</span>
                        </div>
                        <button
                          className={styles.deleteTodoBtn}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTodo(t.id);
                          }}
                          title="TODOを削除"
                        >
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {upcomingTodos.length > 0 && (
              <div className={`${styles.notificationGroup} ${styles.groupTodo}`}>
                <div className={styles.notificationHeader}>
                  <i className={`fa-solid fa-list-check ${styles.notificationIcon}`} style={{ color: '#A0E7D2' }}></i>
                  <span className={styles.notificationText}>
                    直近のTODO
                  </span>
                </div>
                <div className={styles.notificationItems}>
                  {upcomingTodos.map(t => {
                    const isCouple = (t.type || "").trim().toLowerCase() === 'couple';
                    let badgeClass = styles.badgeCouple;
                    let typeLabel = "2人";
                    if (!isCouple) {
                      if (t.uid === user?.uid) {
                        badgeClass = styles.badgeMe;
                        typeLabel = userData?.nickname || "自分";
                      } else {
                        badgeClass = styles.badgePartner;
                        typeLabel = partnerData?.nickname || "パートナー";
                      }
                    }

                    const [y, m, d] = t.date!.split('-').map(Number);
                    const todoDateOnly = new Date(y, m - 1, d);
                    const days = ['日', '月', '火', '水', '木', '金', '土'];
                    const day = days[todoDateOnly.getDay()];
                    const todayVal = new Date();
                    todayVal.setHours(0, 0, 0, 0);
                    const diffTime = todoDateOnly.getTime() - todayVal.getTime();
                    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

                    let countdownText = `あと${diffDays}日`;
                    let badgeStyle: React.CSSProperties = {};
                    if (diffDays === 0) {
                      countdownText = "🎉 本日！";
                    } else if (diffDays === 1) {
                      countdownText = "✨ 明日！";
                    }

                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setEditingTodo(t);
                          setIsTodoModalOpen(true);
                        }}
                        className={styles.notificationSubItem}
                        style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', boxSizing: 'border-box', cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          className={styles.todoCheckbox}
                          checked={t.isCompleted}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleToggleCompleteTodo(t);
                          }}
                        />
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span className={`${styles.badge} ${badgeClass}`}>{typeLabel}</span>
                            {t.isPrivate && (
                              <span className={styles.badgePrivate} title="パートナーには表示されません">
                                <i className="fa-solid fa-lock"></i> 自分専用
                              </span>
                            )}
                            <span style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: '1px' }}>{y}.{String(m).padStart(2, '0')}.{String(d).padStart(2, '0')}({day})</span>
                            <span className={styles.countdownBadge} style={badgeStyle}>{countdownText}</span>
                          </div>
                          <span className={`${styles.notificationTitle} ${t.isCompleted ? styles.titleCompleted : ""}`}>{t.title}</span>
                        </div>
                        <button
                          className={styles.deleteTodoBtn}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTodo(t.id);
                          }}
                          title="TODOを削除"
                        >
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {noDeadlineTodos.length > 0 && (
              <div className={`${styles.notificationGroup} ${styles.groupNoDeadline}`}>
                <div className={styles.notificationHeader}>
                  <i className={`fa-solid fa-calendar-minus ${styles.notificationIcon}`} style={{ color: '#9B7CC3' }}></i>
                  <span className={styles.notificationText}>
                    期限なしのTODO
                  </span>
                </div>
                <div className={styles.notificationItems}>
                  {noDeadlineTodos.map(t => {
                    const isCouple = (t.type || "").trim().toLowerCase() === 'couple';
                    let badgeClass = styles.badgeCouple;
                    let typeLabel = "2人";
                    if (!isCouple) {
                      if (t.uid === user?.uid) {
                        badgeClass = styles.badgeMe;
                        typeLabel = userData?.nickname || "自分";
                      } else {
                        badgeClass = styles.badgePartner;
                        typeLabel = partnerData?.nickname || "パートナー";
                      }
                    }

                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          setEditingTodo(t);
                          setIsTodoModalOpen(true);
                        }}
                        className={styles.notificationSubItem}
                        style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', boxSizing: 'border-box', cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          className={styles.todoCheckbox}
                          checked={t.isCompleted}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleToggleCompleteTodo(t);
                          }}
                        />
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <span className={`${styles.badge} ${badgeClass}`}>{typeLabel}</span>
                            {t.isPrivate && (
                              <span className={styles.badgePrivate} title="パートナーには表示されません">
                                <i className="fa-solid fa-lock"></i> 自分専用
                              </span>
                            )}
                            <span className={styles.countdownBadge} style={{ background: '#f5f0fa', color: '#7a5ba0', borderColor: '#7a5ba0' }}>🏷️ 期限なし</span>
                          </div>
                          <span className={`${styles.notificationTitle} ${t.isCompleted ? styles.titleCompleted : ""}`}>{t.title}</span>
                        </div>
                        <button
                          className={styles.deleteTodoBtn}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTodo(t.id);
                          }}
                          title="TODOを削除"
                        >
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {!loading && upcomingAnniversaries.length > 0 && (
          <div className={styles.notificationList} style={{ marginBottom: '24px' }}>
            <div className={styles.notificationGroup}>
              <div className={styles.notificationHeader}>
                <i className={`fa-solid fa-cake-candles ${styles.notificationIcon}`} style={{ color: '#9B7CC3' }}></i>
                <span className={styles.notificationText}>
                  もうすぐ記念日
                </span>
              </div>
              <div className={styles.notificationItems}>
                {upcomingAnniversaries.map(a => {
                  const { diffDays, isToday } = getNextAnniversaryDiff(a.date);
                  let countdownText = `あと${diffDays}日`;
                  if (isToday) countdownText = "🎉 今日です！";
                  else if (diffDays === 1) countdownText = "✨ 明日！";

                  const displayDate = a.date.replace("-", "/"); // MM/DD

                  return (
                    <div key={a.id} className={styles.notificationSubItem} onClick={() => router.push('/anniversaries')} style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'flex-start', gap: '4px', width: '100%', boxSizing: 'border-box' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', color: '#666', fontFamily: 'monospace', fontWeight: 'bold', letterSpacing: '1px' }}>{displayDate}</span>
                        <span className={styles.countdownBadge} style={{ background: '#f3e5f5', color: '#9B7CC3' }}>{countdownText}</span>
                      </div>
                      <span className={styles.notificationTitle}>{a.title}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}



        <PhotoSlideshow
          photos={recentPhotos}
          albumsMap={albumsMap}
          myNickname={userData?.nickname || userData?.displayName || "自分"}
          partnerNickname={partnerData?.nickname || "パートナー"}
          partnerId={partnerData?.id || null}
          currentUserId={user?.uid || ""}
        />

        <div style={{ display: 'flex', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' }}>
          <DailyStatusCard
            user={userData as FirestoreUser}
            status={myDailyStatus}
            isMe={true}
            currentUser={userData as FirestoreUser}
            partnerUser={partnerData}
            onEdit={() => setIsDailyStatusModalOpen(true)}
            onOpenHistory={() => router.push('/status-history')}
            onStatusUpdate={handleStatusUpdate}
          />
          <DailyStatusCard
            user={partnerData}
            status={partnerDailyStatus}
            isMe={false}
            currentUser={userData as FirestoreUser}
            partnerUser={partnerData}
            onOpenHistory={() => router.push('/status-history')}
            onSavePartnerComment={handleSavePartnerComment}
            onStatusUpdate={handleStatusUpdate}
          />
        </div>

        {!loading && recentWishlist.length > 0 && (
          <div className={styles.notificationList} style={{ marginTop: '24px', marginBottom: '24px' }}>
            {(() => {
              const grouped: { uid: string; creatorName: string; items: Wishlist[] }[] = [];
              let currentGroup: { uid: string; creatorName: string; items: Wishlist[] } | null = null;

              recentWishlist.forEach((w) => {
                if (!currentGroup || currentGroup.uid !== w.uid) {
                  if (currentGroup) grouped.push(currentGroup);
                  currentGroup = {
                    uid: w.uid,
                    creatorName: w.uid === user?.uid
                      ? (userData?.nickname || userData?.displayName || "自分")
                      : (partnerData?.nickname || "パートナー"),
                    items: [w]
                  };
                } else {
                  currentGroup.items.push(w);
                }
              });
              if (currentGroup) grouped.push(currentGroup);

              return grouped.map((group, idx) => (
                <div key={idx} className={styles.notificationGroup}>
                  <div className={styles.notificationHeader}>
                    <i className={`fa-solid fa-gift ${styles.notificationIcon}`}></i>
                    <span className={styles.notificationText}>
                      {group.creatorName}がWishlistを追加しました
                    </span>
                  </div>
                  <div className={styles.notificationItems}>
                    {group.items.map(item => {
                      const wGroup = wishlistGroups.find(g => g.id === item.groupId);
                      const groupName = wGroup ? wGroup.name : '未分類';

                      let badgeClass = styles.badgeCouple;
                      let typeLabel = "2人";
                      if (item.type !== 'couple') {
                        if (item.uid === user?.uid) {
                          badgeClass = styles.badgeMe;
                          typeLabel = "自分";
                        } else {
                          badgeClass = styles.badgePartner;
                          typeLabel = partnerData?.nickname || "パートナー";
                        }
                      }

                      return (
                        <Link href="/wishlist?sort=createdAt_desc&filter=all" key={item.id} className={styles.notificationSubItem} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px', width: '100%', boxSizing: 'border-box' }}>
                          <div style={{ display: 'flex', gap: '6px', fontSize: '11px', color: '#999', alignItems: 'center' }}>
                            <span className={`${styles.badge} ${badgeClass}`}>{typeLabel}</span>
                            <span style={{ fontWeight: 'bold' }}>{groupName}</span>
                            {item.season && Array.isArray(item.season) && item.season.map((s) => (
                              <span key={s} className={`${styles.badge} ${styles.badgeSeason} ${styles[s]}`}>
                                {s === "spring" && "🌸 春"}
                                {s === "summer" && "☀️ 夏"}
                                {s === "autumn" && "🍁 秋"}
                                {s === "winter" && "❄️ 冬"}
                              </span>
                            ))}
                          </div>
                          <span className={styles.notificationTitle}>{item.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ));
            })()}
          </div>
        )}

        <div className={styles.menuGrid}>
          <Link href="/wishlist" className={`${styles.menuCard} ${styles.cardWish}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-gift"></i></span>
            <span className={styles.cardTitle}>Wishlist</span>
          </Link>
          <Link href="/todo" className={`${styles.menuCard} ${styles.cardTodo}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-list-check"></i></span>
            <span className={styles.cardTitle}>TODO</span>
          </Link>
          <Link href="/status-history" className={`${styles.menuCard} ${styles.cardHistory}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-clock-rotate-left"></i></span>
            <span className={styles.cardTitle}>過去の私たち</span>
          </Link>
          <Link href="/anniversaries" className={`${styles.menuCard} ${styles.cardAnniversary}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-cake-candles"></i></span>
            <span className={styles.cardTitle}>記念日</span>
          </Link>
          <Link href="/albums" className={`${styles.menuCard} ${styles.cardAlbum}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-images"></i></span>
            <span className={styles.cardTitle}>アルバム</span>
          </Link>
          <Link href="/investment" className={`${styles.menuCard} ${styles.cardInvestment}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-piggy-bank"></i></span>
            <span className={styles.cardTitle}>投資シミュレーション</span>
          </Link>
          <Link href="/settlement" className={`${styles.menuCard} ${styles.cardSettlement}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-hand-holding-dollar"></i></span>
            <span className={styles.cardTitle}>ワリカン</span>
          </Link>
          <Link href="/ideal-property" className={`${styles.menuCard} ${styles.cardIdealProperty}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-house-chimney-window"></i></span>
            <span className={styles.cardTitle}>理想の物件</span>
          </Link>
          <Link href="/budget" className={`${styles.menuCard} ${styles.cardBudget}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-wallet"></i></span>
            <span className={styles.cardTitle}>家計簿</span>
          </Link>
          <Link href="/memo" className={`${styles.menuCard} ${styles.cardMemo}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-note-sticky"></i></span>
            <span className={styles.cardTitle}>メモ</span>
          </Link>
          <Link href="/stock" className={`${styles.menuCard} ${styles.cardStock}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-cart-shopping"></i></span>
            <span className={styles.cardTitle}>買い足し</span>
          </Link>
        </div>
        <div className={styles.menuGrid}>
          <button className={`${styles.menuCard} ${styles.cardPartner}`} onClick={() => setActiveProfileModal('partner')}>
            <span className={styles.cardIcon}><i className="fa-solid fa-heart-pulse"></i></span>
            <span className={styles.cardTitle}>パートナーの情報を見る</span>
          </button>
          <button className={`${styles.menuCard} ${styles.cardMe}`} onClick={() => setActiveProfileModal('me')}>
            <span className={styles.cardIcon}><i className="fa-solid fa-user-pen"></i></span>
            <span className={styles.cardTitle}>自分の情報を見る</span>
          </button>
        </div>

        <div className={styles.menuGrid}>
          <Link href="/settings" className={`${styles.menuCard} ${styles.cardSettings}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-bell"></i></span>
            <span className={styles.cardTitle}>通知設定</span>
          </Link>
          <Link href="/settings/line-logs" className={`${styles.menuCard} ${styles.cardLineLogs}`}>
            <span className={styles.cardIcon}><i className="fa-solid fa-paper-plane"></i></span>
            <span className={styles.cardTitle}>LINE送信履歴</span>
          </Link>
        </div>


        <DailyStatusModal
          isOpen={isDailyStatusModalOpen}
          status={myDailyStatus}
          onClose={() => setIsDailyStatusModalOpen(false)}
          onSave={handleSaveDailyStatus}
          isSubmitting={isStatusSubmitting}
        />

        <GoalModal
          isOpen={isGoalModalOpen}
          nickname={userData?.nickname || userData?.displayName || "自分"}
          currentGoal={userData?.goal || ""}
          onClose={() => setIsGoalModalOpen(false)}
          onSave={handleSaveGoal}
          isSubmitting={isGoalSubmitting}
        />

        {isTodoModalOpen && (
          <TodoModal
            isOpen={isTodoModalOpen}
            todo={editingTodo}
            groups={todoGroups}
            currentUserId={user?.uid || ""}
            partnerUid={userData?.partnerUid}
            myNickname={userData?.nickname || "自分"}
            partnerNickname={partnerData?.nickname || "パートナー"}
            onClose={() => {
              setIsTodoModalOpen(false);
              setEditingTodo(null);
            }}
            onSave={handleSaveTodo}
            onDelete={handleDeleteTodo}
            onToggleComplete={handleToggleCompleteTodo}
            onCopy={handleCopyTodo}
            isSubmitting={isTodoSubmitting}
          />
        )}

        {/* 実際の収支登録モーダル */}
        {isActualBudgetModalOpen && user && (
          <ActualBudgetModal
            isOpen={isActualBudgetModalOpen}
            onClose={() => setIsActualBudgetModalOpen(false)}
            year={calendarYear}
            month={calendarMonth}
            currentUserId={user.uid}
            myNickname={userData?.nickname || userData?.displayName || "自分"}
            partnerUser={partnerData}
            partnerNickname={partnerData?.nickname || "パートナー"}
            onSuccess={handleActualBudgetSaved}
          />
        )}
      </div>
    </AuthGuard>
  );
}
