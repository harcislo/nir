import { describe, expect, it } from "vitest";
import {
  measurementCreateSchema,
  measurementListQuerySchema,
  measurementUpdateSchema,
} from "./measurement.schemas.js";

describe("measurement schemas", () => {
  it("normalizes optional empty text", () => {
    const result = measurementCreateSchema.parse({
      groupId: "11111111-1111-4111-8111-111111111111",
      sampleName: " Образец А ",
      sampleNumber: "00125",
      organization: "",
      measurementDate: "2026-09-21",
    });

    expect(result.sampleName).toBe("Образец А");
    expect(result.organization).toBeNull();
    expect(result.isReference).toBe(false);
  });

  it("accepts only supported page sizes", () => {
    expect(measurementListQuerySchema.parse({ pageSize: "50" }).pageSize).toBe(50);
    expect(() => measurementListQuerySchema.parse({ pageSize: "25" })).toThrow();
  });

  it("defaults to newest measurements and validates the requested sort", () => {
    expect(measurementListQuerySchema.parse({})).toMatchObject({ sortBy: "measurementDate", sortDirection: "desc" });
    expect(measurementListQuerySchema.parse({ sortBy: "sampleName", sortDirection: "asc" }))
      .toMatchObject({ sortBy: "sampleName", sortDirection: "asc" });
    expect(measurementListQuerySchema.safeParse({ sortBy: "file" }).success).toBe(false);
    expect(measurementListQuerySchema.safeParse({ sortDirection: "ascending" }).success).toBe(false);
  });

  it("does not inject defaults into a partial update", () => {
    expect(measurementUpdateSchema.parse({ sampleName: "Новое имя" })).toEqual({
      sampleName: "Новое имя",
    });
  });

  it("rejects an inverted date range", () => {
    expect(() =>
      measurementListQuerySchema.parse({ dateFrom: "2026-09-22", dateTo: "2026-09-21" }),
    ).toThrow();
  });
});
