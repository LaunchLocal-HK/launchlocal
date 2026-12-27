import "./globals.css";
import { Assistant } from "@/features/protocol/assistant";

export const metadata = { title: "LaunchLocal · Campaign studio" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="mx-auto max-w-4xl px-6 py-8">
        <nav className="flex items-center justify-between border-b pb-6">
          <a className="text-xl font-bold" href="/">
            LaunchLocal
          </a>
          <a href="/dashboard">Demo dashboard ↗</a>
        </nav>
        <main className="py-16">{children}</main>
        <Assistant />
      </body>
    </html>
  );
}
