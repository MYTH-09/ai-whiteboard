"use client";

import { Tabs } from "@base-ui/react/tabs";
import { Copy, GitBranch, Lightbulb, ListChecks, LoaderCircle, Sparkles, X } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";
import type { BoardRole } from "@/lib/boards/permissions";
import type { Editor } from "tldraw";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { FlowchartPreview } from "./flowchart-preview";
import type { Mode } from "./request";
import { useAssistant } from "./use-assistant";

const modes = [
  { id: "flowchart", label: "Flowchart", Icon: GitBranch },
  { id: "brainstorm", label: "Brainstorm", Icon: Lightbulb },
  { id: "summary", label: "Summary", Icon: ListChecks },
] as const;
const examples = {
  flowchart: [
    ["Request approval", "An employee submits a request. A manager approves or rejects it. Approved requests go to fulfillment. Rejected requests return to the employee with feedback."],
    ["Support triage", "A support ticket arrives. If it is urgent, page the on-call engineer. Otherwise put it in the standard queue. Both paths end by notifying the customer."],
  ],
  brainstorm: [
    ["Improve onboarding", "Suggest practical ways to improve the first week for new team members."],
    ["Plan a workshop", "Brainstorm short activities for a remote team workshop on improving handoffs."],
  ],
} as const;

type Props = {
  id: string;
  boardId: string;
  title: string;
  editor: Editor | null;
  role?: BoardRole;
  open: boolean;
  mobile?: boolean;
  focusOnOpen?: boolean;
  trigger: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
};

export function AssistantPanel({ id, boardId, title, editor, role, open, mobile = false, focusOnOpen = true, trigger, onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const assistant = useAssistant(boardId, title, editor, role);
  const { mode, prompt, current } = assistant;
  const result = current?.result;
  const loading = current?.loading;
  const headingId = `${id}-title`;
  const canInsert = assistant.online && !assistant.readOnly && !current?.inserted && !current?.placing;

  useEffect(() => {
    if (open && !mobile && focusOnOpen) heading.current?.focus();
  }, [open, mobile, focusOnOpen]);

  function close() {
    onClose();
    if (!mobile) trigger.current?.focus();
  }

  const body = (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b px-4 py-3">
        <span className="grid size-8 place-items-center rounded-md bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
          <Sparkles size={16} aria-hidden="true" />
        </span>
        {mobile
          ? <SheetTitle id={headingId}>AI Assistant</SheetTitle>
          : <h2 ref={heading} tabIndex={-1} id={headingId} className="text-sm font-semibold">AI Assistant</h2>}
        {!mobile && (
          <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Close AI Assistant" onClick={close}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>

      <Tabs.Root
        value={mode}
        onValueChange={(next) => assistant.changeMode(next as Mode)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <Tabs.List aria-label="AI mode" className={`m-3 grid shrink-0 gap-1 rounded-lg bg-muted p-1 ${assistant.viewerOnly ? "grid-cols-1" : "grid-cols-3"}`}>
          {modes.filter(({ id }) => !assistant.viewerOnly || id === "summary").map(({ id, label, Icon }) => (
            <Tabs.Tab
              key={id}
              value={id}
              className="flex min-w-0 items-center justify-center gap-1 rounded-md px-1 py-1.5 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring data-active:bg-background data-active:text-violet-700 data-active:shadow-sm dark:data-active:text-violet-300"
            >
              <Icon size={14} aria-hidden="true" />
              {label}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={mode} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-5 outline-none">
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void assistant.generate(); }}>
            {mode === "summary" ? (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Summarize supported text and connections on the current canvas page.
              </p>
            ) : (
              <>
                <label htmlFor={`${id}-prompt`} className="block text-sm font-medium">
                  {mode === "flowchart" ? "Describe a process" : "What are you brainstorming?"}
                </label>
                <textarea
                  id={`${id}-prompt`}
                  aria-describedby={`${id}-length`}
                  value={prompt}
                  maxLength={4000}
                  onChange={(event) => assistant.setPrompt(event.target.value)}
                  disabled={loading}
                  placeholder={mode === "flowchart" ? "Describe the steps and decisions…" : "Describe the topic or problem…"}
                  className="block min-h-28 w-full resize-y rounded-lg border border-input bg-background p-2.5 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70"
                />
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap gap-1">
                    {examples[mode].map(([label, value]) => (
                      <Button key={label} type="button" variant="outline" size="xs" disabled={loading} onClick={() => assistant.setPrompt(value)}>
                        {label}
                      </Button>
                    ))}
                  </div>
                  <span id={`${id}-length`} className="text-xs tabular-nums text-muted-foreground">
                    {prompt.length.toLocaleString()} / 4,000
                  </span>
                </div>
              </>
            )}
            {!assistant.page && <p className="text-xs text-muted-foreground">Waiting for the canvas to load.</p>}
            {mode === "summary" && assistant.page && !assistant.online &&
              <p className="text-xs text-muted-foreground">Reconnect the canvas to summarize this page.</p>}
            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={!assistant.canGenerate}
                className="bg-violet-700 text-white hover:bg-violet-800 dark:bg-violet-400 dark:text-violet-950 dark:hover:bg-violet-300"
              >
                {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                {loading ? "Generating…" : result ? "Regenerate" : mode === "summary" ? "Summarize page" : mode === "brainstorm" ? "Generate ideas" : "Generate flowchart"}
              </Button>
              {loading && <Button type="button" variant="ghost" onClick={assistant.cancel}>Cancel</Button>}
            </div>
            {loading && <p role="status" className="sr-only">Generating {mode}.</p>}
          </form>

          {current?.error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-sm text-destructive">{current.error}</p>}
          {result && <p role="status" className={current.feedback ? "text-xs text-muted-foreground" : "sr-only"}>{current.feedback ?? "Result ready."}</p>}
          {result?.mode === "flowchart" && <FlowchartPreview graph={result.value} />}
          {result?.mode === "brainstorm" && (
            <section aria-label="Brainstorm result" className="space-y-2">
              <h3 className="text-sm font-semibold break-words">{result.value.title}</h3>
              <ul className="grid gap-1.5">
                {result.value.ideas.map((idea) => <li key={idea} className="rounded-md border bg-card px-3 py-2 text-sm whitespace-pre-wrap break-words">{idea}</li>)}
              </ul>
            </section>
          )}
          {result && result.mode !== "summary" && (
            <div className="space-y-1.5">
              <Button type="button" variant="outline" disabled={!canInsert} onClick={() => { void assistant.insert().then((placed) => { if (placed && mobile) close(); }); }}>
                {current.inserted ? "Inserted" : current.placing ? "Preparing notes…" : result.mode === "flowchart" ? "Insert into canvas" : "Insert sticky notes"}
              </Button>
              {!canInsert && !current.inserted && !current.placing && (
                <p className="text-xs text-muted-foreground">
                  {assistant.readOnly ? "This canvas is read-only." : "Reconnect the canvas to insert this result."}
                </p>
              )}
            </div>
          )}
          {result?.mode === "summary" && (
            <section aria-label="Summary result" className="space-y-3 text-sm break-words">
              <p className="text-xs text-muted-foreground">This summary reflects the page at generation time. Regenerate after edits.</p>
              <div>
                <h3 className="font-semibold">Overview</h3>
                <p className="mt-1 whitespace-pre-wrap">{result.value.overview}</p>
              </div>
              <div>
                <h3 className="font-semibold">Key points</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5">{result.value.keyPoints.map((point, index) => <li key={index}>{point}</li>)}</ul>
              </div>
              {result.value.actionItems.length > 0 && (
                <div>
                  <h3 className="font-semibold">Action items</h3>
                  <ul className="mt-1 list-disc space-y-1 pl-5">{result.value.actionItems.map((item, index) => <li key={index}>{item}</li>)}</ul>
                </div>
              )}
              <Button type="button" variant="outline" onClick={() => void assistant.copy()}>
                <Copy aria-hidden="true" /> Copy summary
              </Button>
            </section>
          )}
        </Tabs.Panel>
      </Tabs.Root>
    </>
  );

  if (mobile) return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <SheetContent id={id} className="w-[min(100vw,26rem)] gap-0 sm:max-w-none" finalFocus={trigger}>
        {body}
      </SheetContent>
    </Sheet>
  );
  if (!open) return null;
  return (
    <aside
      id={id}
      aria-labelledby={headingId}
      onKeyDown={(event) => { if (event.key === "Escape") close(); }}
      className="flex w-[min(40vw,24rem)] shrink-0 flex-col border-l bg-card"
    >
      {body}
    </aside>
  );
}
