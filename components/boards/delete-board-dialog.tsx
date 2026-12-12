"use client";

import { useActionState } from "react";

import { LoaderCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { deleteBoardAction } from "@/app/(workspace)/dashboard/actions";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  initialBoardActionState,
  type BoardActionState,
} from "@/lib/boards/types";

type DeleteBoardDialogProps = {
  boardId: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function DeleteBoardDialog({
  boardId,
  title,
  open,
  onOpenChange,
}: DeleteBoardDialogProps) {
  const [state, formAction, isPending] = useActionState(
    async (
      previousState: BoardActionState,
      formData: FormData,
    ): Promise<BoardActionState> => {
      const result = await deleteBoardAction(previousState, formData);

      if (result.status === "success") {
        toast.success(result.message ?? "Board deleted.");
        onOpenChange(false);
      }

      return result;
    },
    initialBoardActionState,
  );

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) {
          onOpenChange(nextOpen);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-lg bg-destructive/10">
            <Trash2 className="size-5 text-destructive" />
          </div>

          <AlertDialogTitle>Delete board?</AlertDialogTitle>

          <AlertDialogDescription className="break-words">
            Are you sure you want to delete &quot;{title}&quot;? This action
            cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <form action={formAction} className="space-y-4" aria-busy={isPending}>
          <input type="hidden" name="boardId" value={boardId} />

          {state.status === "error" && state.message && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
            >
              {state.message}
            </p>
          )}

          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              autoFocus
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>

            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending && <LoaderCircle className="size-4 animate-spin" />}

              {isPending ? "Deleting..." : "Delete board"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
