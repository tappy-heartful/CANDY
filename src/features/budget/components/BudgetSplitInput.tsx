"use client";

import React from "react";
import { BudgetSplitMode, formatYen, getEqualSplitAmounts } from "../lib/budget-split-utils";
import styles from "./BudgetSplitInput.module.css";

interface BudgetSplitInputProps {
  radioName: string;
  isIncome: boolean;
  totalAmount: number | "";
  myName: string;
  partnerName: string;
  hasPartner?: boolean;
  splitMode: BudgetSplitMode;
  onSplitModeChange: (mode: BudgetSplitMode) => void;
  myRatio: number | "";
  partnerRatio: number | "";
  onMyRatioChange: (val: number | "") => void;
  onPartnerRatioChange: (val: number | "") => void;
  myAmount: number | "";
  partnerAmount: number | "";
  onMyAmountChange: (val: number | "") => void;
  onPartnerAmountChange: (val: number | "") => void;
  theme?: "purple" | "pink";
}

export default function BudgetSplitInput({
  radioName,
  isIncome,
  totalAmount,
  myName,
  partnerName,
  hasPartner = true,
  splitMode,
  onSplitModeChange,
  myRatio,
  partnerRatio,
  onMyRatioChange,
  onPartnerRatioChange,
  myAmount,
  partnerAmount,
  onMyAmountChange,
  onPartnerAmountChange,
  theme = "purple",
}: BudgetSplitInputProps) {
  const numericTotal = typeof totalAmount === "number" && !Number.isNaN(totalAmount) ? totalAmount : 0;

  const handleModeSwitch = (nextMode: BudgetSplitMode) => {
    onSplitModeChange(nextMode);
    if (nextMode === "amount") {
      // 金額指定に切り替えた際、未入力または合計不一致なら現在の金額を元に折半額を自動セット
      const curMy = typeof myAmount === "number" ? myAmount : 0;
      const curPartner = typeof partnerAmount === "number" ? partnerAmount : 0;
      const isEmpty = myAmount === "" && partnerAmount === "";
      if (numericTotal > 0 && (isEmpty || curMy + curPartner !== numericTotal)) {
        const { myAmount: eqMy, partnerAmount: eqPartner } = getEqualSplitAmounts(numericTotal);
        onMyAmountChange(eqMy);
        onPartnerAmountChange(eqPartner);
      }
    }
  };

  const handleMyAmountInput = (raw: string) => {
    const val = raw === "" ? "" : Number(raw);
    onMyAmountChange(val);
    if (typeof val === "number" && !Number.isNaN(val) && numericTotal > 0) {
      onPartnerAmountChange(Math.max(0, numericTotal - val));
    }
  };

  const handlePartnerAmountInput = (raw: string) => {
    const val = raw === "" ? "" : Number(raw);
    onPartnerAmountChange(val);
    if (typeof val === "number" && !Number.isNaN(val) && numericTotal > 0) {
      onMyAmountChange(Math.max(0, numericTotal - val));
    }
  };

  const handleQuickFull = (who: "my" | "partner" | "equal") => {
    if (numericTotal <= 0) return;
    if (who === "my") {
      onMyAmountChange(numericTotal);
      onPartnerAmountChange(0);
    } else if (who === "partner") {
      onMyAmountChange(0);
      onPartnerAmountChange(numericTotal);
    } else {
      const { myAmount: eqMy, partnerAmount: eqPartner } = getEqualSplitAmounts(numericTotal);
      onMyAmountChange(eqMy);
      onPartnerAmountChange(eqPartner);
    }
  };

  const enteredMyAmt = typeof myAmount === "number" && !Number.isNaN(myAmount) ? myAmount : 0;
  const enteredPartnerAmt = typeof partnerAmount === "number" && !Number.isNaN(partnerAmount) ? partnerAmount : 0;
  const enteredSum = enteredMyAmt + enteredPartnerAmt;
  const amountDiff = numericTotal - enteredSum;

  const containerClass = `${styles.container} ${theme === "pink" ? styles.themePink : styles.themePurple}`;

  return (
    <div className={containerClass}>
      <label className={styles.label}>
        {isIncome ? "配分設定 (受取・権利の分け方)" : "負担設定 (割り方)"}
      </label>

      <div className={styles.modeSelector}>
        <label className={`${styles.modeOption} ${splitMode === "equal" ? styles.modeOptionActive : ""}`}>
          <input
            type="radio"
            name={radioName}
            value="equal"
            checked={splitMode === "equal"}
            onChange={() => handleModeSwitch("equal")}
          />
          <span>折半 (5:5)</span>
        </label>

        <label className={`${styles.modeOption} ${splitMode === "ratio" ? styles.modeOptionActive : ""}`}>
          <input
            type="radio"
            name={radioName}
            value="ratio"
            checked={splitMode === "ratio"}
            onChange={() => handleModeSwitch("ratio")}
          />
          <span>比率で指定 (%)</span>
        </label>

        <label className={`${styles.modeOption} ${splitMode === "amount" ? styles.modeOptionActive : ""}`}>
          <input
            type="radio"
            name={radioName}
            value="amount"
            checked={splitMode === "amount"}
            onChange={() => handleModeSwitch("amount")}
          />
          <span>金額で指定 (円)</span>
        </label>
      </div>

      {/* 比率で指定 */}
      {splitMode === "ratio" && (
        <div className={styles.inputsBox}>
          <div className={styles.inputsRow}>
            <div className={styles.inputField}>
              <span className={styles.personLabel}>{myName}:</span>
              <div className={styles.inputWithUnit}>
                <input
                  type="number"
                  className={styles.ratioInput}
                  min="0"
                  max="100"
                  value={myRatio}
                  placeholder="50"
                  onChange={(e) => {
                    const val = e.target.value !== "" ? Number(e.target.value) : "";
                    onMyRatioChange(val);
                    if (typeof val === "number" && val >= 0 && val <= 100) {
                      onPartnerRatioChange(100 - val);
                    }
                  }}
                />
                <span className={styles.unit}>%</span>
              </div>
            </div>

            {hasPartner && (
              <div className={styles.inputField}>
                <span className={styles.personLabel}>{partnerName}:</span>
                <div className={styles.inputWithUnit}>
                  <input
                    type="number"
                    className={styles.ratioInput}
                    min="0"
                    max="100"
                    value={partnerRatio}
                    placeholder="50"
                    onChange={(e) => {
                      const val = e.target.value !== "" ? Number(e.target.value) : "";
                      onPartnerRatioChange(val);
                      if (typeof val === "number" && val >= 0 && val <= 100) {
                        onMyRatioChange(100 - val);
                      }
                    }}
                  />
                  <span className={styles.unit}>%</span>
                </div>
              </div>
            )}
          </div>
          {numericTotal > 0 && (
            <div className={styles.previewHint}>
              計算目安: {myName} {formatYen(numericTotal * ((Number(myRatio) || 0) / 100))}
              {hasPartner && ` / ${partnerName} ${formatYen(numericTotal * ((Number(partnerRatio) || 0) / 100))}`}
            </div>
          )}
        </div>
      )}

      {/* 金額で指定 */}
      {splitMode === "amount" && (
        <div className={styles.inputsBox}>
          <div className={styles.amountInputsGrid}>
            <div className={styles.amountField}>
              <span className={styles.personLabel}>{myName}:</span>
              <div className={styles.inputWithUnit}>
                <input
                  type="number"
                  className={styles.amountInput}
                  min="0"
                  value={myAmount}
                  placeholder="0"
                  onChange={(e) => handleMyAmountInput(e.target.value)}
                />
                <span className={styles.unit}>円</span>
              </div>
            </div>

            {hasPartner && (
              <div className={styles.amountField}>
                <span className={styles.personLabel}>{partnerName}:</span>
                <div className={styles.inputWithUnit}>
                  <input
                    type="number"
                    className={styles.amountInput}
                    min="0"
                    value={partnerAmount}
                    placeholder="0"
                    onChange={(e) => handlePartnerAmountInput(e.target.value)}
                  />
                  <span className={styles.unit}>円</span>
                </div>
              </div>
            )}
          </div>

          {numericTotal > 0 ? (
            <>
              <div className={styles.quickBtnRow}>
                <button
                  type="button"
                  className={styles.quickBtn}
                  onClick={() => handleQuickFull("equal")}
                >
                  折半に戻す
                </button>
                <button
                  type="button"
                  className={styles.quickBtn}
                  onClick={() => handleQuickFull("my")}
                >
                  {myName}全額
                </button>
                {hasPartner && (
                  <button
                    type="button"
                    className={styles.quickBtn}
                    onClick={() => handleQuickFull("partner")}
                  >
                    {partnerName}全額
                  </button>
                )}
              </div>
              <div
                className={`${styles.amountStatus} ${
                  amountDiff === 0 ? styles.amountStatusOk : styles.amountStatusDiff
                }`}
              >
                {amountDiff === 0 ? (
                  <>
                    <i className="fa-solid fa-circle-check"></i>
                    <span>
                      合計 {formatYen(enteredSum)}（全体の金額と一致しています✨）
                    </span>
                  </>
                ) : amountDiff > 0 ? (
                  <>
                    <i className="fa-solid fa-circle-info"></i>
                    <span>
                      合計 {formatYen(enteredSum)} / 全体 {formatYen(numericTotal)}（あと {formatYen(amountDiff)} 割り当てられます）
                    </span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-circle-info"></i>
                    <span>
                      合計 {formatYen(enteredSum)} / 全体 {formatYen(numericTotal)}（{formatYen(Math.abs(amountDiff))} 多めのため調整してください）
                    </span>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className={styles.previewHint}>
              先に上の「金額 (円)」を入力すると、片方の入力でもう片方の金額が自動計算されます。
            </div>
          )}
        </div>
      )}
    </div>
  );
}
