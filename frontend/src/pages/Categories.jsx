/*
 * pages/Categories.jsx - CRUD for categories, built on the shared CrudPage.
 */
import CrudPage from '../components/CrudPage.jsx';

const FIELDS = [
  { key: 'name', label: 'Name', required: true, full: true },
  { key: 'description', label: 'Description', as: 'textarea', full: true },
];

const COLUMNS = [
  { key: 'name', header: 'Name', render: (c) => <strong>{c.name}</strong> },
  { key: 'description', header: 'Description', render: (c) => c.description || <span className="muted">None</span> },
  { key: 'product_count', header: 'Products', align: 'right' },
];

export default function Categories() {
  return (
    <CrudPage title="Categories" intro="Group products so reports and filters stay organised."
      resource="/categories" noun="category" fields={FIELDS} columns={COLUMNS} />
  );
}
