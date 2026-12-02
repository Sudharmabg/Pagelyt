import type { Metadata } from "next";
import { SiteFooter, SiteNav } from "../site-chrome";
import { Account } from "./account";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <>
      <SiteNav />
      <main>
        <section className="sec acct rail-sec" aria-label="Your account">
          <Account />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
