// Single source of truth for canonical string codes sent to Django APIs.
// BUG FIX — Problem: Selecting translated UI labels (Google Translate) or legacy 'desert'/'island' category keys
// caused 400 errors on TourPlan creation and displayed wrong category labels ("Deșert"/"Insule") for agencies.
// Solution: Always render visible labels via <span>{t(labelKey)}</span> and keep submitted values as fixed canonical codes
// matching Django TextChoices (tourist/models.py & agency/models.py). If new options are added, update both files together.

export const DESTINATION_CATEGORY_OPTIONS = [
  { value: "beach", labelKey: "beach_trips", shortLabelKey: "beach" },
  { value: "mountain", labelKey: "mountain_adventures", shortLabelKey: "mountain" },
  { value: "relax", labelKey: "relaxing_tours", shortLabelKey: "relaxation" },
  { value: "group", labelKey: "group_packages", shortLabelKey: "group" },
];

export const VALID_CATEGORY_SET = new Set(
  DESTINATION_CATEGORY_OPTIONS.map((opt) => opt.value),
);

const LEGACY_CATEGORY_TRANSITION = {
  desert: "relax",
  island: "group",
};

/**
 * Normalizes a category code (handling case variants and legacy 'desert'/'island' values).
 */
export function normalizeCategoryCode(rawValue) {
  if (rawValue == null) return "";
  const cleaned = String(rawValue).trim().toLowerCase();
  if (VALID_CATEGORY_SET.has(cleaned)) return cleaned;
  return LEGACY_CATEGORY_TRANSITION[cleaned] || "";
}

/**
 * Returns the localized display label for a destination/agency category code.
 */
export function getDestinationCategoryLabel(code, t) {
  const canonical = normalizeCategoryCode(code) || String(code || "").trim().toLowerCase();
  const match = DESTINATION_CATEGORY_OPTIONS.find((opt) => opt.value === canonical);
  if (match) return t(match.labelKey);
  return code || "";
}

export const ACCOMMODATION_OPTIONS = [
  { value: "hotel", labelKey: "hotel" },
  { value: "resort", labelKey: "resort" },
  { value: "homestay", labelKey: "homestay" },
  { value: "apartment", labelKey: "apartment" },
  { value: "hostel", labelKey: "hostel" },
];

export const MEAL_PLAN_OPTIONS = [
  { value: "none", popupLabelKey: "meal_none", formLabelKey: "no_meals" },
  { value: "breakfast", popupLabelKey: "meal_breakfast", formLabelKey: "breakfast" },
  { value: "half-board", popupLabelKey: "meal_half_board", formLabelKey: "half_board" },
  { value: "full-board", popupLabelKey: "meal_full_board", formLabelKey: "full_board" },
];

export const HOTEL_STAR_OPTIONS = [
  { value: "1", labelKey: "1_star" },
  { value: "2", labelKey: "2_stars" },
  { value: "3", labelKey: "3_stars" },
  { value: "4", labelKey: "4_stars" },
  { value: "5", labelKey: "5_stars" },
];

export const OFFER_REJECT_REASONS = [
  { labelKey: "reject_reason_price_too_high", value: "price_too_high" },
  { labelKey: "reject_reason_offer_unclear", value: "offer_unclear" },
  { labelKey: "reject_reason_destination_unsuitable", value: "destination_unsuitable" },
  { labelKey: "reject_reason_only_evaluation", value: "only_evaluation" },
  { labelKey: "reject_reason_chose_another", value: "chose_another" },
];
