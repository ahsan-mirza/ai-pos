import { BusyButton, DateInput, actionButtonClass, actionIntentFromNodes, fieldClass, inferFieldWidth, inputLeadingIcon, useLocale, type ActionIntent, type FieldWidth } from "@ai-pos/ui";
import { Eye, EyeOff, Search } from "lucide-react";
import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Select, type SelectProps } from "./Select";

const control =
  "box-border h-11 w-full rounded-xl border bg-surface py-0 text-sm font-normal text-charcoal transition placeholder:text-charcoal/40 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:text-charcoal/50";

/** Label above every filter-bar control (store, category, status, search). */
export const filterLabel = "mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[#4B5563] dark:text-zinc-300";

function isDescriptionLabel(label: string): boolean {
  return /\bdescription\b/i.test(label);
}

export function TextField({
  label,
  hint,
  error,
  required = false,
  className = "",
  wrapperClassName = "",
  variant = "form",
  width = "auto",
  type,
  autoComplete,
  endAdornment,
  toggleLabel = "password",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  /** Sits inside the right edge. The input keeps room for it so the text does not move when it appears. */
  endAdornment?: ReactNode;
  /** Names the show/hide control, for example "confirm password". */
  toggleLabel?: string;
  /** `filter` matches FilterSelect: small-caps label and an h-11 control, so a mixed row shares one baseline. */
  variant?: "form" | "filter";
  /** `auto` follows the input type. `fluid` keeps the row, for a filter cell or a field that must span it. */
  width?: FieldWidth | "auto";
  wrapperClassName?: string;
}) {
  const { t } = useLocale();
  const id = useId();
  const fieldId = props.id ?? id;
  const describedBy =
    [props["aria-describedby"], error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined].filter(Boolean).join(" ") ||
    undefined;
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const Icon = inputLeadingIcon({
    type,
    autoComplete: typeof autoComplete === "string" ? autoComplete : undefined,
    inputMode: props.inputMode,
    name: props.name,
    id: props.id,
    placeholder: typeof props.placeholder === "string" ? props.placeholder : undefined,
    label,
  });
  const multiline = isDescriptionLabel(label);
  const isDate = type === "date" || type === "datetime-local";
  const filter = variant === "filter";
  const showIcon = true;
  const endPad = isPassword ? "pr-12" : endAdornment ? "pr-11" : "pr-4";
  const shell = filter
    ? "h-11 w-full rounded-2xl border bg-gray-50 py-0 text-sm font-medium text-charcoal transition placeholder:font-normal placeholder:text-charcoal/40 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    : control;
  const controlClass = `${shell} ${showIcon ? "pl-10" : "ps-4"} ${
    error
      ? `border-danger bg-danger/10 focus:border-danger focus:ring-2 focus:ring-danger ${endPad}`
      : filter
        ? `border-gray-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${endPad}`
        : `border-transparent focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${endPad}`
  } ${className}`;
  const { defaultValue: rawDefault, ...dateProps } = props;
  const explicitWidth = /\bfield-/.test(wrapperClassName);
  const sized = explicitWidth || variant === "filter" ? "" : fieldClass(width === "auto" ? inferFieldWidth({ type, inputMode: props.inputMode, multiline, label }) : width);
  const filterWidth = variant === "filter" && !explicitWidth ? "field-fluid" : "";
  const requiredMark = required ? (
    <span className="text-danger" aria-hidden="true">
      {" "}
      *
    </span>
  ) : null;
  return (
    <label htmlFor={multiline ? undefined : fieldId} className={`${filter ? "block" : "block text-sm font-medium"} ${filterWidth} ${sized} ${wrapperClassName}`}>
      {filter ? (
        <span className={filterLabel}>
          {label}
          {requiredMark}
        </span>
      ) : (
        <>
          {label}
          {requiredMark}
        </>
      )}
      <span className={filter ? "relative block" : "relative mt-1.5 block"}>
        {showIcon ? (
          <Icon
            className={`pointer-events-none absolute left-3 z-10 h-5 w-5 text-gray-400 ${multiline ? "top-3.5" : "top-1/2 -translate-y-1/2"}`}
            aria-hidden="true"
          />
        ) : null}
        {multiline ? (
          <textarea
            {...(props as TextareaHTMLAttributes<HTMLTextAreaElement>)}
            id={fieldId}
            rows={3}
            aria-required={required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`${control} h-auto min-h-24 resize-y border-transparent py-3 pl-10 pr-4 focus:border-orange-500 focus:ring-2 focus:ring-orange-500 ${
              error ? "border-danger bg-danger/10 focus:border-danger focus:ring-danger" : ""
            } ${className}`}
          />
        ) : isDate ? (
          <DateInput
            {...dateProps}
            defaultValue={typeof rawDefault === "string" ? rawDefault : undefined}
            id={fieldId}
            withTime={type === "datetime-local"}
            value={typeof props.value === "string" ? props.value : ""}
            autoComplete={autoComplete}
            aria-required={required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={controlClass}
          />
        ) : (
        <input
          {...props}
          id={fieldId}
          type={isPassword && showPassword ? "text" : type}
          autoComplete={autoComplete}
          required={undefined}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={controlClass}
        />
        )}
        {endAdornment && !multiline && !isPassword ? endAdornment : null}
        {isPassword && !multiline ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={t(showPassword ? `Hide ${toggleLabel}` : `Show ${toggleLabel}`)}
            aria-pressed={showPassword}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
          </button>
        ) : null}
      </span>
      {error ? (
        <span id={`${fieldId}-error`} role="alert" className="mt-1.5 block text-xs font-medium text-danger">
          {error}
        </span>
      ) : hint ? (
        <span id={`${fieldId}-hint`} className="mt-1.5 block text-xs font-normal text-charcoal/50">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

type LabelledSelectProps<T extends string> = Omit<SelectProps<T>, "id" | "labelledBy" | "aria-label"> & {
  label: string;
  hint?: string;
  error?: string;
};

/** Filter-bar search. The icon lives here so every list search looks the same. */
export function SearchField({
  label = "Search",
  hideLabel = false,
  className = "",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label?: string; hideLabel?: boolean }) {
  const id = useId();
  const fieldId = props.id ?? id;
  const grow = /\b(?:flex-1|grow(?:-\[|\b)|w-full|field-fluid)\b/.test(className);
  return (
    <label htmlFor={fieldId} className={`${grow ? "field-fluid" : "field-md"} ${className}`}>
      <span className={hideLabel ? "sr-only" : filterLabel}>{label}</span>
      <span className="relative block">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
        <input
          {...props}
          id={fieldId}
          type="search"
          className="h-11 w-full rounded-full border border-line bg-white pl-10 pr-4 text-sm font-medium text-charcoal transition-all placeholder:font-normal placeholder:text-charcoal/40 hover:border-gray-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 dark:border-zinc-600 dark:bg-zinc-900 dark:placeholder:text-zinc-400 [&::-webkit-search-cancel-button]:hidden"
        />
      </span>
    </label>
  );
}

/** Select inside a form, labelled like `TextField` so mixed rows line up. */
export function SelectField<T extends string>({
  label,
  hint,
  error,
  required = false,
  className = "",
  ...props
}: LabelledSelectProps<T> & { required?: boolean }) {
  const id = useId();
  return (
    <div className={`${/\bfield-/.test(className) ? "" : "field-md"} block ${className}`}>
      <label id={`${id}-label`} htmlFor={id} className="block text-sm font-medium">
        {label}
        {required ? (
          <span className="text-danger" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      <Select
        {...props}
        id={id}
        labelledBy={`${id}-label`}
        invalid={Boolean(error)}
        className="mt-1.5"
      />
      {error ? (
        <span id={`${id}-error`} role="alert" className="mt-1.5 block text-xs font-medium text-danger">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="mt-1.5 block text-xs font-normal text-charcoal/50">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** Select in a list page's filter bar. */
export function FilterSelect<T extends string>({
  label,
  hint,
  hideLabel = false,
  className = "",
  ...props
}: LabelledSelectProps<T> & { hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label id={`${id}-label`} htmlFor={id} className={hideLabel ? "sr-only" : filterLabel}>
        {label}
      </label>
      <Select {...props} id={id} labelledBy={`${id}-label`} />
      {hint ? <span className="mt-1.5 block text-xs text-charcoal/50">{hint}</span> : null}
    </div>
  );
}

const primaryTone =
  "box-border inline-flex h-11 items-center justify-center rounded-full bg-accent px-8 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-accent";

export function PrimaryButton({
  children,
  className,
  loading,
  loadingText,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingText?: string }) {
  return (
    <BusyButton tone={primaryTone} className={className} loading={loading} loadingText={loadingText} {...props}>
      {children}
    </BusyButton>
  );
}

export function GhostButton({
  children,
  className = "",
  intent,
  loading,
  loadingText,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { intent?: ActionIntent; loading?: boolean; loadingText?: string }) {
  const named = typeof props["aria-label"] === "string" ? props["aria-label"] : undefined;
  const resolved = intent ?? actionIntentFromNodes(children, named);
  return (
    <BusyButton tone={actionButtonClass(resolved)} className={className} loading={loading} loadingText={loadingText} {...props}>
      {children}
    </BusyButton>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (message === null) return null;
  return (
    <p role="alert" className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
      {message}
    </p>
  );
}
