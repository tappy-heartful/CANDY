import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EventModal from "./EventModal";
import { CalendarEvent } from "@/src/lib/firestore/types";

vi.mock("@/src/lib/functions", () => ({
  showDialog: vi.fn().mockResolvedValue(true),
  getJSTDate: () => new Date(2026, 11, 6), // 2026-12-06
}));

describe("EventModal (自分専用設定)", () => {
  const MY_UID = "user_me";
  const PARTNER_UID = "user_partner";

  it("新規作成時のデフォルトは自分専用OFF（相手にも見える）で保存される", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <EventModal
        event={null}
        currentUserId={MY_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        partnerUid={PARTNER_UID}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    const privateToggle = screen.getByLabelText(/自分専用にする/);
    expect(privateToggle).not.toBeChecked();

    await user.type(screen.getByLabelText("タイトル"), "クリスマスデート");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: "クリスマスデート",
      type: "couple",
      isPrivate: false,
      uid: MY_UID,
    });
  });

  it("自分専用をONにすると区分が自動で「自分の予定」に切り替わり、isPrivate: true で保存される", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <EventModal
        event={null}
        currentUserId={MY_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        partnerUid={PARTNER_UID}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    const typeSelect = screen.getByLabelText("区分") as HTMLSelectElement;
    expect(typeSelect.value).toBe("couple");

    const privateToggle = screen.getByLabelText(/自分専用にする/);
    await user.click(privateToggle);

    expect(privateToggle).toBeChecked();
    expect(typeSelect.value).toBe("me");
    expect(screen.getByText(/まいのカレンダー・ホーム・LINE通知には表示されません/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("タイトル"), "サプライズ準備");
    await user.click(screen.getByRole("button", { name: "保存" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: "サプライズ準備",
      type: "personal",
      isPrivate: true,
      uid: MY_UID,
    });
  });

  it("自分専用ONの状態から区分を「2人の予定」や「パートナーの予定」に変えると自動でOFFになる", async () => {
    const user = userEvent.setup();

    render(
      <EventModal
        event={null}
        currentUserId={MY_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        partnerUid={PARTNER_UID}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    const typeSelect = screen.getByLabelText("区分");
    const privateToggle = screen.getByLabelText(/自分専用にする/);

    await user.click(privateToggle);
    expect(privateToggle).toBeChecked();

    await user.selectOptions(typeSelect, "couple");
    expect(privateToggle).not.toBeChecked();

    await user.click(privateToggle);
    expect(privateToggle).toBeChecked();

    await user.selectOptions(typeSelect, "partner");
    expect(privateToggle).not.toBeChecked();
  });

  it("既存の isPrivate: true の予定を編集するとき、自分専用トグルがONで復元される", () => {
    const existingEvent: CalendarEvent = {
      id: "ev_1",
      title: "秘密の買い物",
      isAllDay: true,
      startDate: "2026-12-10",
      endDate: "2026-12-10",
      type: "personal",
      isPrivate: true,
      uid: MY_UID,
      createdAt: 1000,
      updatedAt: 1000,
    };

    render(
      <EventModal
        event={existingEvent}
        currentUserId={MY_UID}
        myNickname="たぴ"
        partnerNickname="まい"
        partnerUid={PARTNER_UID}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/自分専用にする/)).toBeChecked();
  });
});
