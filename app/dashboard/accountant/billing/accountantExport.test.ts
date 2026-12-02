import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  ACCOUNTANT_CATEGORY_EXPORTS,
  accountantCategoryExportPath,
  csvHasDataRows,
  filenameFromContentDisposition,
} from "./accountantExport.ts";

const now = new Date("2026-12-02T08:35:00.000Z");

test("the three billing buttons call the server export with the screen filters", () => {
  assert.deepEqual(
    ACCOUNTANT_CATEGORY_EXPORTS.map((item) => item.label),
    ["Export Pharmacy CSV", "Export Reception CSV", "Export Procedure CSV"],
  );

  for (const item of ACCOUNTANT_CATEGORY_EXPORTS) {
    const path = accountantCategoryExportPath(
      item.category,
      {
        q: " INV-1 ",
        status: "Paid",
        method: "UPI",
        activeDate: "Custom",
        dateRange: {
          from: new Date("2026-12-01T10:00:00.000Z"),
          to: new Date("2026-12-02T10:00:00.000Z"),
        },
        doctor: ["Meera Nair", " Arun Das "],
        therapist: "Lata",
        billType: "all",
        patientVisitor: "new",
      },
      now,
    );
    const url = new URL(path, "http://hms.local");
    assert.equal(url.pathname, "/admin/billing/export-csv");
    assert.equal(url.searchParams.get("category"), item.category);
    assert.equal(url.searchParams.get("q"), "INV-1");
    assert.equal(url.searchParams.get("method"), "UPI");
    assert.equal(url.searchParams.get("patientVisitor"), "new");
    assert.equal(url.searchParams.get("status"), "Paid");
    assert.equal(url.searchParams.get("therapist"), "Lata");
    assert.deepEqual(url.searchParams.getAll("doctor"), ["Meera Nair", "Arun Das"]);
    assert.equal(url.searchParams.get("billType"), null);
    assert.equal(url.searchParams.get("limit"), null);
    assert.equal(url.searchParams.get("page"), null);
    assert.ok(url.searchParams.get("startDate"));
    assert.ok(url.searchParams.get("endDate"));
  }
});

test("an empty export is only the header row", () => {
  assert.equal(csvHasDataRows('"Invoice No"\n'), false);
  assert.equal(csvHasDataRows('\uFEFF"Invoice No"\n1,"INV-1"\n'), true);
  assert.equal(
    filenameFromContentDisposition(
      'attachment; filename="Hospital_Pharmacy_Billing_2026-12-02.csv"',
      "fallback.csv",
    ),
    "Hospital_Pharmacy_Billing_2026-12-02.csv",
  );
});

test("the billing toolbar wires each button to the export path", () => {
  const source = readFileSync(new URL("./components/Filter.tsx", import.meta.url), "utf8");
  assert.match(source, /ACCOUNTANT_CATEGORY_EXPORTS\.map/);
  assert.match(source, /handleCategoryExport\(item\.category\)/);
  assert.match(
    source,
    /api\.get\(accountantCategoryExportPath\(category, filter\), \{\s*responseType: "blob",?\s*\}\)/,
  );
});
