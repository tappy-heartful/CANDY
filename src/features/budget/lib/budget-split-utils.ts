export type BudgetSplitMode = "equal" | "ratio" | "amount";

export interface BudgetSplitItem {
  amount: number;
  uid: string;
  splitType?: "ratio" | "amount";
  splitRatio?: number;
  splitAmount?: number;
}

export interface BudgetSplitResult {
  /** 金額指定モードかどうか */
  isAmountMode: boolean;
  /** 折半 (比率50:50) かどうか */
  isEqual: boolean;
  /** 支払者・対象者 (item.uid) の負担・配分額 (円) */
  payerShare: number;
  /** もう一方の負担・配分額 (円) */
  otherShare: number;
  /** 支払者・対象者 (item.uid) の負担・配分率 (%) */
  payerRatio: number;
  /** もう一方の負担・配分率 (%) */
  otherRatio: number;
  /** ログインユーザー (currentUserId) の負担・配分額 (円) */
  myShare: number;
  /** パートナーの負担・配分額 (円) */
  partnerShare: number;
  /** ログインユーザー (currentUserId) の負担・配分率 (%) */
  myRatio: number;
  /** パートナーの負担・配分率 (%) */
  partnerRatio: number;
}

/**
 * 比率指定・金額指定の両方に対応し、支払者・相手・自分・パートナーの負担（配分）額と割合を算出する
 */
export function calculateBudgetSplit(
  item: BudgetSplitItem,
  currentUserId?: string
): BudgetSplitResult {
  const amount = item.amount || 0;
  const isAmountMode =
    item.splitType === "amount" &&
    typeof item.splitAmount === "number" &&
    !Number.isNaN(item.splitAmount);

  let payerShare: number;
  let otherShare: number;
  let payerRatio: number;
  let otherRatio: number;
  let isEqual: boolean;

  if (isAmountMode) {
    payerShare = item.splitAmount as number;
    otherShare = amount - payerShare;
    payerRatio = amount > 0 ? (payerShare / amount) * 100 : 50;
    otherRatio = amount > 0 ? (otherShare / amount) * 100 : 50;
    isEqual = false;
  } else {
    const ratio = item.splitRatio !== undefined ? item.splitRatio : 50;
    payerRatio = ratio;
    otherRatio = 100 - ratio;
    payerShare = amount * (payerRatio / 100);
    otherShare = amount * (otherRatio / 100);
    isEqual = ratio === 50;
  }

  const isMe = currentUserId ? item.uid === currentUserId : true;
  const myShare = isMe ? payerShare : otherShare;
  const partnerShare = isMe ? otherShare : payerShare;
  const myRatio = isMe ? payerRatio : otherRatio;
  const partnerRatio = isMe ? otherRatio : payerRatio;

  return {
    isAmountMode,
    isEqual,
    payerShare,
    otherShare,
    payerRatio,
    otherRatio,
    myShare,
    partnerShare,
    myRatio,
    partnerRatio,
  };
}

/**
 * 金額を日本円フォーマット（端数がある場合は小数1桁まで表示）
 */
export function formatYen(amount: number): string {
  const rounded = Math.round(amount * 10) / 10;
  return `¥${rounded.toLocaleString()}`;
}

/**
 * PCテーブル列用の負担・配分表示テキスト
 */
export function formatSplitSummaryPC(
  item: BudgetSplitItem,
  currentUserId?: string
): string {
  const split = calculateBudgetSplit(item, currentUserId);
  if (split.isAmountMode) {
    return `自分:${formatYen(split.myShare)} / 相手:${formatYen(split.partnerShare)}`;
  }
  if (split.isEqual) {
    return "折半";
  }
  return `自分:${split.myRatio}% / 相手:${split.partnerRatio}%`;
}

/**
 * スマホカード用のコンパクトな負担・配分表示テキスト
 */
export function formatSplitSummaryMobile(
  item: BudgetSplitItem,
  currentUserId?: string
): string {
  const split = calculateBudgetSplit(item, currentUserId);
  if (split.isAmountMode) {
    return `自分:${formatYen(split.myShare)} / 相手:${formatYen(split.partnerShare)}`;
  }
  if (split.isEqual) {
    return "折半";
  }
  const isMe = currentUserId ? item.uid === currentUserId : true;
  return isMe ? `自分:${split.payerRatio}%` : `相手:${split.payerRatio}%`;
}

/**
 * フォーム送信時の負担・配分バリデーションと保存用ペイロード算出
 */
export function resolveSplitPayload(params: {
  splitMode: BudgetSplitMode;
  totalAmount: number;
  targetUid: string;
  currentUserId: string;
  myRatio: number | "";
  partnerRatio: number | "";
  myAmount: number | "";
  partnerAmount: number | "";
  isIncome: boolean;
}):
  | {
      ok: true;
      splitType: "ratio" | "amount";
      splitRatio: number;
      splitAmount?: number;
    }
  | {
      ok: false;
      errorMessage: string;
    } {
  const {
    splitMode,
    totalAmount,
    targetUid,
    currentUserId,
    myRatio,
    partnerRatio,
    myAmount,
    partnerAmount,
    isIncome,
  } = params;

  if (splitMode === "equal") {
    return {
      ok: true,
      splitType: "ratio",
      splitRatio: 50,
    };
  }

  if (splitMode === "ratio") {
    const rMy = Number(myRatio) || 0;
    const rPartner = Number(partnerRatio) || 0;
    if (rMy < 0 || rPartner < 0 || rMy + rPartner !== 100) {
      return {
        ok: false,
        errorMessage: isIncome
          ? "配分割合の合計が100%になるよう設定してください。"
          : "負担割合の合計が100%になるよう設定してください。",
      };
    }
    const splitRatio = targetUid === currentUserId ? rMy : rPartner;
    return {
      ok: true,
      splitType: "ratio",
      splitRatio,
    };
  }

  // splitMode === "amount"
  const aMy = myAmount === "" ? 0 : Number(myAmount);
  const aPartner = partnerAmount === "" ? 0 : Number(partnerAmount);

  if (Number.isNaN(aMy) || Number.isNaN(aPartner) || aMy < 0 || aPartner < 0) {
    return {
      ok: false,
      errorMessage: isIncome
        ? "配分金額は0円以上の数値で入力してください。"
        : "負担金額は0円以上の数値で入力してください。",
    };
  }

  if (aMy + aPartner !== totalAmount) {
    return {
      ok: false,
      errorMessage: isIncome
        ? `配分金額の合計が全体の金額（${formatYen(totalAmount)}）と一致するよう設定してください。`
        : `負担金額の合計が全体の金額（${formatYen(totalAmount)}）と一致するよう設定してください。`,
    };
  }

  const splitAmount = targetUid === currentUserId ? aMy : aPartner;
  // 互換用の参考割合も算出（計算時は splitType === "amount" が優先される）
  const splitRatio =
    totalAmount > 0 ? Math.round((splitAmount / totalAmount) * 10000) / 100 : 50;

  return {
    ok: true,
    splitType: "amount",
    splitRatio,
    splitAmount,
  };
}

/**
 * 合計金額から均等折半の整数金額ペアを算出する
 */
export function getEqualSplitAmounts(totalAmount: number): {
  myAmount: number;
  partnerAmount: number;
} {
  if (!totalAmount || totalAmount <= 0) {
    return { myAmount: 0, partnerAmount: 0 };
  }
  const myAmount = Math.ceil(totalAmount / 2);
  const partnerAmount = totalAmount - myAmount;
  return { myAmount, partnerAmount };
}
