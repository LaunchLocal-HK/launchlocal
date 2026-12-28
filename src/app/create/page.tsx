"use client";
import { Button } from "@/components/ui/button";

export default function Create() {
  return (
    <form
      className="grid max-w-lg gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        sessionStorage.setItem(
          "brief",
          JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
        );
        sessionStorage.removeItem("caption");
        location.assign("/running");
      }}
    >
      <h1>Tell your story.</h1>
      <label>
        Product story
        <input
          name="productStory"
          required
          maxLength={300}
          pattern=".*\S.*"
          placeholder="螺鈿鑲嵌實木梳，石榴花圖案"
        />
      </label>
      <label>
        Audience
        <select name="targetMarket">
          <option value="CN_XHS">Mainland China · Xiaohongshu</option>
          <option value="CN_DOUYIN">Mainland China · Douyin</option>
          <option value="CN_KUAISHOU">Mainland China · Kuaishou</option>
        </select>
      </label>
      <Button>Generate sample caption</Button>
    </form>
  );
}
