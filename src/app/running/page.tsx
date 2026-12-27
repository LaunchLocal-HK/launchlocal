"use client";
import { useEffect, useState } from "react";

export default function Running() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/campaign", {
      method: "POST",
      body: sessionStorage.getItem("brief"),
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        sessionStorage.setItem("caption", (await response.json()).caption);
        location.replace("/review");
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  return failed ? (
    <a href="/create">Could not create draft. Return to your brief →</a>
  ) : (
    <h1>Preparing your draft…</h1>
  );
}
