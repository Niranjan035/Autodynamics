import { useState } from "react";

import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { Notice } from "../feedback/Notice";

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  error?: string | null;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  error = null,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const [pending, setPending] = useState(false);

  const handleConfirm = async () => {
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onCancel}
      title={title}
      description={description}
      size="sm"
      tone={tone}
      footer={
        <>
          <Button
            variant="ghost"
            onClick={onCancel}
            disabled={pending}
            data-autofocus
            autoFocus
          >
            {cancelLabel}
          </Button>
          <Button
            variant={tone === "danger" ? "danger-solid" : "primary"}
            onClick={() => void handleConfirm()}
            isLoading={pending}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {error && (
        <Notice tone="danger" title="Action failed" live>
          {error}
        </Notice>
      )}
    </Dialog>
  );
}
