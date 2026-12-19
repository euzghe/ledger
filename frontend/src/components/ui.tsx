import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

/** Klavyeyle gezinirken görünen odak çerçevesi (WCAG 2.4.7) */
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600";

const control = `w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-100 ${focusRing}`;

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-slate-800">{label}</span>
      {children}
      {hint && <span className="text-xs text-slate-600">{hint}</span>}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={control} />;
}

/** Tarayıcının büyük varsayılan oku yerine küçük, tutarlı bir ok. */
export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...props} className={`${control} appearance-none pr-9`}>
        {children}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
      >
        <path d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" />
      </svg>
    </div>
  );
}

type Variant = "primary" | "success" | "warning" | "secondary";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-slate-900 text-white hover:bg-slate-700",
  success: "bg-emerald-700 text-white hover:bg-emerald-600",
  warning: "bg-amber-700 text-white hover:bg-amber-600",
  secondary: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
};

const SIZES = {
  md: "px-4 py-2 text-sm",
  sm: "px-3 py-1 text-xs",
};

export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return (
    <button
      type={type}
      {...props}
      className={`rounded-lg font-medium disabled:opacity-50 ${SIZES[size]} ${VARIANTS[variant]} ${focusRing}`}
    />
  );
}

export type Message = { kind: "success" | "error"; text: string } | null;

/** Mesajları ekran okuyuculara da duyurur (aria-live). Kutu hep DOM'da durur, içi değişir. */
export function Alert({ message }: { message: Message }) {
  return (
    <div role="status" aria-live="polite">
      {message && (
        <p
          className={`mt-4 rounded-lg px-4 py-2 text-sm ${
            message.kind === "success" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}