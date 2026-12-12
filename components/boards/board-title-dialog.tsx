"use client";

import { useActionState, useId, useState } from "react";

import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import {
  createBoardAction,
  renameBoardAction,
} from "@/app/(workspace)/dashboard/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  initialBoardActionState,
  type BoardActionState,
} from "@/lib/boards/types";

type BoardTitleDialogProps =
  | {
      mode: "create";
      open: boolean;
      onOpenChange: (open: boolean) => void;
    }
  | {
      mode: "rename";
      open: boolean;
      onOpenChange: (open: boolean) => void;
      boardId: string;
      initialTitle: string;
    };

export function BoardTitleDialog(props: BoardTitleDialogProps) {
  const isRename = props.mode === "rename";
  const initialTitle = isRename ? props.initialTitle : "";

  const [title, setTitle] = useState(initialTitle);

  const inputId = useId();
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const action = isRename ? renameBoardAction : createBoardAction;

  const [state, formAction, isPending] = useActionState(
    async (
      previousState: BoardActionState,
      formData: FormData,
    ): Promise<BoardActionState> => {
      const result = await action(previousState, formData);

      if (result.status === "success") {
        toast.success(result.message ?? "Board saved.");
        props.onOpenChange(false);
      }

      return result;
    },
    initialBoardActionState,
  );

  const titleErrors = state.fieldErrors?.title;

  const trimmedTitle = title.trim();

  const canSubmit =
    trimmedTitle.length > 0 &&
    trimmedTitle.length <= 100 &&
    (!isRename || trimmedTitle !== initialTitle.trim());

  function handleOpenChange(open: boolean) {
    if (!isPending) {
      props.onOpenChange(open);
    }
  }

  return (
    <Dialog open={props.open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isRename ? "Rename board" : "Create board"}
          </DialogTitle>

          <DialogDescription>
            {isRename
              ? "Give your board a new name."
              : "Give your new whiteboard a name to get started."}
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-5" aria-busy={isPending}>
          {props.mode === "rename" && (
            <input type="hidden" name="boardId" value={props.boardId} />
          )}

          <div className="space-y-2">
            <Label htmlFor={inputId}>Board title</Label>

            <Input
              id={inputId}
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. System architecture"
              required
              maxLength={100}
              readOnly={isPending}
              aria-invalid={Boolean(titleErrors?.length)}
              aria-describedby={
                titleErrors?.length ? `${hintId} ${errorId}` : hintId
              }
              className="h-11"
            />

            <div className="flex justify-between">
              <p id={hintId} className="text-xs text-muted-foreground">
                Choose a descriptive name.
              </p>

              <span className="text-xs text-muted-foreground">
                {title.length}/100
              </span>
            </div>

            {Boolean(titleErrors?.length) && (
              <div id={errorId} role="alert" className="space-y-1">
                {titleErrors?.map((error, index) => (
                  <p
                    key={`${error}-${index}`}
                    className="text-xs text-destructive"
                  >
                    {error}
                  </p>
                ))}
              </div>
            )}
          </div>

          {state.status === "error" && state.message && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.message}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => props.onOpenChange(false)}
            >
              Cancel
            </Button>

            <Button type="submit" disabled={isPending || !canSubmit}>
              {isPending && <LoaderCircle className="size-4 animate-spin" />}

              {isPending
                ? isRename
                  ? "Saving..."
                  : "Creating..."
                : isRename
                  ? "Save changes"
                  : "Create board"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
