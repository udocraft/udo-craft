import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/SiteHeader";
import { FooterSection } from "@/app/_sections/FooterSection";
import { Container } from "@udo/ui";
import { sanitizeCmsHtml } from "@/lib/sanitize-cms-html";
import { getSiteContacts } from "@/lib/site-contacts";

export async function ContentPageShell({
  title,
  html,
  emptyMessage,
  children,
}: {
  title: string;
  html: string | null;
  emptyMessage: string;
  /** Shown under the text. */
  children?: ReactNode;
}) {
  const [tFooter, contacts] = await Promise.all([getTranslations("footer"), getLocale().then(getSiteContacts)]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main id="main" className="flex-1 pb-section pt-32">
        <Container width="prose">
          <header className="mb-10 border-b border-border pb-8">
            <h1 className="text-h1 font-semibold text-balance">{title}</h1>
          </header>
          {html ? (
            <article className="cms-prose" dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(html) }} />
          ) : (
            <p className="text-muted-foreground">{emptyMessage}</p>
          )}
          {children}
        </Container>
      </main>
      <FooterSection
        tagline={tFooter("tagline")}
        copyright={tFooter("copyright")}
        contacts={contacts}
      />
    </div>
  );
}
