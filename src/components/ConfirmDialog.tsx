import { Modal } from "./Modal";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  onConfirm,
  onCancel,
  danger,
}: ConfirmDialogProps) {
  return (
    <Modal
      onClose={onCancel}
      role="alertdialog"
      ariaLabel={title}
      overlayClassName="fixed inset-0 z-50 flex items-center justify-center bg-ocean-950/50 px-4"
      panelClassName="w-full max-w-sm rounded-xl bg-white p-5 shadow-soft"
    >
      <h2 className="font-display text-lg font-semibold text-ocean-950">{title}</h2>
      <p className="mt-2 text-sm text-ocean-600">{message}</p>
      <div className="mt-5 flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2 text-sm font-semibold text-ocean-600 hover:bg-tide-100"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${
            danger ? "bg-rust-500 hover:bg-rust-600" : "bg-ocean-950 hover:bg-ocean-800"
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
