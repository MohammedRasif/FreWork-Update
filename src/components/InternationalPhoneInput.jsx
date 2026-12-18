import { forwardRef } from "react";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import flags from "react-phone-number-input/flags";
import ruLabels from "react-phone-number-input/locale/ru.json";
import "react-phone-number-input/style.css";

/**
 * Shared international phone input with country flag/code selector (defaults to Moldova +373).
 * Uses `forwardRef` so it integrates cleanly with both controlled state (SMS OTP login) and
 * `react-hook-form` `Controller` (Registration).
 *
 * @param {object} props
 * @param {string} [props.id] - Input element ID for label binding.
 * @param {string} [props.value] - Current E.164 phone value.
 * @param {(val: string) => void} [props.onChange] - Callback receiving normalized phone value or "".
 * @param {string} [props.placeholder="+373 69 123 456"] - Input placeholder text.
 * @param {boolean} [props.hasError=false] - Applies invalid border styling and `aria-invalid`.
 * @param {string} [props.ariaDescribedBy] - Optional error element ID for screen readers.
 * @param {string} [props.language="ro"] - Active UI locale ('ro' or 'ru' country labels).
 */
const InternationalPhoneInput = forwardRef(function InternationalPhoneInput(
  {
    id,
    value,
    onChange,
    placeholder = "+373 69 123 456",
    hasError = false,
    ariaDescribedBy,
    language = "ro",
  },
  ref
) {
  return (
    <div
      className={`relative flex h-12 w-full items-center rounded-xl border bg-[#fafbfc] px-3.5 transition-colors focus-within:border-[#bd8525] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#e5ad42]/20 ${
        hasError
          ? "border-[#b3483d] focus-within:border-[#b3483d] focus-within:ring-[#b3483d]/20"
          : "border-[#dce2e8]"
      }`}
    >
      <PhoneInput
        id={id}
        ref={ref}
        international
        defaultCountry="MD"
        flags={flags}
        value={value || ""}
        onChange={(val) => onChange?.(val || "")}
        placeholder={placeholder}
        labels={language === "ru" ? ruLabels : undefined}
        countrySelectProps={{
          className: "PhoneInputCountrySelect [color-scheme:light] bg-white text-[#172b43]",
          style: { colorScheme: "light", backgroundColor: "#ffffff", color: "#172b43" },
        }}
        aria-invalid={hasError}
        aria-describedby={ariaDescribedBy}
        className="flex w-full items-center gap-2 [&_.PhoneInputCountry]:flex [&_.PhoneInputCountry]:items-center [&_.PhoneInputCountry]:gap-1.5 [&_.PhoneInputCountryIcon]:h-4 [&_.PhoneInputCountryIcon]:w-6 [&_.PhoneInputCountryIcon]:overflow-hidden [&_.PhoneInputCountryIcon]:rounded-sm [&_.PhoneInputCountryIcon]:shadow-sm [&_.PhoneInputCountrySelectArrow]:border-b-[#7c8b9a] [&_.PhoneInputCountrySelectArrow]:border-r-[#7c8b9a] [&_.PhoneInputCountrySelect]:[color-scheme:light] [&_.PhoneInputCountrySelect]:bg-white [&_.PhoneInputCountrySelect]:text-[#172b43] [&_.PhoneInputCountrySelect_option]:[color-scheme:light] [&_.PhoneInputCountrySelect_option]:bg-white [&_.PhoneInputCountrySelect_option]:text-[#172b43] [&_.PhoneInputInput]:h-full [&_.PhoneInputInput]:w-full [&_.PhoneInputInput]:min-w-0 [&_.PhoneInputInput]:border-none [&_.PhoneInputInput]:bg-transparent [&_.PhoneInputInput]:text-sm [&_.PhoneInputInput]:font-normal [&_.PhoneInputInput]:text-[#172b43] [&_.PhoneInputInput]:outline-none [&_.PhoneInputInput]:placeholder:text-[#96a2af]"
      />
    </div>
  );
});

export { isValidPhoneNumber };
export default InternationalPhoneInput;
