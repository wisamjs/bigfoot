"use client";

import { Eye, EyeOff } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { Input } from "@/components/ui/input/input";

type PasswordInputProps = Omit<ComponentProps<"input">, "type"> & {
  /** Whether the value shows as text: controlled, so a Suggest that fills it in can also show it. */
  shown: boolean;
  onShownChange: (shown: boolean) => void;
  /** The toggle's name, such as "Show passcode"; it says pressed while the value shows. */
  showLabel: string;
};

/**
 * An Input masked until its eye toggle, at its right edge inside the field, shows the value. The
 * toggle is a 44px-wide pressed button, so a screen reader hears whether the value shows.
 */
function PasswordInput({ shown, onShownChange, showLabel, className, ...props }: PasswordInputProps) {
  return (
    <div data-slot="password-input" className="relative">
      <Input type={shown ? "text" : "password"} className={cn("pr-12", className)} {...props} />
      <button
        type="button"
        onClick={() => onShownChange(!shown)}
        aria-pressed={shown}
        aria-label={showLabel}
        disabled={props.disabled}
        className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-control text-body transition-colors hover:text-heading focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
      >
        {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

export { PasswordInput };
