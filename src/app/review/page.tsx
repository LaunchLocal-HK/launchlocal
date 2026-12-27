"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

export default function Review() {
  const [caption, setCaption] = useState<string | null>();
  useEffect(() => setCaption(sessionStorage.getItem("caption")), []);
  return (
    <>
      <h1>Review your draft.</h1>
      <p className="break-words">{caption ?? "No saved draft."}</p>
      {caption && (
        <Button onClick={() => location.assign("/dashboard")}>
          Approve demo · View sample results
        </Button>
      )}
      <a className="block mt-5" href="/create">
        Start again
      </a>
    </>
  );
}
