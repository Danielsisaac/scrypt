import { describe, expect, it } from "vitest";
import { yearOk } from "@/lib/literature";
import { defaultWordCaps } from "@/lib/packages";

describe("publication year filter", () => {
  it("uses inclusive bounds and excludes missing years", () => {
    expect(yearOk(2000, 2000, 2020)).toBe(true);
    expect(yearOk(2020, 2000, 2020)).toBe(true);
    expect(yearOk(1999, 2000, 2020)).toBe(false);
    expect(yearOk(null, 2000, 2020)).toBe(false);
  });
});

describe("default topic-only package caps", () => {
  it("sets degree caps from the product defaults", () => {
    expect(defaultWordCaps.BACHELORS).toBe(10_000);
    expect(defaultWordCaps.MASTERS).toBe(20_000);
    expect(defaultWordCaps.PHD).toBe(45_000);
  });
});
