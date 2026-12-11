/*
 * pages/Login.jsx - Log in to your shop.
 * On success the JWT is saved by AuthContext and the user goes to the page
 * they originally asked for (or the dashboard). "Use the demo account" fills
 * in the demo shop's credentials for evaluators.
 */
import { LogIn, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { errorMessage } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import Button from '../components/Button.jsx';
import Field from '../components/Field.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

const DEMO = { email: 'admin@inventory.com', password: 'admin123' };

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
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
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

  function fillDemo() {
    setEmail(DEMO.email);
    setPassword(DEMO.password);
    setError('');
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to manage your shop's stock, sales and orders."
      footer={<>New to Smart Inventory? <Link to="/signup">Create your shop</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <Field label="Email" type="email" name="email" autoComplete="username" inputMode="email"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" className="auth-submit" loading={submitting}>
          <LogIn size={18} aria-hidden="true" />Log in
        </Button>
        <div className="auth-divider"><span>or</span></div>
        <Button variant="secondary" className="auth-submit" onClick={fillDemo}>
          <Sparkles size={16} aria-hidden="true" />Use the demo account
        </Button>
        <p className="field-hint auth-note">The demo shop has 25 products and a year of sales history.</p>
      </form>
    </AuthLayout>
  );
}
