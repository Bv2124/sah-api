// The same items are used for the pre-work and the post-work check (docs/SPEC.md §6).
export const CHECKLIST_TEMPLATE = [
  { key: "area_safe", label: "Work area is safe to work in" },
  { key: "home_condition", label: "Home condition checked (anything unusual noted)" },
  { key: "care_notes", label: "Care notes read and followed" },
  { key: "client_informed", label: "Client informed about the work" },
  { key: "area_tidy", label: "Tools put away and area left tidy" },
] as const;
