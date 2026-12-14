import { describe, expect, it } from "vitest";
import { nameKey, pairByName } from "@/lib/name-match";

describe("nameKey", () => {
  it("ignores case, spacing, punctuation and doubled letters", () => {
    expect(nameKey("Abdullah Afzaal")).toBe(nameKey("abdullah  afzal"));
    expect(nameKey("Muzzamil")).toBe(nameKey("Muzamil"));
    expect(nameKey(" Zain-ul-Abideen ")).toBe(nameKey("Zain ul abideen"));
  });

  it("keeps different names apart", () => {
    expect(nameKey("Zainab")).not.toBe(nameKey("Zarnab"));
    expect(nameKey("Abdullah Afzal")).not.toBe(nameKey("Abdullah Mubeen"));
  });
});

describe("pairByName", () => {
  const listed = [
    { id: "s1", name: "Abdullah Afzal" },
    { id: "s2", name: "Abdullah Mubeen" },
    { id: "s3", name: "Zarnab" },
  ];

  it("pairs logins with their matching class-list names", () => {
    const logins = [
      { id: "p1", name: "Abdullah Afzaal" },
      { id: "p2", name: "abdullah mubeen" },
      { id: "p3", name: "ali khan" },
    ];
    expect(pairByName(logins, listed)).toEqual([
      { loginId: "p1", studentId: "s1" },
      { loginId: "p2", studentId: "s2" },
    ]);
  });

  it("links nobody when a name is ambiguous", () => {
    expect(pairByName([{ id: "p1", name: "Zarnab" }, { id: "p2", name: "zarnab" }], listed)).toEqual([]);
    expect(pairByName([{ id: "p1", name: "Ali" }], [{ id: "s1", name: "Ali" }, { id: "s2", name: "ALI" }])).toEqual([]);
  });
});
