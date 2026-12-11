/*
 * components/CrudPage.jsx - A complete list + add + edit + delete page,
 * driven by a small config. Categories and Suppliers both use it, so the
 * CRUD behaviour (toasts, validation messages, confirm before delete) is
 * written once.
 *
 * Props:
 *   resource  API path, e.g. "/categories"
 *   noun      singular name for messages, e.g. "category"
 *   fields    form fields: [{ key, label, required?, type?, as?, hint? }]
 *   columns   table columns (see DataTable)
 */
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import client, { errorMessage, fieldErrors } from '../api/client.js';
import usePageTitle from '../hooks/usePageTitle.js';
import Button from './Button.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import DataTable from './DataTable.jsx';
import Field from './Field.jsx';
import Modal from './Modal.jsx';
import { useToast } from './Toast.jsx';
import useFetch from '../hooks/useFetch.js';
import { notifyInventoryChanged } from '../hooks/useUnreadAlerts.js';

function EntityForm({ fields, initial, noun, resource, onSaved, onCancel }) {
  const toast = useToast();
  const [form, setForm] = useState(() => Object.fromEntries(fields.map((f) => [f.key, initial[f.key] ?? ''])));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(initial.id);

  async function handleSubmit(event) {
    event.preventDefault();
    const missing = Object.fromEntries(fields
      .filter((f) => f.required && String(form[f.key]).trim().length < 2)
      .map((f) => [f.key, `Enter a ${f.label.toLowerCase()} (at least 2 characters).`]));
    setErrors(missing);
    setFormError('');
    if (Object.keys(missing).length) return;

    // Empty optional fields are sent as null instead of "".
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, String(v).trim() || null]));
    setSaving(true);
    try {
      if (isEdit) await client.put(`${resource}/${initial.id}`, body);
      else await client.post(resource, body);
      toast.success(`${body.name} was ${isEdit ? 'updated' : 'added'}.`);
      notifyInventoryChanged();
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="stack">
      {formError && <div className="form-error" role="alert">{formError}</div>}
      <div className="form-grid two">
        {fields.map((f, i) => (
          <div key={f.key} className={f.full ? 'full' : undefined}>
            <Field label={f.label} required={f.required} type={f.type || 'text'} as={f.as} hint={f.hint}
              value={form[f.key]} error={errors[f.key]} data-autofocus={i === 0 || undefined}
              onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))} />
          </div>
        ))}
      </div>
      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>{isEdit ? 'Save changes' : `Add ${noun}`}</Button>
      </div>
    </form>
  );
}

export default function CrudPage({ title, intro, resource, noun, fields, columns, children }) {
  usePageTitle(title);
  const toast = useToast();
  const list = useFetch(() => client.get(resource), [resource]);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  async function confirmDelete() {
    setDeleteBusy(true);
    try {
      await client.delete(`${resource}/${deleting.id}`);
      toast.success(`${deleting.name} was deleted.`);
      list.reload();
      notifyInventoryChanged();
    } catch (err) {
      // e.g. 400 "Cannot delete 'Grocery': it still has 5 product(s)."
      toast.error(errorMessage(err), 'Not deleted');
    } finally {
      setDeleting(null);
      setDeleteBusy(false);
    }
  }

  const allColumns = [
    ...columns,
    {
      key: 'actions', header: <span className="visually-hidden">Actions</span>, render: (row) => (
        <div className="actions">
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setEditing(row)} aria-label={`Edit ${row.name}`} title="Edit">
            <Pencil size={16} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-danger-ghost btn-sm btn-icon" onClick={() => setDeleting(row)} aria-label={`Delete ${row.name}`} title="Delete">
            <Trash2 size={16} aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  const capitalNoun = noun[0].toUpperCase() + noun.slice(1);
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        <Button onClick={() => setEditing({})}><Plus size={18} aria-hidden="true" />Add {noun}</Button>
      </div>

      {children}

      <DataTable caption={title} columns={allColumns} rows={list.data} loading={list.loading}
        error={list.error} onRetry={list.reload} emptyTitle={`No ${noun} records yet`}
        emptyMessage={`Add a ${noun} to get started.`} />

      <Modal open={Boolean(editing)} title={editing?.id ? `Edit ${editing.name}` : `Add ${noun}`}
        description="Fields marked with * are required." onClose={() => setEditing(null)}>
        {editing && (
          <EntityForm fields={fields} initial={editing} noun={noun} resource={resource}
            onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} title={`Delete ${deleting?.name}?`} loading={deleteBusy}
        message={`${capitalNoun} records that still have products cannot be deleted. This cannot be undone.`}
        confirmLabel={`Delete ${noun}`} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </>
  );
}
