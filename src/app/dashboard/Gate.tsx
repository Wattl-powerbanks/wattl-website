"use client";
import Script from "next/script";
import { useEffect, useState, useRef } from "react";
import { LockKeyhole } from "lucide-react";
import Board from "./Board";
import type { Settings, Snapshot } from "./model";
const post = (input: unknown) =>
  fetch("/dashboard/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
export default function Gate() {
  const [session, set] = useState<{ data: Snapshot; settings: Settings }>();
  const [login, show] = useState<{ client: string; nonce: string }>();
  const [error, warn] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/dashboard/api", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        const body = await r.json();
        if (r.ok) set(body);
        else if (r.status === 401) show(body);
        else warn(body.error);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          warn("Unable to connect. Refresh to retry.");
      });
    const check = async () => {
      if (document.hidden) return;
      const result = await fetch("/dashboard/api?check", {
        cache: "no-store",
      }).catch(() => null);
      if (result?.status === 401 && !controller.signal.aborted)
        location.reload();
    };
    const timer = window.setInterval(() => {
      if (!document.querySelector(".signin")) void check();
    }, 60000);
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  if (session) return <Board data={session.data} initial={session.settings} />;
  return (
    <div className="signin">
      <section>
        <LockKeyhole size={28} />
        <h1>Wattl. Finance</h1>
        <p>Sign in with an approved Google account.</p>
        <div ref={box} />
        {login && (
          <Script
            src="https://accounts.google.com/gsi/client"
            onError={() => warn("Google sign-in could not load.")}
            onReady={() => {
              const { google } = window as unknown as {
                google: {
                  accounts: {
                    id: {
                      initialize: (options: object) => void;
                      renderButton: (
                        node: HTMLElement,
                        options: object,
                      ) => void;
                    };
                  };
                };
              };
              google.accounts.id.initialize({
                client_id: login.client,
                nonce: login.nonce,
                callback: async ({ credential }: { credential: string }) => {
                  const r = await post({ credential }).catch(() => null);
                  if (r?.ok) location.reload();
                  else
                    warn(
                      "Sign-in failed. Refresh and use an approved account.",
                    );
                },
              });
              google.accounts.id.renderButton(box.current!, {
                size: "large",
                shape: "pill",
                width: 250,
              });
            }}
          />
        )}
        <p role="status">{error || (!login ? "Connecting…" : "")}</p>
      </section>
    </div>
  );
}
