/*
 * components/ConfirmDialog.jsx - "Are you sure?" dialog for destructive
 * actions. The confirm button uses the same danger style as the Delete
 * button that opened it (token by intent: a destructive action is red everywhere).
 */
import { Trash2 } from 'lucide-react';

import Button from './Button.jsx';
import Modal from './Modal.jsx';

export default function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', loading, onConfirm, onCancel }) {
  return (
    <Modal open={open} title={title} description={message} onClose={onCancel} size="small" role="alertdialog">
      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel} data-autofocus>Cancel</Button>
        <Button variant="danger" loading={loading} onClick={onConfirm}>
          <Trash2 size={16} aria-hidden="true" />
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
