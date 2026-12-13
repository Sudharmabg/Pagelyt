"use client";

import { useEffect, useState } from "react";
import { sessionFresh } from "@/lib/session-age";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { HireForm, type HireWho } from "../hire-modal";

/* The "Work with me" request form on /hire-a-developer, the same form as the pop-up (hire-modal.tsx). Signed-in
   people send with their account; everyone else types a name and email and passes the human check. */
export function HireFormBox() {
  const [who, setWho] = useState<HireWho | null | undefined>(() => (supabaseBrowser() ? undefined : null));

  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    let live = true;
    void sb.auth.getSession().then(({ data }) => {
      if (!live) return;
      const s = data.session;
      if (!s || !sessionFresh(s.access_token)) return setWho(null);
      const meta = s.user.user_metadata as { name?: unknown } | undefined;
      const email = s.user.email ?? "";
      setWho({ uid: s.user.id, email, token: s.access_token, name: typeof meta?.name === "string" && meta.name.trim() ? meta.name.trim() : email.split("@")[0] });
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="hn-modal hn-inline is-in" id="request">
      {who === undefined ? <p className="hn-wait">Loading the form…</p> : <HireForm who={who} />}
    </div>
  );
}
