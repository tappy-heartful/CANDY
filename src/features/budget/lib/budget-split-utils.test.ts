import { describe, it, expect } from "vitest";
import {
  calculateBudgetSplit,
  formatSplitSummaryPC,
  formatSplitSummaryMobile,
  resolveSplitPayload,
  getEqualSplitAmounts,
  formatYen,
} from "./budget-split-utils";

describe("budget-split-utils", () => {
  const MY_UID = "user_me";
  const PARTNER_UID = "user_partner";

  describe("calculateBudgetSplit", () => {
    it("splitType未設定（既存データ互換）・splitRatio未設定の場合は50:50折半として算出する", () => {
      const res = calculateBudgetSplit(
        { amount: 3000, uid: MY_UID },
        MY_UID
      );
      expect(res.isAmountMode).toBe(false);
      expect(res.isEqual).toBe(true);
      expect(res.myShare).toBe(1500);
      expect(res.partnerShare).toBe(1500);
      expect(res.myRatio).toBe(50);
      expect(res.partnerRatio).toBe(50);
    });

    it("比率指定で自分が支払者(70%)の場合、自分70%・相手30%を算出する", () => {
      const res = calculateBudgetSplit(
        { amount: 10000, uid: MY_UID, splitType: "ratio", splitRatio: 70 },
        MY_UID
      );
      expect(res.isAmountMode).toBe(false);
      expect(res.isEqual).toBe(false);
      expect(res.myShare).toBe(7000);
      expect(res.partnerShare).toBe(3000);
      expect(res.myRatio).toBe(70);
      expect(res.partnerRatio).toBe(30);
    });

    it("比率指定でパートナーが支払者(80%)の場合、自分20%・パートナー80%を算出する", () => {
      const res = calculateBudgetSplit(
        { amount: 10000, uid: PARTNER_UID, splitType: "ratio", splitRatio: 80 },
        MY_UID
      );
      expect(res.myShare).toBe(2000);
      expect(res.partnerShare).toBe(8000);
      expect(res.myRatio).toBe(20);
      expect(res.partnerRatio).toBe(80);
    });

    it("金額指定で自分が支払者(2,000円 / 合計3,500円)の場合、誤差なく円単位で算出する", () => {
      const res = calculateBudgetSplit(
        {
          amount: 3500,
          uid: MY_UID,
          splitType: "amount",
          splitAmount: 2000,
          splitRatio: 57.14,
        },
        MY_UID
      );
      expect(res.isAmountMode).toBe(true);
      expect(res.isEqual).toBe(false);
      expect(res.myShare).toBe(2000);
      expect(res.partnerShare).toBe(1500);
      expect(res.myRatio).toBeCloseTo((2000 / 3500) * 100, 5);
      expect(res.partnerRatio).toBeCloseTo((1500 / 3500) * 100, 5);
    });

    it("金額指定でパートナーが支払者(1,200円 / 合計3,501円)の場合、自分2,301円・相手1,200円になる", () => {
      const res = calculateBudgetSplit(
        {
          amount: 3501,
          uid: PARTNER_UID,
          splitType: "amount",
          splitAmount: 1200,
        },
        MY_UID
      );
      expect(res.isAmountMode).toBe(true);
      expect(res.myShare).toBe(2301);
      expect(res.partnerShare).toBe(1200);
    });

    it("金額指定で全額相手負担(splitAmount = 0)の場合も正しく0円と全額を算出する", () => {
      const res = calculateBudgetSplit(
        {
          amount: 4200,
          uid: MY_UID,
          splitType: "amount",
          splitAmount: 0,
        },
        MY_UID
      );
      expect(res.isAmountMode).toBe(true);
      expect(res.myShare).toBe(0);
      expect(res.partnerShare).toBe(4200);
      expect(res.myRatio).toBe(0);
      expect(res.partnerRatio).toBe(100);
    });
  });

  describe("formatSplitSummaryPC & formatSplitSummaryMobile", () => {
    it("折半時はPC・スマホともに「折半」を返す", () => {
      const item = { amount: 5000, uid: MY_UID, splitRatio: 50 };
      expect(formatSplitSummaryPC(item, MY_UID)).toBe("折半");
      expect(formatSplitSummaryMobile(item, MY_UID)).toBe("折半");
    });

    it("金額指定時は円表記で双方の負担額を返す", () => {
      const item = {
        amount: 3500,
        uid: MY_UID,
        splitType: "amount" as const,
        splitAmount: 2000,
      };
      expect(formatSplitSummaryPC(item, MY_UID)).toBe("自分:¥2,000 / 相手:¥1,500");
      expect(formatSplitSummaryMobile(item, MY_UID)).toBe("自分:¥2,000 / 相手:¥1,500");
    });

    it("比率指定時は%表記を返す", () => {
      const item = {
        amount: 10000,
        uid: PARTNER_UID,
        splitType: "ratio" as const,
        splitRatio: 70,
      };
      expect(formatSplitSummaryPC(item, MY_UID)).toBe("自分:30% / 相手:70%");
      expect(formatSplitSummaryMobile(item, MY_UID)).toBe("相手:70%");
    });
  });

  describe("resolveSplitPayload", () => {
    it("折半モードでは splitType='ratio', splitRatio=50 を返す", () => {
      const res = resolveSplitPayload({
        splitMode: "equal",
        totalAmount: 5000,
        targetUid: MY_UID,
        currentUserId: MY_UID,
        myRatio: 30,
        partnerRatio: 70,
        myAmount: "",
        partnerAmount: "",
        isIncome: false,
      });
      expect(res).toEqual({ ok: true, splitType: "ratio", splitRatio: 50 });
    });

    it("比率モードで合計が100%でない場合はバリデーションエラーを返す", () => {
      const resExpense = resolveSplitPayload({
        splitMode: "ratio",
        totalAmount: 5000,
        targetUid: MY_UID,
        currentUserId: MY_UID,
        myRatio: 60,
        partnerRatio: 30,
        myAmount: "",
        partnerAmount: "",
        isIncome: false,
      });
      expect(resExpense.ok).toBe(false);
      if (!resExpense.ok) {
        expect(resExpense.errorMessage).toContain("負担割合の合計が100%");
      }

      const resIncome = resolveSplitPayload({
        splitMode: "ratio",
        totalAmount: 5000,
        targetUid: MY_UID,
        currentUserId: MY_UID,
        myRatio: 60,
        partnerRatio: 30,
        myAmount: "",
        partnerAmount: "",
        isIncome: true,
      });
      expect(resIncome.ok).toBe(false);
      if (!resIncome.ok) {
        expect(resIncome.errorMessage).toContain("配分割合の合計が100%");
      }
    });

    it("金額モードで合計が一致する場合、支払者(targetUid)の金額を splitAmount として返す", () => {
      const resMe = resolveSplitPayload({
        splitMode: "amount",
        totalAmount: 3500,
        targetUid: MY_UID,
        currentUserId: MY_UID,
        myRatio: 50,
        partnerRatio: 50,
        myAmount: 2000,
        partnerAmount: 1500,
        isIncome: false,
      });
      expect(resMe.ok).toBe(true);
      if (resMe.ok) {
        expect(resMe.splitType).toBe("amount");
        expect(resMe.splitAmount).toBe(2000);
        expect(resMe.splitRatio).toBe(57.14);
      }

      const resPartner = resolveSplitPayload({
        splitMode: "amount",
        totalAmount: 3500,
        targetUid: PARTNER_UID,
        currentUserId: MY_UID,
        myRatio: 50,
        partnerRatio: 50,
        myAmount: 2000,
        partnerAmount: 1500,
        isIncome: false,
      });
      expect(resPartner.ok).toBe(true);
      if (resPartner.ok) {
        expect(resPartner.splitType).toBe("amount");
        expect(resPartner.splitAmount).toBe(1500);
        expect(resPartner.splitRatio).toBe(42.86);
      }
    });

    it("金額モードで合計が全体金額と一致しない場合はエラーを返す", () => {
      const res = resolveSplitPayload({
        splitMode: "amount",
        totalAmount: 3500,
        targetUid: MY_UID,
        currentUserId: MY_UID,
        myRatio: 50,
        partnerRatio: 50,
        myAmount: 2000,
        partnerAmount: 1000,
        isIncome: false,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorMessage).toContain("¥3,500");
      }
    });

    it("金額モードで負の金額が入力された場合はエラーを返す", () => {
      const res = resolveSplitPayload({
        splitMode: "amount",
        totalAmount: 3500,
        targetUid: MY_UID,
        currentUserId: MY_UID,
        myRatio: 50,
        partnerRatio: 50,
        myAmount: -500,
        partnerAmount: 4000,
        isIncome: false,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorMessage).toContain("0円以上");
      }
    });
  });

  describe("getEqualSplitAmounts & formatYen", () => {
    it("偶数・奇数・0円に対して合計が一致する整数ペアを返す", () => {
      expect(getEqualSplitAmounts(3000)).toEqual({ myAmount: 1500, partnerAmount: 1500 });
      expect(getEqualSplitAmounts(3501)).toEqual({ myAmount: 1751, partnerAmount: 1750 });
      expect(getEqualSplitAmounts(0)).toEqual({ myAmount: 0, partnerAmount: 0 });
    });

    it("formatYenはカンマ区切り・小数第1位丸めでフォーマットする", () => {
      expect(formatYen(12345)).toBe("¥12,345");
      expect(formatYen(1750.5)).toBe("¥1,750.5");
    });
  });
});
