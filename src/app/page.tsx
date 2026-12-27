import { Button } from "@/components/ui/button";
export default function Home() {
  return (
    <>
      <h1>Take your shop beyond Hong Kong.</h1>
      <p>
        Turn a product story into a local campaign. Preview a caption, review it
        and explore sample results.
      </p>
      <Button asChild size="lg">
        <a href="/create">Create a demo campaign →</a>
      </Button>
    </>
  );
}
