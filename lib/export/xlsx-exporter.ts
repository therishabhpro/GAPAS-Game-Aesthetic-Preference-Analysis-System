/**
 * Excel Exporter — .xlsx with Embedded Screenshot Thumbnails
 *
 * Generates a real Excel workbook using ExcelJS with:
 *   - Same column order as CSV/JSON (from centralized schema)
 *   - Actual screenshot images embedded in the thumbnail column
 *   - Styled header row with frozen panes
 *   - Auto-sized rows to fit thumbnails
 *
 * Image handling:
 *   - Downloads each screenshot from its Cloudinary URL
 *   - Embeds as a JPEG thumbnail in the correct row
 *   - If download fails, leaves the cell empty and continues
 */

import ExcelJS from "exceljs";
import type { ExportRow } from "./index";
import { getColumnOrder } from "./index";

// ─── Configuration ─────────────────────────────────────────────

/** Thumbnail dimensions in pixels */
const THUMBNAIL_WIDTH_PX = 120;
const THUMBNAIL_HEIGHT_PX = 68;

/** Excel column width for the thumbnail column (in Excel character units) */
const THUMBNAIL_COL_WIDTH = 18;

/** Excel row height for data rows with thumbnails (in points) */
const THUMBNAIL_ROW_HEIGHT = 56;

/** Image download timeout (ms) */
const IMAGE_DOWNLOAD_TIMEOUT = 10000;

/** Column index (0-based) of the "thumbnail" field in the column order */
function getThumbnailColIndex(): number {
  return getColumnOrder().indexOf("thumbnail");
}

/** Column index (0-based) of the "image_url" field in the column order */
function getImageUrlColIndex(): number {
  return getColumnOrder().indexOf("image_url");
}

// ─── Image Download ────────────────────────────────────────────

/**
 * Download an image from a URL and return it as a base64 string.
 * Returns null if the download fails for any reason.
 */
async function downloadImage(url: string): Promise<string | null> {
  if (!url || url.startsWith("=")) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), IMAGE_DOWNLOAD_TIMEOUT);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`[GAPAS Excel] Failed to download image (${response.status}): ${url}`);
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer).toString("base64");
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.warn(`[GAPAS Excel] Image download error: ${msg} — ${url}`);
    return null;
  }
}

// ─── Exporter ──────────────────────────────────────────────────

/**
 * Export rows to an Excel (.xlsx) workbook with embedded thumbnail images.
 *
 * @param rows - Flattened export rows (same as CSV/JSON)
 * @returns Buffer containing the .xlsx file
 */
export async function exportToXLSX(rows: ExportRow[]): Promise<Buffer> {
  const columns = getColumnOrder();
  const thumbnailColIdx = getThumbnailColIndex();
  const imageUrlColIdx = getImageUrlColIndex();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "GAPAS";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("GAPAS Dataset", {
    views: [{ state: "frozen", ySplit: 1 }], // Freeze header row
  });

  // ─── Set up columns ──────────────────────────────────────────
  worksheet.columns = columns.map((col, idx) => ({
    header: col,
    key: col,
    width: idx === thumbnailColIdx ? THUMBNAIL_COL_WIDTH : 20,
  }));

  // ─── Style header row ────────────────────────────────────────
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, size: 10 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E3A8A" }, // Dark blue
  };
  headerRow.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;

  // ─── Write data rows ────────────────────────────────────────
  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx];
    const excelRowNumber = rowIdx + 2; // Row 1 is header

    // Build cell values for this row
    const cellValues: (string | number | boolean | null)[] = columns.map((col) => {
      const value = row[col];
      if (value === null || value === undefined) return "";
      return value as string | number | boolean;
    });

    const excelRow = worksheet.addRow(cellValues);
    excelRow.height = THUMBNAIL_ROW_HEIGHT;
    excelRow.alignment = { vertical: "middle", wrapText: true };

    // ─── Embed thumbnail image ─────────────────────────────────
    const imageUrl = imageUrlColIdx >= 0 ? String(row[columns[imageUrlColIdx]] || "") : "";

    if (imageUrl && thumbnailColIdx >= 0) {
      const imageBase64 = await downloadImage(imageUrl);

      if (imageBase64) {
        // Clear the =IMAGE() formula text from the thumbnail cell
        const thumbnailCell = excelRow.getCell(thumbnailColIdx + 1); // 1-based
        thumbnailCell.value = "";

        // Detect image type from URL or default to jpeg
        const extension = imageUrl.toLowerCase().includes(".png") ? "png" : "jpeg";

        const imageId = workbook.addImage({
          base64: imageBase64,
          extension,
        });

        // Position image in the thumbnail column at this row
        // ExcelJS uses 0-based column/row for tl (top-left)
        worksheet.addImage(imageId, {
          tl: { col: thumbnailColIdx, row: excelRowNumber - 1 },
          ext: { width: THUMBNAIL_WIDTH_PX, height: THUMBNAIL_HEIGHT_PX },
        });
      }
    }
  }

  // ─── Generate buffer ─────────────────────────────────────────
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
