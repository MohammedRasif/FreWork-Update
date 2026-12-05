import { CheckCircle2, Info, TriangleAlert } from "lucide-react";

/**
 * Reusable inline alert banner matching the TreiOferte editorial palette.
 */
export function FormAlert({ message, variant = "error", className = "" }) {
  if (!message) return null;

  const styles = {
    error: {
      box: "border-[#f1c9c3] bg-[#fff5f3] text-[#a13b32]",
      Icon: TriangleAlert,
      iconColor: "text-[#b3483d]",
      role: "alert",
    },
    warning: {
      box: "border-[#eeddbb] bg-[#fff8e9] text-[#7a5415]",
      Icon: TriangleAlert,
      iconColor: "text-[#c88f2a]",
      role: "alert",
    },
    success: {
      box: "border-[#c7e6d1] bg-[#f2fbf5] text-[#215c37]",
      Icon: CheckCircle2,
      iconColor: "text-[#2c7a4b]",
      role: "status",
    },
    info: {
      box: "border-[#dce2e8] bg-[#f8fafc] text-[#34485c]",
      Icon: Info,
      iconColor: "text-[#172b43]",
      role: "status",
    },
  };

  const cfg = styles[variant] || styles.error;
  const Icon = cfg.Icon;

  return (
    <div
      role={cfg.role}
      aria-live={cfg.role === "alert" ? "assertive" : "polite"}
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-6 ${cfg.box} ${className}`}
    >
      <Icon size={18} className={`mt-0.5 shrink-0 ${cfg.iconColor}`} aria-hidden="true" />
      <p className="min-w-0 flex-1 font-medium">{message}</p>
    </div>
  );
}

/**
 * Consistent inline field-level validation message tied to aria-describedby.
 */
export function FieldError({ id, message, className = "" }) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      data-field-error="true"
      className={`mt-1.5 flex items-start gap-1.5 text-xs font-medium leading-5 text-[#b3483d] ${className}`}
    >
      <TriangleAlert size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}
