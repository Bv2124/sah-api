// Trainee → technician promotion (docs/SPEC.md §7). Pure.
import type { ServiceStatus, TrainingStatus } from "./types.js";

export const CO_TECH_NEEDED = 3;

export interface PromotionStatus {
  eligible: boolean;
  trainingsCompleted: number;
  trainingsTotal: number;
  coTechCompleted: number;
  coTechNeeded: number;
  reasons: string[];
}

export function promotionStatus(input: {
  trainingStatuses: readonly TrainingStatus[];
  /** Statuses of the services where this person is a co-technician. */
  coTechServiceStatuses: readonly ServiceStatus[];
}): PromotionStatus {
  const trainingsTotal = input.trainingStatuses.length;
  const trainingsCompleted = input.trainingStatuses.filter((s) => s === "COMPLETED").length;
  const coTechCompleted = input.coTechServiceStatuses.filter((s) => s === "COMPLETED").length;

  const reasons: string[] = [];
  if (trainingsTotal === 0) {
    reasons.push("No training has been assigned yet.");
  } else if (trainingsCompleted < trainingsTotal) {
    reasons.push(`Complete all trainings (${trainingsCompleted} of ${trainingsTotal} done).`);
  }
  if (coTechCompleted < CO_TECH_NEEDED) {
    reasons.push(
      `Complete at least ${CO_TECH_NEEDED} services as a co-technician (${coTechCompleted} of ${CO_TECH_NEEDED} done).`,
    );
  }

  return {
    eligible: reasons.length === 0,
    trainingsCompleted,
    trainingsTotal,
    coTechCompleted,
    coTechNeeded: CO_TECH_NEEDED,
    reasons,
  };
}
