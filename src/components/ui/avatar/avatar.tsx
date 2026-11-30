"use client";

import * as React from "react";
import { cn } from "cn";
import { Avatar as AvatarPrimitive } from "radix-ui";

const SIZES = { sm: "size-8 text-xs", md: "size-10 text-sm" } as const;

/**
 * shadcn/ui Avatar on Radix, restyled per avatars.md: a circle, the image cover-fit, and a fallback
 * (initials) on the brand's soft fill while the image loads or when there is none.
 */
function Avatar({ className, size = "sm", ...props }: React.ComponentProps<typeof AvatarPrimitive.Root> & { size?: keyof typeof SIZES }) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={size}
      className={cn("relative flex shrink-0 overflow-hidden rounded-full select-none", SIZES[size], className)}
      {...props}
    />
  );
}

function AvatarImage({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  return <AvatarPrimitive.Image data-slot="avatar-image" className={cn("aspect-square size-full object-cover", className)} {...props} />;
}

function AvatarFallback({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn("flex size-full items-center justify-center rounded-full bg-brand-soft font-semibold text-fg-brand-strong", className)}
      {...props}
    />
  );
}

export { Avatar, AvatarFallback, AvatarImage };
