import Link from "next/link";
import { ArrowRight, ExternalLink, LayoutGrid, MousePointer2, PanelsTopLeft, Sparkles } from "lucide-react";

import { WhiteboardPreview } from "@/components/landing/whiteboard-preview";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const repositoryUrl = "https://github.com/MYTH-09/ai-whiteboard";

const features = [
  {
    icon: MousePointer2,
    title: "Real-time collaboration",
    description: "Edit together with live cursors and shared canvas state.",
  },
  {
    icon: Sparkles,
    title: "AI-powered creation",
    accent: true,
    description: "Generate editable flowcharts, brainstorm ideas and summarize board content.",
  },
  {
    icon: PanelsTopLeft,
    title: "Infinite canvas",
    description: "Organize ideas freely with shapes, arrows, text and sticky notes.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-background font-[family-name:var(--font-geist-sans),sans-serif] text-foreground">
      <header className="border-b border-border">
        <nav aria-label="Main navigation" className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <LayoutGrid aria-hidden="true" className="size-4" />
            </span>
            <span>Whiteboard</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link href="/login" className={buttonVariants({ variant: "ghost" })}>Sign in</Link>
            <Link href="/signup" className={buttonVariants()}>Get started</Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-8">
        <section aria-labelledby="hero-heading" className="mx-auto max-w-3xl pt-16 pb-10 text-center sm:pt-24 sm:pb-14">
          <h1 id="hero-heading" className="text-[clamp(2.5rem,8vw,5.5rem)] leading-[1.02] font-semibold tracking-[-0.065em]">
            Think visually.<br />Build together.
          </h1>
          <p className="mx-auto mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            An intelligent collaborative whiteboard to explore ideas, create diagrams and bring your team&apos;s thinking together.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className={buttonVariants({ size: "lg", className: "h-11 px-5" })}>
              Get started <ArrowRight aria-hidden="true" />
            </Link>
            <Link href="/login" className={buttonVariants({ size: "lg", variant: "outline", className: "h-11 px-5" })}>
              Sign in
            </Link>
          </div>
        </section>

        <WhiteboardPreview />

        <section aria-label="Features" className="my-12 grid gap-5 sm:my-16 md:grid-cols-3">
          {features.map(({ icon: Icon, title, description, accent }) => (
            <div key={title} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <Icon aria-hidden="true" className={accent ? "mb-4 size-5 text-ai" : "mb-4 size-5"} />
              <h2 className="font-semibold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mt-auto border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5 text-sm sm:px-8">
          <span className="font-medium">AI Whiteboard</span>
          <a href={repositoryUrl} className={buttonVariants({ variant: "ghost" })}>
            GitHub <ExternalLink aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
