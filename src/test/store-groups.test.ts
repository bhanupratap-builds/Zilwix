import { describe, expect, it } from "vitest";
import { groupsOf } from "@/components/store/Stage";

describe("Category navigation", () => {
  it("keeps newly added empty categories available as destinations", () => {
    const groups = groupsOf({
      categories: [
        { id: "shirts", name: "Shirts", imageUrl: "" },
        { id: "trousers", name: "Trousers", imageUrl: "" },
        { id: "shorts", name: "Shorts", imageUrl: "" },
      ],
      wears: [],
    });
    expect(groups.map((group) => group.id)).toEqual(["shirts", "trousers", "shorts"]);
    expect(groups.map((group) => group.wears.length)).toEqual([0, 0, 0]);
  });
});
