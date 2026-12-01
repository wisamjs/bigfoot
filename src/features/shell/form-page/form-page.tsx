import type { ComponentType, ReactNode } from "react";
import { Container, Card } from "@/components/ui";
import { AppFooter } from "@/features/shell/app-footer/app-footer";
import { HomeBackLink } from "@/features/shell/back-links/back-links";

/**
 * Without `children` it is the loading state, which mustn't hold a form that would throw away
 * what was typed. The page passes `guard` (UnsavedChanges), as shell can't import from a feature.
 */
export function FormPage({
  header,
  title,
  subtitle,
  badge,
  heading,
  back,
  notice,
  guard: Guard,
  wide = false,
  children,
}: {
  header: ReactNode;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  heading?: ReactNode;
  back?: ReactNode;
  notice?: ReactNode;
  guard?: ComponentType<{ children: ReactNode }>;
  wide?: boolean;
  children?: ReactNode;
}) {
  const column = (
    <>
      {back ?? <HomeBackLink />}
      {notice}
      {wide && children ? children : (heading ?? <TitleBlock title={title} subtitle={subtitle} badge={badge} />)}
      {!wide && <Card className="p-6">{children}</Card>}
    </>
  );

  return (
    <>
      {header}
      <main id="main" className="py-12">
        <Container>
          <div className={`mx-auto flex flex-col gap-6 ${wide ? "" : "max-w-form"}`}>{Guard ? <Guard>{column}</Guard> : column}</div>
        </Container>
      </main>
      <AppFooter />
    </>
  );
}

/** The page's title, with its subtitle and badge under it. */
export function TitleBlock({
  title,
  subtitle,
  badge,
  className,
}: {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <h1 className="m-0 type-page-title text-heading">{title}</h1>
      {Boolean(subtitle || badge) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {subtitle && <p className="m-0 type-body text-body">{subtitle}</p>}
          {badge}
        </div>
      )}
    </div>
  );
}
