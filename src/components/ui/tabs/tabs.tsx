"use client";

import { Tabs as TabsPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "cn";

/*
 * shadcn/ui's Tabs in Candy's underline look (tabs.md): a line under the list, the current tab in
 * the heading colour with a 3px brand underline. On a phone the tabs share the list's width. Radix
 * gives the roles, arrow keys between tabs, and each panel labelled by its tab.
 */

function Tabs({ className, ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-6", className)} {...props} />;
}

function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List data-slot="tabs-list" className={cn("flex gap-2 border-b border-line-medium", className)} {...props} />;
}

function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "-mb-px inline-flex min-h-12 cursor-pointer items-center justify-center gap-1.5 rounded-t-control border-b-3 border-transparent px-1.5 py-2.5 text-base font-medium whitespace-nowrap text-body transition-colors max-sm:flex-1 max-sm:basis-0 sm:px-4",
        "hover:border-line-medium hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none",
        "data-[state=active]:border-brand data-[state=active]:font-bold data-[state=active]:text-heading",
        "disabled:cursor-not-allowed disabled:text-body-subtle",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "flex flex-col gap-6 rounded-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
