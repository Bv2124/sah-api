import { describe, expect, it } from "vitest";
import { promotionStatus } from "../promotion.js";

describe("promotionStatus", () => {
  it("is eligible with all trainings done and 3 completed co-tech services", () => {
    const r = promotionStatus({
      trainingStatuses: ["COMPLETED", "COMPLETED"],
      coTechServiceStatuses: ["COMPLETED", "COMPLETED", "COMPLETED"],
    });
    expect(r).toMatchObject({
      eligible: true,
      trainingsCompleted: 2,
      trainingsTotal: 2,
      coTechCompleted: 3,
      coTechNeeded: 3,
      reasons: [],
    });
  });

  it("is not eligible with no trainings assigned", () => {
    const r = promotionStatus({
      trainingStatuses: [],
      coTechServiceStatuses: ["COMPLETED", "COMPLETED", "COMPLETED"],
    });
    expect(r.eligible).toBe(false);
    expect(r.reasons).toEqual(["No training has been assigned yet."]);
  });

  it("is not eligible when a training is still scheduled", () => {
    const r = promotionStatus({
      trainingStatuses: ["COMPLETED", "SCHEDULED", "SCHEDULED", "SCHEDULED"],
      coTechServiceStatuses: ["COMPLETED", "COMPLETED", "COMPLETED"],
    });
    expect(r.eligible).toBe(false);
    expect(r.trainingsCompleted).toBe(1);
    expect(r.reasons).toEqual(["Complete all trainings (1 of 4 done)."]);
  });

  it("counts only COMPLETED co-technician services", () => {
    const r = promotionStatus({
      trainingStatuses: ["COMPLETED"],
      coTechServiceStatuses: ["COMPLETED", "COMPLETED", "ASSIGNED", "IN_PROGRESS", "CANCELLED"],
    });
    expect(r.coTechCompleted).toBe(2);
    expect(r.eligible).toBe(false);
    expect(r.reasons).toHaveLength(1);
  });

  it("lists both reasons when nothing is done", () => {
    const r = promotionStatus({ trainingStatuses: ["SCHEDULED"], coTechServiceStatuses: [] });
    expect(r.reasons).toHaveLength(2);
  });
});
