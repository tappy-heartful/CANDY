import { describe, it, expect } from "vitest";
import {
  getDaysDiff,
  shiftDateString,
  calculateDefaultRecurrenceEndDate,
  getRecurrenceOptionTexts,
  generateRecurrenceDates,
} from "./recurrence";

describe("recurrence (繰り返し日付生成ユーティリティ)", () => {
  describe("getDaysDiff & shiftDateString", () => {
    it("2つの日付の日数差を正確に計算し、前後シフトできる", () => {
      expect(getDaysDiff("2026-12-08", "2026-12-15")).toBe(7);
      expect(getDaysDiff("2026-12-15", "2026-12-08")).toBe(-7);
      expect(shiftDateString("2026-12-08", 7)).toBe("2026-12-15");
      expect(shiftDateString("2026-12-01", -1)).toBe("2026-11-30");
    });
  });

  describe("calculateDefaultRecurrenceEndDate", () => {
    it("単位ごとのデフォルト終了日（日+7日 / 週+1ヶ月 / 月+1年 / 年+5年）を返す", () => {
      expect(calculateDefaultRecurrenceEndDate("2026-12-08", "day")).toBe("2026-12-15");
      expect(calculateDefaultRecurrenceEndDate("2026-12-08", "week")).toBe("2027-01-08");
      expect(calculateDefaultRecurrenceEndDate("2026-12-08", "month")).toBe("2027-12-08");
      expect(calculateDefaultRecurrenceEndDate("2026-12-08", "year")).toBe("2031-12-08");
    });
  });

  describe("getRecurrenceOptionTexts", () => {
    it("月次・年次の日本語オプションラベルを正確に生成する (2026-12-08は第2火曜日)", () => {
      const texts = getRecurrenceOptionTexts("2026-12-08");
      expect(texts.dayOfMonth).toBe("毎月8日");
      expect(texts.dayOfWeek).toBe("毎月第2火曜日");
      expect(texts.dayOfYear).toBe("毎年12月8日");
      expect(texts.dayOfWeekOfYear).toBe("毎年12月第2火曜日");
    });
  });

  describe("generateRecurrenceDates", () => {
    it("日単位（2日ごと）で終了日までの日付を生成する", () => {
      const dates = generateRecurrenceDates("2026-12-01", {
        interval: 2,
        unit: "day",
        endDate: "2026-12-07",
      });
      expect(dates).toEqual(["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-07"]);
    });

    it("週単位（毎週）で日付を生成する", () => {
      const dates = generateRecurrenceDates("2026-12-01", {
        interval: 1,
        unit: "week",
        endDate: "2026-12-22",
      });
      expect(dates).toEqual(["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22"]);
    });

    it("月単位（毎月N日）で月末31日指定時に短い月は末日へ丸める", () => {
      const dates = generateRecurrenceDates("2026-01-31", {
        interval: 1,
        unit: "month",
        monthlyOption: "dayOfMonth",
        endDate: "2026-04-30",
      });
      expect(dates).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
    });

    it("月単位（毎月第X曜日）で正しく第2火曜日を生成する", () => {
      // 2026-12-08 は第2火曜日 -> 2027-01-12(第2火), 2027-02-09(第2火)
      const dates = generateRecurrenceDates("2026-12-08", {
        interval: 1,
        unit: "month",
        monthlyOption: "dayOfWeek",
        endDate: "2027-02-28",
      });
      expect(dates).toEqual(["2026-12-08", "2027-01-12", "2027-02-09"]);
    });

    it("年単位（毎年M月N日）でうるう年2/29指定時は平年2/28に丸める", () => {
      const dates = generateRecurrenceDates("2024-02-29", {
        interval: 1,
        unit: "year",
        yearlyOption: "dayOfYear",
        endDate: "2028-03-01",
      });
      expect(dates).toEqual([
        "2024-02-29",
        "2025-02-28",
        "2026-02-28",
        "2027-02-28",
        "2028-02-29",
      ]);
    });

    it("終了日が開始日より前の場合は開始日1件のみ返す", () => {
      const dates = generateRecurrenceDates("2026-12-10", {
        interval: 1,
        unit: "day",
        endDate: "2026-12-05",
      });
      expect(dates).toEqual(["2026-12-10"]);
    });
  });
});
