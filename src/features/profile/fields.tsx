// 입력 폼 공통 필드. name 속성을 두지 않는다: 출생 정보가 URL에 실리지 않게 한다.
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export const CONTROL = "min-h-11 w-full rounded-md border border-input bg-background px-3 text-base aria-invalid:border-error";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-caption text-error">
      {message}
    </p>
  );
}

export function TextField({ label, error, className, ...props }: ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-caption font-semibold">
        {label}
      </label>
      <input id={id} className={CONTROL} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} autoComplete="off" {...props} />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function SelectField({ label, error, children, ...props }: ComponentProps<"select"> & { label: string; error?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-caption font-semibold">
        {label}
      </label>
      <select id={id} className={CONTROL} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} {...props}>
        {children}
      </select>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

type Option<T extends string> = { value: T; label: string };

export function RadioGroup<T extends string>({ legend, options, value, onChange }: { legend: string; options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  const group = useId();
  return (
    <fieldset>
      <legend className="text-caption font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-x-6">
        {options.map((option) => (
          <label key={option.value} className={cn("inline-flex min-h-11 cursor-pointer items-center gap-2", option.value === value && "font-semibold")}>
            <input type="radio" name={group} className="size-4 accent-foreground" checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
