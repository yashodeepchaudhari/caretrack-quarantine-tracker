// Central place for business rules, so the clinic can tune them later.

/** A reading at or above this value counts as fever (assumption: standard clinical definition). */
export const FEVER_THRESHOLD_C = 38.0;

/** Readings at or above this value get a "high fever" warning. */
export const HIGH_FEVER_C = 40.0;

/** Physiologically plausible input range. Anything outside is treated as a typo. */
export const MIN_TEMP_C = 34.0;
export const MAX_TEMP_C = 43.0;

/** Consecutive fever-free days needed before a patient can be discharged. */
export const FEVER_FREE_DAYS_TO_DISCHARGE = 3;

/** Number of rooms in the centre (one patient per room). */
export const TOTAL_BEDS = 74;

/** Expected outcome benchmarks given by the head doctor. */
export const RECOVERY_BENCHMARK = 0.85;
export const MORTALITY_BENCHMARK = 0.15;

/** Below this many closed cases the rates are shown with a "low sample" note. */
export const MIN_SAMPLE_FOR_RATES = 20;

/** After this hour, patients with no temperature today are flagged as overdue. */
export const TEMP_OVERDUE_HOUR = 14;
/** After this hour, patients not yet visited by a doctor today are flagged. */
export const VISIT_OVERDUE_HOUR = 18;

/** A patient with fever on this many consecutive days is flagged as "prolonged fever". */
export const PROLONGED_FEVER_DAYS = 5;
