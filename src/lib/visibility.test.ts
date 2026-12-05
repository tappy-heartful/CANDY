import { describe, it, expect } from "vitest";
import { isVisibleToUser, filterVisibleItems } from "./visibility";

describe("visibility (自分専用 isPrivate フィルタ)", () => {
  const MY_UID = "user_me";
  const PARTNER_UID = "user_partner";

  describe("isVisibleToUser", () => {
    it("isPrivate が未設定(undefined)の場合は本人・パートナー問わず閲覧可能（デフォルト挙動）", () => {
      expect(isVisibleToUser({ uid: MY_UID }, MY_UID)).toBe(true);
      expect(isVisibleToUser({ uid: MY_UID }, PARTNER_UID)).toBe(true);
      expect(isVisibleToUser({ uid: PARTNER_UID }, MY_UID)).toBe(true);
    });

    it("isPrivate が false の場合は本人・パートナー問わず閲覧可能", () => {
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: false }, MY_UID)).toBe(true);
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: false }, PARTNER_UID)).toBe(true);
    });

    it("isPrivate が true の場合は作成者本人のみ閲覧可能で、パートナーには非表示", () => {
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: true }, MY_UID)).toBe(true);
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: true }, PARTNER_UID)).toBe(false);
      expect(isVisibleToUser({ uid: PARTNER_UID, isPrivate: true }, MY_UID)).toBe(false);
    });

    it("isPrivate が true かつ currentUserId が未設定/null の場合は非表示", () => {
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: true }, null)).toBe(false);
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: true }, undefined)).toBe(false);
      expect(isVisibleToUser({ uid: MY_UID, isPrivate: true }, "")).toBe(false);
    });
  });

  describe("filterVisibleItems", () => {
    it("パートナーの isPrivate: true 項目のみを除外し、自分の自分専用や共有項目は残す", () => {
      const items = [
        { id: "1", uid: MY_UID, isPrivate: false },
        { id: "2", uid: MY_UID, isPrivate: true },
        { id: "3", uid: PARTNER_UID },
        { id: "4", uid: PARTNER_UID, isPrivate: false },
        { id: "5", uid: PARTNER_UID, isPrivate: true },
      ];

      const visibleForMe = filterVisibleItems(items, MY_UID);
      expect(visibleForMe.map((i) => i.id)).toEqual(["1", "2", "3", "4"]);

      const visibleForPartner = filterVisibleItems(items, PARTNER_UID);
      expect(visibleForPartner.map((i) => i.id)).toEqual(["1", "3", "4", "5"]);
    });
  });
});
