import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseSpreadsheetBufferLocally } from "./documentParser";

describe("Local In-Browser Document Parsers", () => {
  it("extracts multi-row Excel (.xlsx) workbook strictly in local memory", async () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ["Employee", "SSN", "Salary", "Email"],
      ["Alice Nguyen", "123-45-6789", "$145,000", "alice@northstar.io"],
      ["Marcus Vance", "987-65-4321", "$210,000", "marcus@northstar.io"],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "Payroll_2026");
    const arr = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array;

    const parsed = await parseSpreadsheetBufferLocally(arr, "xlsx");
    expect(parsed.formatLabel).toBe("Excel");
    expect(parsed.text).toContain("SHEET: Payroll_2026");
    expect(parsed.text).toContain("Alice Nguyen");
    expect(parsed.text).toContain("123-45-6789");
    expect(parsed.text).toContain("$145,000");
  });
});
