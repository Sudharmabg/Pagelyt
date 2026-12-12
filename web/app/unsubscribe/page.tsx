import type { Metadata } from "next";
import { SiteFooter, SiteNav } from "../site-chrome";
import { Unsubscribe } from "./unsubscribe";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

/* The unsubscribe link at the bottom of an outreach email. A button confirms it (a POST), so email link scanners that
   open every URL can't unsubscribe anyone. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string | string[] }> }) {
  const { t } = await searchParams;
  return (
    <>
      <SiteNav />
      <main className="sec">
        <div className="container bk-manage">
          <Unsubscribe t={typeof t === "string" ? t : ""} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
