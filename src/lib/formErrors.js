import { toast } from "react-toastify";

/**
 * Computes today's calendar date in the user's local timezone as YYYY-MM-DD.
 * Avoids `new Date().toISOString().split("T")[0]`, which can shift by +-1 day around UTC midnight.
 */
export function getLocalTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Safely parses non-negative integers from form inputs without ever producing NaN.
 */
export function toSafeNonNegativeInt(value, fallback = 0) {
  if (value === "" || value === null || value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.floor(parsed);
}

/**
 * Validates Departure Date (`start_date`):
 * - Required check
 * - Blocks past calendar dates unless `allowPastIfValue` matches an unchanged legacy plan date during edits
 */
export function validateStartDate(value, t, { requiredMessage, allowPastIfValue } = {}) {
  const normalized = String(value || "").trim();
  if (!normalized) {
    return requiredMessage || t("starting_date_required");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return t("invalid_date_format");
  }
  const today = getLocalTodayISO();
  if (normalized < today && normalized !== allowPastIfValue) {
    return t("start_date_in_past");
  }
  return true;
}

/**
 * Validates Return Date (`end_date`):
 * - Optional unless `required` is true
 * - Blocks past dates (unless unchanged in edit mode) and dates earlier than `startDate`
 */
export function validateEndDate(value, startDate, t, { required = false, requiredMessage, allowPastIfValue } = {}) {
  const normalized = String(value || "").trim();
  if (!normalized) {
    return required ? (requiredMessage || t("ending_date_required")) : true;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return t("invalid_date_format");
  }
  const today = getLocalTodayISO();
  if (normalized < today && normalized !== allowPastIfValue) {
    return t("end_date_in_past");
  }
  const normalizedStart = String(startDate || "").trim();
  if (normalizedStart && normalized < normalizedStart) {
    return t("end_date_before_start");
  }
  return true;
}

/**
 * Translates common English Django / DRF validation and domain messages
 * into clear, actionable Romanian/Russian user guidance via i18n keys.
 */
export function humanizeBackendMessage(rawMsg, t) {
  if (rawMsg === null || rawMsg === undefined) return "";
  const msg = String(Array.isArray(rawMsg) ? rawMsg[0] : rawMsg).trim();
  if (!msg) return "";
  const lower = msg.toLowerCase();

  if (lower.includes("ending date cannot be before the starting date")) {
    return t("end_date_before_start");
  }
  if (lower.includes("departure date cannot be in the past")) {
    return t("start_date_in_past");
  }
  if (lower.includes("return date cannot be in the past")) {
    return t("end_date_in_past");
  }
  if (lower.includes("at least one traveler")) {
    return t("at_least_one_person");
  }
  if (lower.includes("budget must be greater than 0")) {
    return t("budget_must_be_positive");
  }
  if (lower.includes("a valid integer is required") || lower.includes("a valid number is required")) {
    return t("invalid_number_value");
  }
  if (lower.includes("this field is required") || lower.includes("this field may not be blank") || lower.includes("this field may not be null")) {
    return t("fill_all_required");
  }
  if (lower.includes("enter a valid email address")) {
    return t("invalid_email");
  }
  if (lower.includes("token not valid") || lower.includes("authentication credentials were not provided")) {
    return t("error_session_expired");
  }
  return msg;
}

/**
 * Normalizes any RTK Query / DRF API error into:
 * - `summary`: helpful single message for FormAlert & Toast
 * - `fieldErrors`: map of `{ frontendFieldName: localizedMessage }`
 * - `firstField`: first mapped field name (used to redirect steps / focus inputs)
 */
export function extractApiError(
  error,
  t,
  { fieldMap = {}, fallbackKey = "something_went_wrong_try_again", fallbackParams } = {},
) {
  const status = error?.status ?? error?.originalStatus;
  const data = error?.data;
  const fieldErrors = {};
  const nonFieldMessages = [];
  let firstField = null;

  if (status === "FETCH_ERROR" || status === "TIMEOUT_ERROR") {
    return {
      status,
      summary: t("error_network_offline"),
      fieldErrors,
      firstField,
    };
  }

  if (data && typeof data === "object" && !Array.isArray(data)) {
    const topLevelKeys = ["error", "detail", "message"];
    for (const key of topLevelKeys) {
      if (data[key]) {
        const text = humanizeBackendMessage(data[key], t);
        if (text) nonFieldMessages.push(text);
      }
    }

    if (Array.isArray(data.non_field_errors)) {
      data.non_field_errors.forEach((item) => {
        const text = humanizeBackendMessage(item, t);
        if (text) nonFieldMessages.push(text);
      });
    }

    Object.entries(data).forEach(([rawKey, val]) => {
      if (topLevelKeys.includes(rawKey) || rawKey === "non_field_errors" || rawKey === "status") {
        return;
      }
      const mappedKey = fieldMap[rawKey] || rawKey;
      const text = humanizeBackendMessage(val, t);
      if (text) {
        fieldErrors[mappedKey] = text;
        if (!firstField) firstField = mappedKey;
      }
    });
  } else if (typeof data === "string" && data.trim() && !data.trim().startsWith("<")) {
    nonFieldMessages.push(humanizeBackendMessage(data, t));
  }

  const fieldValues = Object.values(fieldErrors);
  let summary = nonFieldMessages[0] || fieldValues[0] || "";

  if (!summary) {
    if (status === 401) summary = t("error_session_expired");
    else if (status === 403) summary = t("error_permission_denied");
    else if (status === 404) summary = t("error_not_found");
    else if (status === 429) summary = t("error_too_many_requests");
    else if (typeof status === "number" && status >= 500) summary = t("error_server_unavailable");
    else summary = t(fallbackKey, fallbackParams);
  }

  return {
    status,
    summary,
    fieldErrors,
    firstField,
  };
}

/**
 * Applies parsed backend field errors directly to react-hook-form inputs.
 */
export function applyApiErrorsToForm(parsedError, setError) {
  if (!parsedError?.fieldErrors || typeof setError !== "function") return;
  Object.entries(parsedError.fieldErrors).forEach(([field, message]) => {
    setError(field, { type: "server", message });
  });
}

/**
 * Smoothly scrolls to and focuses the first invalid control inside a form container.
 */
export function scrollToFirstError(containerEl) {
  if (typeof document === "undefined") return;
  const root = containerEl || document;
  requestAnimationFrame(() => {
    const target = root.querySelector('[aria-invalid="true"], [data-field-error="true"]');
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (typeof target.focus === "function" && target.matches("input, select, textarea, button")) {
      target.focus({ preventScroll: true });
    }
  });
}

/**
 * Consistent deduplicated error/success toast helpers aligned with TreiOferte NotificationToasts.
 */
export function showErrorToast(message, toastId) {
  if (!message) return;
  toast.error(message, {
    ...(toastId ? { toastId } : {}),
    autoClose: 5500,
  });
}

export function showSuccessToast(message, toastId) {
  if (!message) return;
  toast.success(message, {
    ...(toastId ? { toastId } : {}),
    autoClose: 4000,
  });
}
