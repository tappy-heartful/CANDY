export type RecurrenceUnit = "day" | "week" | "month" | "year";
export type MonthlyRecurrenceOption = "dayOfMonth" | "dayOfWeek";
export type YearlyRecurrenceOption = "dayOfYear" | "dayOfWeekOfYear";
export type RecurrenceTargetRange = "only" | "all";

export interface RecurrenceConfig {
  interval: number;
  unit: RecurrenceUnit;
  monthlyOption?: MonthlyRecurrenceOption;
  yearlyOption?: YearlyRecurrenceOption;
  endDate: string;
}

const padZero = (n: number) => String(n).padStart(2, "0");

/**
 * "YYYY-MM-DD" をローカル時刻の Date (00:00:00) に安全にパースする
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Date を "YYYY-MM-DD" 文字列にフォーマットする
 */
export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${padZero(date.getMonth() + 1)}-${padZero(date.getDate())}`;
}

/**
 * 2つの日付文字列 ("YYYY-MM-DD") の日数差 (dateStr2 - dateStr1) を算出する
 */
export function getDaysDiff(dateStr1: string, dateStr2: string): number {
  const d1 = parseLocalDate(dateStr1);
  const d2 = parseLocalDate(dateStr2);
  const diffTime = d2.getTime() - d1.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 日付文字列 ("YYYY-MM-DD") を指定日数シフトした文字列を返す
 */
export function shiftDateString(dateStr: string, diffDays: number): string {
  if (!dateStr) return "";
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + diffDays);
  return formatLocalDate(date);
}

/**
 * 開始日と繰り返し単位からデフォルトの繰り返し終了日を算出する
 */
export function calculateDefaultRecurrenceEndDate(
  start: string,
  unit: RecurrenceUnit
): string {
  if (!start) return "";
  const date = parseLocalDate(start);
  if (unit === "day") {
    date.setDate(date.getDate() + 7);
  } else if (unit === "week") {
    date.setMonth(date.getMonth() + 1);
  } else if (unit === "month") {
    date.setFullYear(date.getFullYear() + 1);
  } else if (unit === "year") {
    date.setFullYear(date.getFullYear() + 5);
  }
  return formatLocalDate(date);
}

/**
 * 月次・年次繰り返しラジオボタン用の表示テキストを生成する
 */
export function getRecurrenceOptionTexts(startDate: string): {
  dayOfMonth: string;
  dayOfWeek: string;
  dayOfYear: string;
  dayOfWeekOfYear: string;
} {
  if (!startDate) {
    return { dayOfMonth: "", dayOfWeek: "", dayOfYear: "", dayOfWeekOfYear: "" };
  }
  const date = parseLocalDate(startDate);
  const day = date.getDate();
  const month = date.getMonth() + 1;
  const weekNum = Math.ceil(day / 7);
  const days = ["日", "月", "火", "水", "木", "金", "土"];
  const dayOfWeekStr = days[date.getDay()];

  return {
    dayOfMonth: `毎月${day}日`,
    dayOfWeek: `毎月第${weekNum}${dayOfWeekStr}曜日`,
    dayOfYear: `毎年${month}月${day}日`,
    dayOfWeekOfYear: `毎年${month}月第${weekNum}${dayOfWeekStr}曜日`,
  };
}

/**
 * 開始日と繰り返し設定から対象日付配列 ("YYYY-MM-DD"[]) を生成する
 */
export function generateRecurrenceDates(
  startDate: string,
  config: RecurrenceConfig
): string[] {
  if (!startDate) return [];
  if (!config.endDate || config.endDate < startDate) return [startDate];

  const interval = Math.max(1, Math.floor(config.interval || 1));
  const dates: string[] = [startDate];
  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const baseDate = new Date(startYear, startMonth - 1, startDay);

  const baseDayOfWeek = baseDate.getDay();
  const baseWeekNum = Math.ceil(startDay / 7);

  // 無限ループ防止用の最大件数リミット（最大1000件）
  const maxSafetyLimit = 1000;

  for (let i = 1; i < maxSafetyLimit; i++) {
    const nextDate = new Date(startYear, startMonth - 1, startDay);
    let nextDateStr = "";

    if (config.unit === "day") {
      nextDate.setDate(baseDate.getDate() + i * interval);
      nextDateStr = formatLocalDate(nextDate);
    } else if (config.unit === "week") {
      nextDate.setDate(baseDate.getDate() + i * interval * 7);
      nextDateStr = formatLocalDate(nextDate);
    } else if (config.unit === "month") {
      const targetMonth = startMonth - 1 + i * interval;
      if (config.monthlyOption === "dayOfWeek") {
        // 毎月第X曜日
        const tempDate = new Date(startYear, targetMonth, 1);
        const firstDayOfWeek = tempDate.getDay();
        let firstTargetDay = 1 + (baseDayOfWeek - firstDayOfWeek);
        if (firstTargetDay <= 0) firstTargetDay += 7;
        const targetDay = firstTargetDay + (baseWeekNum - 1) * 7;
        const lastDayOfMonth = new Date(startYear, targetMonth + 1, 0).getDate();
        const finalDay = targetDay > lastDayOfMonth ? targetDay - 7 : targetDay;
        const finalDate = new Date(startYear, targetMonth, finalDay);
        nextDateStr = formatLocalDate(finalDate);
      } else {
        // 毎月N日（月末日を超える場合はその月の最終日）
        const lastDayOfMonth = new Date(startYear, targetMonth + 1, 0).getDate();
        const finalDay = startDay > lastDayOfMonth ? lastDayOfMonth : startDay;
        const finalDate = new Date(startYear, targetMonth, finalDay);
        nextDateStr = formatLocalDate(finalDate);
      }
    } else if (config.unit === "year") {
      const targetYear = startYear + i * interval;
      if (config.yearlyOption === "dayOfWeekOfYear") {
        // 毎年M月第X曜日
        const tempDate = new Date(targetYear, startMonth - 1, 1);
        const firstDayOfWeek = tempDate.getDay();
        let firstTargetDay = 1 + (baseDayOfWeek - firstDayOfWeek);
        if (firstTargetDay <= 0) firstTargetDay += 7;
        const targetDay = firstTargetDay + (baseWeekNum - 1) * 7;
        const lastDayOfMonth = new Date(targetYear, startMonth, 0).getDate();
        const finalDay = targetDay > lastDayOfMonth ? targetDay - 7 : targetDay;
        const finalDate = new Date(targetYear, startMonth - 1, finalDay);
        nextDateStr = formatLocalDate(finalDate);
      } else {
        // 毎年M月N日（うるう年2/29等は2/28に丸め）
        const lastDayOfMonth = new Date(targetYear, startMonth, 0).getDate();
        const finalDay = startDay > lastDayOfMonth ? lastDayOfMonth : startDay;
        const finalDate = new Date(targetYear, startMonth - 1, finalDay);
        nextDateStr = formatLocalDate(finalDate);
      }
    }

    if (nextDateStr > config.endDate) {
      break;
    }
    dates.push(nextDateStr);
  }
  return dates;
}

/**
 * 繰り返しグループ識別子 (recurrenceId) を生成する
 */
export function generateRecurrenceId(): string {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  );
}
