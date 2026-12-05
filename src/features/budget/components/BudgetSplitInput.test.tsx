import React, { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BudgetSplitInput from "./BudgetSplitInput";
import { BudgetSplitMode } from "../lib/budget-split-utils";

interface HarnessProps {
  initialTotal?: number | "";
  initialMode?: BudgetSplitMode;
  isIncome?: boolean;
  hasPartner?: boolean;
}

function BudgetSplitHarness({
  initialTotal = 3500,
  initialMode = "equal",
  isIncome = false,
  hasPartner = true,
}: HarnessProps) {
  const [splitMode, setSplitMode] = useState<BudgetSplitMode>(initialMode);
  const [myRatio, setMyRatio] = useState<number | "">(50);
  const [partnerRatio, setPartnerRatio] = useState<number | "">(50);
  const [myAmount, setMyAmount] = useState<number | "">("");
  const [partnerAmount, setPartnerAmount] = useState<number | "">("");

  return (
    <BudgetSplitInput
      radioName="testSplitMode"
      isIncome={isIncome}
      totalAmount={initialTotal}
      myName="たぴ"
      partnerName="まい"
      hasPartner={hasPartner}
      splitMode={splitMode}
      onSplitModeChange={setSplitMode}
      myRatio={myRatio}
      partnerRatio={partnerRatio}
      onMyRatioChange={setMyRatio}
      onPartnerRatioChange={setPartnerRatio}
      myAmount={myAmount}
      partnerAmount={partnerAmount}
      onMyAmountChange={setMyAmount}
      onPartnerAmountChange={setPartnerAmount}
    />
  );
}

describe("BudgetSplitInput", () => {
  it("初期状態（折半）で3つの選択肢が表示され、追加入力欄は非表示である", () => {
    render(<BudgetSplitHarness />);

    expect(screen.getByText("負担設定 (割り方)")).toBeInTheDocument();
    expect(screen.getByLabelText("折半 (5:5)")).toBeChecked();
    expect(screen.getByLabelText("比率で指定 (%)")).not.toBeChecked();
    expect(screen.getByLabelText("金額で指定 (円)")).not.toBeChecked();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it("収入モードでは「配分設定」ラベルが表示される", () => {
    render(<BudgetSplitHarness isIncome={true} />);
    expect(screen.getByText("配分設定 (受取・権利の分け方)")).toBeInTheDocument();
  });

  it("「比率で指定 (%)」に切り替えると片方の入力でもう片方が自動計算され、計算目安が表示される", async () => {
    const user = userEvent.setup();
    render(<BudgetSplitHarness initialTotal={10000} />);

    await user.click(screen.getByLabelText("比率で指定 (%)"));

    const inputs = screen.getAllByRole("spinbutton");
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).toHaveValue(50);
    expect(inputs[1]).toHaveValue(50);

    fireEvent.change(inputs[0], { target: { value: "70" } });
    expect(inputs[0]).toHaveValue(70);
    expect(inputs[1]).toHaveValue(30);
    expect(screen.getByText(/たぴ ¥7,000 \/ まい ¥3,000/)).toBeInTheDocument();
  });

  it("「金額で指定 (円)」に切り替えると折半額が自動セットされ、片方入力でもう片方が連動する", async () => {
    const user = userEvent.setup();
    render(<BudgetSplitHarness initialTotal={3501} />);

    await user.click(screen.getByLabelText("金額で指定 (円)"));

    const inputs = screen.getAllByRole("spinbutton");
    expect(inputs).toHaveLength(2);
    // 奇数3501円の初期折半は 1751円 / 1750円
    expect(inputs[0]).toHaveValue(1751);
    expect(inputs[1]).toHaveValue(1750);
    expect(screen.getByText(/全体の金額と一致しています/)).toBeInTheDocument();

    // 自分の負担額を2000円に変更 -> パートナーが自動で1501円になる
    fireEvent.change(inputs[0], { target: { value: "2000" } });
    expect(inputs[0]).toHaveValue(2000);
    expect(inputs[1]).toHaveValue(1501);
    expect(screen.getByText(/合計 ¥3,501（全体の金額と一致しています✨）/)).toBeInTheDocument();
  });

  it("金額指定のクイックボタン（全額・折半に戻す）が正しく動作する", async () => {
    const user = userEvent.setup();
    render(<BudgetSplitHarness initialTotal={4000} />);

    await user.click(screen.getByLabelText("金額で指定 (円)"));
    const inputs = screen.getAllByRole("spinbutton");

    await user.click(screen.getByRole("button", { name: "たぴ全額" }));
    expect(inputs[0]).toHaveValue(4000);
    expect(inputs[1]).toHaveValue(0);

    await user.click(screen.getByRole("button", { name: "まい全額" }));
    expect(inputs[0]).toHaveValue(0);
    expect(inputs[1]).toHaveValue(4000);

    await user.click(screen.getByRole("button", { name: "折半に戻す" }));
    expect(inputs[0]).toHaveValue(2000);
    expect(inputs[1]).toHaveValue(2000);
  });

  it("金額が全体を超過した場合は調整を促すステータス表示に切り替わる", async () => {
    const user = userEvent.setup();
    render(<BudgetSplitHarness initialTotal={3000} />);

    await user.click(screen.getByLabelText("金額で指定 (円)"));
    const inputs = screen.getAllByRole("spinbutton");

    fireEvent.change(inputs[0], { target: { value: "4000" } });
    expect(inputs[0]).toHaveValue(4000);
    expect(inputs[1]).toHaveValue(0);
    expect(screen.getByText(/¥1,000 多めのため調整してください/)).toBeInTheDocument();
  });

  it("上の全体金額が未入力の状態で金額指定を選ぶと案内メッセージが表示される", async () => {
    const user = userEvent.setup();
    render(<BudgetSplitHarness initialTotal="" />);

    await user.click(screen.getByLabelText("金額で指定 (円)"));
    expect(
      screen.getByText(/先に上の「金額 \(円\)」を入力すると/)
    ).toBeInTheDocument();
  });
});
