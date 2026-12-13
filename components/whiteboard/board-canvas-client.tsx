"use client";

import type { Collaborator } from "@/lib/collaboration/identity";

import "tldraw/tldraw.css";

import { useContext, useLayoutEffect, useState } from "react";
import { TLRemoteSyncError, TLSyncErrorCloseEventReason } from "@tldraw/sync";
import { useTheme } from "next-themes";
import {
  DefaultMenuPanel, DefaultStylePanel, PORTRAIT_BREAKPOINT, Tldraw,
  useBreakpoint, useEditor, useReadonly, type TLStore, type TLUiStylePanelProps,
} from "tldraw";

import { RegisterAssistantEditor } from "./ai/editor-context";
import { BoardThumbnail } from "./board-thumbnail";
import { canvasUiOverrides, configureCanvasContent } from "./canvas-policy";
import { useBoardDocument, type TicketFailure } from "./use-board-document";

function AssistantEditorBridge() {
  const register = useContext(RegisterAssistantEditor);
  const editor = useEditor();
  useLayoutEffect(() => {
    register?.(editor);
    return () => register?.((current) => current === editor ? null : current);
  }, [editor, register]);
  return null;
}

function CanvasPreferences({ forceReadOnly }: { forceReadOnly?: boolean }) {
  const editor = useEditor();
  const { resolvedTheme } = useTheme();

  useLayoutEffect(() => {
    if (resolvedTheme === "light" || resolvedTheme === "dark") {
      editor.setColorMode(resolvedTheme);
    }
  }, [editor, resolvedTheme]);

  useLayoutEffect(() => {
    if (forceReadOnly) editor.updateInstanceState({ isReadonly: true });
  }, [editor, forceReadOnly]);

  return null;
}

function CanvasError() {
  return (
    <div
      role="alert"
      className="grid size-full content-center justify-items-center gap-2 bg-background p-6 text-center"
    >
      <p className="font-medium text-foreground">The canvas couldn’t load.</p>
      <p className="text-sm text-muted-foreground">
        Reload the page or return to the dashboard.
      </p>
    </div>
  );
}

function CanvasMenuPanel() {
  const breakpoint = useBreakpoint();
  const readOnly = useReadonly();
  return (
    <div className="flex min-h-0 flex-col items-start">
      <div className="shrink-0"><DefaultMenuPanel /></div>
      {breakpoint >= PORTRAIT_BREAKPOINT.TABLET_SM && !readOnly && <DefaultStylePanel />}
    </div>
  );
}

// The toolbar's native mobile popover also reads the StylePanel slot.
function MobileCanvasStylePanel(props: TLUiStylePanelProps) {
  return props.isMobile ? <DefaultStylePanel {...props} /> : null;
}

const canvasComponents = {
  ErrorFallback: CanvasError,
  MenuPanel: CanvasMenuPanel,
  StylePanel: MobileCanvasStylePanel,
};

function EditableThumbnail({ boardId }: { boardId: string }) {
  const readOnly = useReadonly();
  return readOnly ? null : <BoardThumbnail boardId={boardId} />;
}

function BoardCanvasEditor({ store, boardId, readOnly }: { store: TLStore; boardId: string; readOnly?: boolean }) {
  return (
    <Tldraw
      store={store}
      components={canvasComponents}
      overrides={canvasUiOverrides}
      onMount={configureCanvasContent}
    >
      <AssistantEditorBridge />
      <CanvasPreferences forceReadOnly={readOnly} />
      <EditableThumbnail boardId={boardId} />
    </Tldraw>
  );
}

type BoardCanvasClientProps = { boardId: string; readOnly?: boolean; collaborator?: Collaborator };

function CanvasConnectionError({ denied }: { denied: boolean }) {
  return (
    <div role="alert" className="grid size-full place-content-center gap-1 p-6 text-center">
      <p className="text-sm font-medium">
        {denied ? "You no longer have access to this board." : "The canvas connection ended."}
      </p>
      <p className="text-xs text-muted-foreground">
        {denied ? "Return to the dashboard or sign in again." : "Reload the page to reconnect."}
      </p>
    </div>
  );
}

function ConnectedCanvas({
  boardId,
  readOnly,
  collaborator,
  ticketFailure,
  onTicketFailure,
}: BoardCanvasClientProps & {
  ticketFailure: TicketFailure | null;
  onTicketFailure: (failure: TicketFailure | null) => void;
}) {
  const connection = useBoardDocument(boardId, onTicketFailure, collaborator);

  if (connection.status === "error") {
    const error = connection.error;
    const denied = error instanceof TLRemoteSyncError && (
      error.reason === TLSyncErrorCloseEventReason.NOT_FOUND ||
      error.reason === TLSyncErrorCloseEventReason.NOT_AUTHENTICATED ||
      error.reason === TLSyncErrorCloseEventReason.FORBIDDEN
    );
    return <CanvasConnectionError denied={denied} />;
  }

  if (connection.status === "loading") {
    return (
      <div role="status" className="grid size-full place-items-center p-6 text-center text-sm text-muted-foreground">
        {ticketFailure === "unavailable" ? "Canvas connection unavailable. Retrying…" : "Connecting to canvas…"}
      </div>
    );
  }

  return (
    <div className="flex size-full min-h-0 flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <BoardCanvasEditor store={connection.store} boardId={boardId} readOnly={readOnly} />
      </div>
      <p role="status" className="shrink-0 border-t bg-card px-3 py-1 text-xs text-muted-foreground sm:px-4">
        {connection.connectionStatus === "online"
          ? "Connected"
          : "Disconnected · Reconnecting. Changes may not have reached the server."}
      </p>
    </div>
  );
}

export function BoardCanvasClient(props: BoardCanvasClientProps) {
  const [ticketFailure, setTicketFailure] = useState<TicketFailure | null>(null);
  if (ticketFailure === "unauthorized") return <CanvasConnectionError denied />;
  return (
    <ConnectedCanvas
      {...props}
      ticketFailure={ticketFailure}
      onTicketFailure={setTicketFailure}
    />
  );
}
