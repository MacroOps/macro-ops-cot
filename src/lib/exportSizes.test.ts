import { describe, expect, it } from "vitest";
import { EXPORT_SIZES, exportPixels, exportSize } from "./exportSizes";

describe("chart export sizes", () => {
  it("offers 1200 × 900 (Standard) first, then 800 × 600", () => {
    expect(EXPORT_SIZES.map((s) => s.label)).toEqual(["1200 × 900 (Standard)", "800 × 600"]);
  });
  it("produces exactly the pixels each option names", () => {
    expect(exportPixels(exportSize("1200x900"))).toEqual({ width: 1200, height: 900 });
    expect(exportPixels(exportSize("800x600"))).toEqual({ width: 800, height: 600 });
  });
  it("draws 800 × 600 at 1:1 instead of scaling", () => {
    expect(exportSize("800x600").pixelRatio).toBe(1);
  });
  it("falls back to Standard for an unknown size", () => {
    expect(exportSize("nope").id).toBe("1200x900");
    expect(exportSize(undefined).id).toBe("1200x900");
  });
});
