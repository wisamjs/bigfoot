import { Avatar as AvatarRoot, AvatarFallback, AvatarImage } from "@/components/ui";
import type { CurrentUser } from "@/lib/dal";

/** The first letters of the first and last words of a name: "Wisam Zaghal" is "WZ", "Cher" is "C". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return `${first}${last}`.toUpperCase();
}

/**
 * The job seeker's avatar, on the design system's Avatar (avatars.md): Google's photo, cover-fit in a
 * circle, or their initials on the brand's soft fill while it loads or when there is none.
 * Decorative: the name is written beside it.
 */
export function Avatar({ user, size = "sm" }: { user: CurrentUser; size?: "sm" | "md" }) {
  return (
    <AvatarRoot size={size} aria-hidden>
      {user.image && <AvatarImage src={user.image} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback>{initials(user.name || user.firstName)}</AvatarFallback>
    </AvatarRoot>
  );
}
