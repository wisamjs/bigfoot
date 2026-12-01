import { UserRound } from "lucide-react";
import { Avatar as AvatarRoot, AvatarFallback, AvatarImage } from "@/components/ui";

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
 * circle, or their initials on the brand's soft fill while it loads or when there is none. With no
 * name, as on a share link made before Bigfoot stored names, a person icon in their place (BIG-329).
 * Decorative: the name is written beside it.
 */
export function Avatar({ name, image, size = "sm" }: { name: string | null; image?: string | null; size?: "sm" | "md" }) {
  return (
    <AvatarRoot size={size} aria-hidden>
      {image && <AvatarImage src={image} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback>{name ? initials(name) : <UserRound className="size-1/2" />}</AvatarFallback>
    </AvatarRoot>
  );
}
