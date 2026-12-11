import { afterEach, describe, expect, it, vi } from "vitest";
import type { MeasurementFilters } from "../../types";
import { listMeasurements, normalizeMeasurementInput } from "./measurements";

afterEach(() => vi.restoreAllMocks());

describe("measurements API client", () => {
  it("trims input and converts blank optional values to null", () => {
    expect(
      normalizeMeasurementInput({
        groupId: "11111111-1111-4111-8111-111111111111",
        operatorId: null,
        sampleName: "  Проба  ",
        sampleNumber: "  7 ",
        organization: "  Лаборатория ",
        customer: "   ",
        mode1: null,
        mode2: " M2 ",
        mode3: "",
        mode4: " 150820 ",
        mode5: " AL Li3; SiL2,3 ",
        mode6: " ",
        measurementDate: "2026-09-21",
        measurementTime: null,
        isReference: false,
        isRepair: false,
      }),
    ).toMatchObject({
      sampleName: "Проба",
      sampleNumber: "7",
      organization: "Лаборатория",
      customer: null,
      mode1: null,
      mode2: "M2",
      mode3: null,
      mode4: "150820",
      mode5: "AL Li3; SiL2,3",
      mode6: null,
      measurementTime: null,
    });
  });

  it("sends the selected sort with pagination and only active filters", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ data: [], pagination: { page: 2, pageSize: 20, total: 0, totalPages: 0 } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const filters: MeasurementFilters = {
      groupId: "",
      dateFrom: "",
      dateTo: "",
      sampleName: "  сталь  ",
      sampleNumber: "",
      organization: "",
      customer: "",
      mode1: "",
      mode2: "",
      mode3: "",
      mode4: "",
      mode5: " SiL2,3 ",
      mode6: "",
      isReference: "true",
      isRepair: "",
      hasFile: "false",
    };

    await listMeasurements({ page: 2, pageSize: 20, filters, sort: { field: "sampleName", direction: "asc" } });

    const requestedUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(requestedUrl).toContain("page=2&pageSize=20");
    expect(requestedUrl).toContain("sortBy=sampleName&sortDirection=asc");
    expect(requestedUrl).toContain("sampleName=%D1%81%D1%82%D0%B0%D0%BB%D1%8C");
    expect(requestedUrl).toContain("isReference=true");
    expect(requestedUrl).toContain("hasFile=false");
    expect(requestedUrl).toContain("mode5=SiL2%2C3");
    expect(requestedUrl).not.toContain("organization=");
  });
});
