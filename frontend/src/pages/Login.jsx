/*
 * pages/Login.jsx - Login form. On success the JWT is saved by AuthContext
 * and the user is sent to the page they originally asked for (or the dashboard).
 */
import { Bell, Boxes, ChartColumn, LineChart, LogIn } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { errorMessage } from '../api/client.js';
import Button from '../components/Button.jsx';
import Field from '../components/Field.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function Login() {
  usePageTitle('Log in');
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Login failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <aside className="login-aside">
        <Link to="/welcome" className="brand lp-brand" aria-label="Smart Inventory home">
          <span className="brand-mark"><Boxes size={16} aria-hidden="true" /></span>
          <span className="brand-name">Smart Inventory</span>
        </Link>
        <p className="statement">Know what to reorder before the shelf is empty.</p>
        <ul>
          <li><span className="tile"><Bell size={16} aria-hidden="true" /></span>Low-stock alerts the moment a product runs short</li>
          <li><span className="tile"><ChartColumn size={16} aria-hidden="true" /></span>Stock value, best sellers and slow movers at a glance</li>
          <li><span className="tile"><LineChart size={16} aria-hidden="true" /></span>Next month&apos;s demand forecast for every product</li>
        </ul>
      </aside>
      <main className="login-main">
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div>
            <h1>Log in</h1>
            <p className="muted">Use your staff account to manage stock.</p>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <Field label="Email" type="email" name="email" autoComplete="username" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label="Password" type="password" name="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" loading={submitting} disabled={!email || !password}>
            <LogIn size={18} aria-hidden="true" />
            Log in
          </Button>
          <p className="login-hint">Demo account: admin@inventory.com with password admin123</p>
          <Link to="/welcome" className="small">Back to the home page</Link>
        </form>
      </main>
    </div>
  );
}
