/**
 * A switch's look with no control of its own, for a menu row that is the control (a menu item
 * with `role="menuitemcheckbox"`, or a label around a real Switch would nest one control in
 * another): Switch's track and thumb (src/components/ui/switch.tsx), hidden from screen readers.
 */
export function SwitchLook({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      data-state={on ? "checked" : "unchecked"}
      className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent bg-line-medium p-0.5 transition-colors data-[state=checked]:bg-brand ${className}`}
    >
      <span
        data-state={on ? "checked" : "unchecked"}
        className="block size-[18px] rounded-full border border-line bg-surface-white shadow-xs transition-transform data-[state=checked]:translate-x-5"
      />
    </span>
  );
}
