/*
 * pages/Suppliers.jsx - CRUD for suppliers, built on the shared CrudPage.
 */
import CrudPage from '../components/CrudPage.jsx';

const FIELDS = [
  { key: 'name', label: 'Company name', required: true },
  { key: 'contact_person', label: 'Contact person' },
  { key: 'phone', label: 'Phone', type: 'tel', hint: 'For example 0300-1234567' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'address', label: 'Address', full: true },
];

const COLUMNS = [
  { key: 'name', header: 'Supplier', render: (s) => <strong>{s.name}</strong> },
  { key: 'contact_person', header: 'Contact' },
  { key: 'phone', header: 'Phone', render: (s) => s.phone && <a href={`tel:${s.phone}`}>{s.phone}</a> },
  { key: 'email', header: 'Email', render: (s) => s.email && <a href={`mailto:${s.email}`}>{s.email}</a> },
  { key: 'address', header: 'Address' },
  { key: 'product_count', header: 'Products', align: 'right' },
];

export default function Suppliers() {
  return (
    <CrudPage title="Suppliers" intro="Who you buy from, and how to reach them."
      resource="/suppliers" noun="supplier" fields={FIELDS} columns={COLUMNS} />
  );
}
