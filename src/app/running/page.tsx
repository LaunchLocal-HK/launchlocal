"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { isDraft } from "@/features/campaign/draft";
import { readBrief } from "@/features/campaign/brief";

export default function Running() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "missing" | "failed">(
    "loading",
  );

  useEffect(() => {
    const brief = readBrief();
    if (!brief) {
      setState("missing");
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setState("failed");
    }, 15000);

    const generate = async () => {
      try {
        const response = await fetch("/api/campaign", {
          method: "POST",
          body: JSON.stringify(brief),
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const campaign = await response.json();
        if (controller.signal.aborted) return;
        if (!isDraft(campaign, brief)) throw Error();
        sessionStorage.removeItem("approval");
        sessionStorage.setItem("campaign", JSON.stringify(campaign));
        location.replace("/review");
      } catch {
        if (!controller.signal.aborted) setState("failed");
      } finally {
        clearTimeout(timer);
      }
    };

    void generate();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  if (state === "loading")
    return <h1 aria-live="polite">Preparing your draft…</h1>;
  if (state === "missing") {
    return (
      <>
        <h1>No brief found.</h1>
        <a className="mt-6 block underline" href="/create">
          Create a new brief
        </a>
      </>
    );
  }
  return (
    <>
      <h1>Couldn’t generate drafts.</h1>
      <p role="alert">
        Your brief is still here. Try again or edit your details.
      </p>
      <div className="flex flex-wrap items-center gap-5">
        <Button
          onClick={() => {
            setState("loading");
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
        <a className="underline" href="/create">
          Edit brief
        </a>
      </div>
    </>
  );
}
