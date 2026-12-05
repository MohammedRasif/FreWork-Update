// Shared Google Places city autocomplete loader with automatic plain-text fallback.
// Google Maps JS sets `disabled = true` and `placeholder = "Oops! Something went wrong."`
// when billing, quota, or HTTP referrer checks fail; this module intercepts that state
// so travelers can always type departure/destination cities manually without blocking.

const DEFAULT_GOOGLE_MAPS_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
  "AIzaSyBIVSr8DMIg5U5P_oRIDt1j_Q32ceDQddc";

let scriptState = "idle"; // "idle" | "loading" | "ready" | "failed"
let placesAuthFailed = false;
const trackedInputs = new Set();

function isPlacesUnavailable() {
  return placesAuthFailed || scriptState === "failed";
}

function healPlaceInput(entry) {
  const input = entry?.input;
  if (!input) return;

  if (input.disabled) {
    input.disabled = false;
  }
  if (input.classList.contains("gm-err-autocomplete")) {
    input.classList.remove("gm-err-autocomplete");
  }
  if (input.placeholder && /oops|something went wrong/i.test(input.placeholder)) {
    input.placeholder = entry.originalPlaceholder || "";
  }
  if (input.style?.backgroundImage && input.style.backgroundImage.includes("data:image")) {
    input.style.backgroundImage = "";
  }
}

function healAllTrackedInputs() {
  trackedInputs.forEach((entry) => healPlaceInput(entry));
  if (typeof document !== "undefined") {
    document.querySelectorAll("input.gm-err-autocomplete").forEach((el) => {
      el.disabled = false;
      el.classList.remove("gm-err-autocomplete");
      if (/oops|something went wrong/i.test(el.placeholder || "")) {
        el.placeholder = el.dataset.originalPlaceholder || "";
      }
      el.style.backgroundImage = "";
    });
    document.querySelectorAll(".pac-container").forEach((el) => {
      el.style.display = "none";
    });
  }
}

function markGooglePlacesFailed() {
  placesAuthFailed = true;
  scriptState = "failed";
  healAllTrackedInputs();
}

export function loadGooglePlacesScript(onScriptError) {
  if (typeof window === "undefined") return;

  if (!window.__treiGmAuthInstalled) {
    window.__treiGmAuthInstalled = true;
    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = (...args) => {
      console.warn(
        "Google Maps Places API unavailable (auth/billing/referrer). Falling back to manual city input.",
      );
      markGooglePlacesFailed();
      if (typeof prevAuthFailure === "function") {
        try {
          prevAuthFailure(...args);
        } catch {
          // Ignore errors from any prior handler.
        }
      }
    };
  }

  if (isPlacesUnavailable() || window.google?.maps?.places) {
    if (window.google?.maps?.places && !placesAuthFailed) {
      scriptState = "ready";
    }
    return;
  }

  const existingScript = document.querySelector(
    'script[src*="maps.googleapis.com/maps/api/js"]',
  );
  if (existingScript) {
    scriptState = "loading";
    return;
  }

  scriptState = "loading";
  const script = document.createElement("script");
  script.src = `https://maps.googleapis.com/maps/api/js?key=${DEFAULT_GOOGLE_MAPS_KEY}&libraries=places`;
  script.async = true;
  script.defer = true;
  script.onload = () => {
    if (!placesAuthFailed && window.google?.maps?.places) {
      scriptState = "ready";
    }
  };
  script.onerror = () => {
    markGooglePlacesFailed();
    if (typeof onScriptError === "function") {
      onScriptError();
    }
  };
  document.head.appendChild(script);
}

/**
 * Attach Google Places city autocomplete to a text input while guaranteeing that
 * API auth/billing failures never leave the input disabled or showing Google's error text.
 */
export function attachCityAutocomplete(
  input,
  onPlaceSelected,
  autocompleteOptions = { types: ["(cities)"] },
) {
  if (!input || typeof window === "undefined") {
    return () => {};
  }

  if (input.dataset.originalPlaceholder === undefined) {
    input.dataset.originalPlaceholder = input.placeholder || "";
  }
  const entry = {
    input,
    originalPlaceholder: input.dataset.originalPlaceholder,
  };
  trackedInputs.add(entry);

  if (isPlacesUnavailable() || !window.google?.maps?.places) {
    healPlaceInput(entry);
    return () => {
      trackedInputs.delete(entry);
    };
  }

  // Watch for async gm-err-autocomplete DOM mutations from Google Maps JS
  const observer = new MutationObserver(() => {
    const hasErrorClass = input.classList.contains("gm-err-autocomplete");
    const hasErrorPlaceholder = /oops|something went wrong/i.test(input.placeholder || "");
    if (hasErrorClass || hasErrorPlaceholder) {
      markGooglePlacesFailed();
    }
  });
  observer.observe(input, {
    attributes: true,
    attributeFilter: ["disabled", "class", "placeholder", "style"],
  });

  if (!input._hasGoogleAutocomplete) {
    try {
      const instance = new window.google.maps.places.Autocomplete(input, autocompleteOptions);
      input._hasGoogleAutocomplete = true;
      instance.addListener("place_changed", () => {
        const place = instance.getPlace();
        const locationValue = place?.formatted_address || place?.name || input.value || "";
        if (locationValue && typeof onPlaceSelected === "function") {
          onPlaceSelected(locationValue);
        }
      });
    } catch {
      markGooglePlacesFailed();
    }
  }

  // Recover immediately if Places failed synchronously during constructor
  if (
    input.classList.contains("gm-err-autocomplete") ||
    /oops|something went wrong/i.test(input.placeholder || "")
  ) {
    markGooglePlacesFailed();
  }

  return () => {
    observer.disconnect();
    trackedInputs.delete(entry);
  };
}

export function isGooglePlacesReady() {
  return !isPlacesUnavailable() && Boolean(window.google?.maps?.places);
}
