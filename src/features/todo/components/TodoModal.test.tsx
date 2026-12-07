import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TodoModal from "./TodoModal";
import { Group, Todo } from "@/src/lib/firestore/types";

vi.mock("@/src/lib/functions", () => ({
  showDialog: vi.fn().mockResolvedValue(true),
}));

describe("TodoModal (自分専用設定)", () => {
  const MY_UID = "user_me";
  const PARTNER_UID = "user_partner";
  const mockGroups: Group[] = [
    { id: "g1", name: "日常タスク", type: "todo", uid: MY_UID, createdAt: 1000 },
  ];

  it("新規作成時のデフォルトは自分専用OFF（相手にも見える）で保存される", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <TodoModal
        isOpen={true}
        todo={null}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={onSave}
        isSubmitting={false}
      />
    );

    const privateToggle = screen.getByLabelText(/自分専用にする/);
    expect(privateToggle).not.toBeChecked();

    await user.type(screen.getByPlaceholderText("例: 週末の買い物に行く"), "牛乳を買う");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: "牛乳を買う",
      type: "personal",
      isPrivate: false,
      uid: MY_UID,
    });
  });

  it("「2人」選択中から自分専用をONにすると共有設定が自動で自分に切り替わり、isPrivate: true で保存される", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <TodoModal
        isOpen={true}
        todo={null}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={onSave}
        isSubmitting={false}
      />
    );

    const coupleRadio = screen.getByLabelText("2人");
    const myRadio = screen.getByLabelText("たぴ");
    const privateToggle = screen.getByLabelText(/自分専用にする/);

    await user.click(coupleRadio);
    expect(coupleRadio).toBeChecked();

    await user.click(privateToggle);
    expect(privateToggle).toBeChecked();
    expect(myRadio).toBeChecked();
    expect(screen.getByText(/まいの画面・カレンダー・LINE通知には表示されません/)).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("例: 週末の買い物に行く"), "プレゼント予約");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: "プレゼント予約",
      type: "personal",
      isPrivate: true,
      uid: MY_UID,
    });
  });

  it("自分専用ONの状態から「2人」や「まい」に切り替えると自動で自分専用OFFになる", async () => {
    const user = userEvent.setup();

    render(
      <TodoModal
        isOpen={true}
        todo={null}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={vi.fn()}
        isSubmitting={false}
      />
    );

    const privateToggle = screen.getByLabelText(/自分専用にする/);

    await user.click(privateToggle);
    expect(privateToggle).toBeChecked();

    await user.click(screen.getByLabelText("2人"));
    expect(privateToggle).not.toBeChecked();

    await user.click(privateToggle);
    expect(privateToggle).toBeChecked();

    await user.click(screen.getByLabelText("まい"));
    expect(privateToggle).not.toBeChecked();
  });

  it("既存の isPrivate: true のTODOを編集するとき、自分専用トグルがONで復元される", () => {
    const existingTodo: Todo = {
      id: "todo_1",
      title: "内緒の手紙を書く",
      isCompleted: false,
      type: "personal",
      isPrivate: true,
      groupId: "g1",
      uid: MY_UID,
      createdAt: 1000,
      updatedAt: 1000,
    };

    render(
      <TodoModal
        isOpen={true}
        todo={existingTodo}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={vi.fn()}
        isSubmitting={false}
      />
    );

    expect(screen.getByLabelText(/自分専用にする/)).toBeChecked();
  });
});

describe("TodoModal (繰り返し登録・複数日付廃止)", () => {
  const MY_UID = "user_me";
  const PARTNER_UID = "user_partner";
  const mockGroups: Group[] = [
    { id: "g1", name: "日常タスク", type: "todo", uid: MY_UID, createdAt: 1000 },
  ];

  it("廃止された複数日付の「日付を追加」ボタンが存在しない", () => {
    render(
      <TodoModal
        isOpen={true}
        todo={null}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={vi.fn()}
        isSubmitting={false}
      />
    );

    expect(screen.queryByRole("button", { name: /日付を追加/ })).not.toBeInTheDocument();
  });

  it("日付未入力時は繰り返しトグルが表示されず、日付入力後に表示され繰り返し設定で保存できる", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <TodoModal
        isOpen={true}
        todo={null}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={onSave}
        isSubmitting={false}
      />
    );

    // 日付未入力時は繰り返しトグル非表示
    expect(screen.queryByLabelText(/繰り返し登録する/)).not.toBeInTheDocument();

    // タイトルと日付を入力
    await user.type(screen.getByPlaceholderText("例: 週末の買い物に行く"), "燃えるゴミを出す");
    const dateInput = screen.getByLabelText("日付 (オプション)");
    await user.type(dateInput, "2026-12-08");

    // 繰り返しトグルが表示される
    const recurringToggle = screen.getByLabelText(/繰り返し登録する/);
    expect(recurringToggle).not.toBeChecked();

    await user.click(recurringToggle);
    expect(recurringToggle).toBeChecked();

    // 毎週のデフォルト終了日 (2027-01-08) で5件プレビューが表示される
    expect(screen.getByText(/のTODOとして登録されます/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: "燃えるゴミを出す",
      date: "2026-12-08",
      dateMode: "due",
      isRecurring: true,
      recurrenceConfig: {
        interval: 1,
        unit: "week",
        endDate: "2027-01-08",
      },
    });
  });

  it("繰り返しTODOの編集保存時は適用範囲確認ポップアップが表示され、選択した範囲が onSave に渡される", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const recurringTodo: Todo = {
      id: "todo_rec_1",
      title: "フィルター掃除",
      isCompleted: false,
      type: "couple",
      groupId: "g1",
      uid: MY_UID,
      date: "2026-12-08",
      dateMode: "due",
      isRecurring: true,
      recurrenceId: "rec_abc",
      createdAt: 1000,
      updatedAt: 1000,
    };

    render(
      <TodoModal
        isOpen={true}
        todo={recurringTodo}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={onSave}
        isSubmitting={false}
      />
    );

    await user.click(screen.getByRole("button", { name: "保存" }));
    expect(screen.getByText(/このTODOは繰り返しTODOの一部です/)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "すべての繰り返しTODOを一括変更" }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][1]).toBe("all");
  });

  it("繰り返しTODOの削除時は適用範囲確認ポップアップが表示され、選択した範囲が onDelete に渡される", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue(undefined);
    const recurringTodo: Todo = {
      id: "todo_rec_1",
      title: "フィルター掃除",
      isCompleted: false,
      type: "couple",
      groupId: "g1",
      uid: MY_UID,
      date: "2026-12-08",
      dateMode: "due",
      isRecurring: true,
      recurrenceId: "rec_abc",
      createdAt: 1000,
      updatedAt: 1000,
    };

    render(
      <TodoModal
        isOpen={true}
        todo={recurringTodo}
        groups={mockGroups}
        currentUserId={MY_UID}
        partnerUid={PARTNER_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        onClose={vi.fn()}
        onSave={vi.fn()}
        onDelete={onDelete}
        isSubmitting={false}
      />
    );

    await user.click(screen.getByRole("button", { name: /削除/ }));
    expect(screen.getByText(/削除の適用範囲を選択してください/)).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "このTODOのみ削除" }));
    expect(onDelete).toHaveBeenCalledWith("todo_rec_1", "only");
  });
});
