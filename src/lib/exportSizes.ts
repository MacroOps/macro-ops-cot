/**
 * The two chart export sizes, shared by ChartExportButton and the TCTM dashboard.
 * Both use the same 800x600 layout; each file is drawn straight from the chart at its own
 * pixel ratio (never resampled from the other size), so text stays sharp at 800x600.
 */
export const EXPORT_LAYOUT = { width: 800, height: 600 } as const;

export const EXPORT_SIZES = [
  { id: "1200x900", label: "1200 × 900 (Standard)", pixelRatio: 1.5 },
  { id: "800x600", label: "800 × 600", pixelRatio: 1 },
] as const;

export type ExportSize = (typeof EXPORT_SIZES)[number];
export type ExportSizeId = ExportSize["id"];

export const DEFAULT_EXPORT_SIZE: ExportSizeId = "1200x900";

/** The preset for an id; unknown or missing ids fall back to Standard. */
export function exportSize(id?: string | null): ExportSize {
  return EXPORT_SIZES.find((s) => s.id === id) ?? EXPORT_SIZES[0];
}

/** Pixel dimensions of the file a preset produces. */
export function exportPixels(size: ExportSize): { width: number; height: number } {
  return {
    width: Math.round(EXPORT_LAYOUT.width * size.pixelRatio),
    height: Math.round(EXPORT_LAYOUT.height * size.pixelRatio),
  };
}
