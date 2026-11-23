import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible native <dialog> confirmation modal.
 * Uses showModal() for native top-layer, inert page, Esc/back-gesture dismissal, and focus return.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Handle native close event (Esc, form method="dialog", or light dismiss)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      if (value === 'confirm') {
        onConfirm();
      } else if (isOpen) {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);

    // Progressive enhancement fallback for light dismiss when closedby="any" is unsupported (e.g. Safari)
    let cleanupPointer: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close('cancel');
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer?.();
    };
  }, [isOpen, onCancel, onConfirm]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-card border border-line p-6 shadow-2xl text-left text-ink"
    >
      <div className="space-y-4">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
            destructive
              ? 'bg-danger-soft border-line text-danger-text'
              : 'bg-amber-50 border-amber-200 text-amber-700'
          }`}
          aria-hidden="true"
        >
          <AlertTriangle className="w-5 h-5 stroke-[1.75]" />
        </div>

        <div>
          <h2 id={titleId} className="text-base font-bold text-ink">
            {title}
          </h2>
          <p id={descId} className="text-xs text-ink-muted mt-1 leading-relaxed">
            {description}
          </p>
        </div>

        <form method="dialog" className="flex items-center gap-2.5 pt-1">
          <button
            type="submit"
            value="cancel"
            autoFocus={destructive}
            className="flex-1 py-2.5 px-4 rounded-xl bg-subtle hover:bg-elevated text-ink font-semibold text-xs transition min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            value="confirm"
            autoFocus={!destructive}
            className={`flex-1 py-2.5 px-4 rounded-xl text-white font-semibold text-xs transition min-h-[44px] focus-visible:outline-none focus-visible:ring-2 cursor-pointer ${
              destructive
                ? 'bg-danger hover:bg-danger-hover focus-visible:ring-danger'
                : 'bg-accent hover:bg-accent-hover focus-visible:ring-accent'
            }`}
          >
            {confirmLabel}
          </button>
        </form>
      </div>
    </dialog>
  );
};
