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
