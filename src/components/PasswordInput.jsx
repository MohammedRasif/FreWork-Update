import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslation } from "react-i18next";

/**
 * Reusable password input with an independent show/hide eye toggle button.
 * Supports `forwardRef` for direct use with `react-hook-form` or controlled state.
 *
 * @param {object} props
 * @param {string} [props.id] - Input element ID for label binding.
 * @param {string} [props.name] - Field name used by browsers and password managers.
 * @param {string} [props.className] - Additional/override Tailwind classes for the input element.
 * @param {string} [props.toggleTestId] - Optional `data-testid` for the visibility toggle button.
 */
const PasswordInput = forwardRef(function PasswordInput(
  {
    id,
    name,
    className = "h-12 w-full rounded-xl border border-[#dce2e8] bg-white px-4 pr-12 text-sm text-[#172b43] focus:border-[#bd8525] focus:outline-none focus:ring-2 focus:ring-[#e5ad42]/20",
    toggleTestId,
    ...rest
  },
  ref
) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        ref={ref}
        type={visible ? "text" : "password"}
        className={className}
        {...rest}
      />
      <button
        type="button"
        data-testid={toggleTestId}
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? t("hide_password") : t("show_password")}
        className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#718092] transition-colors hover:text-[#172b43]"
      >
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
  );
});

export default PasswordInput;
