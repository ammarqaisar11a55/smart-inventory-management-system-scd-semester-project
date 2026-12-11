/*
 * pages/Signup.jsx - Create your own shop.
 *
 * POST /auth/register creates a new, empty shop with this person as its
 * owner and returns a JWT, so the user lands straight on their dashboard.
 * Every shop's inventory is separate from every other shop's.
 */
import { Check, Circle, Store } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { errorMessage, fieldErrors } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import Button from '../components/Button.jsx';
import Field from '../components/Field.jsx';
import PasswordField from '../components/PasswordField.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Enter your name.';
  if (form.shop_name.trim().length < 2) errors.shop_name = 'Enter the name of your shop.';
  if (!EMAIL.test(form.email.trim())) errors.email = 'Enter a valid email address, for example ali@shop.pk.';
  if (form.password.length < 8) errors.password = 'Use at least 8 characters.';
  return errors;
}

export default function Signup() {
  usePageTitle('Create your shop');
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', shop_name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const longEnough = form.password.length >= 8;

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setSubmitting(true);
    try {
      const user = await register({
        name: form.name.trim(), shop_name: form.shop_name.trim(), email: form.email.trim(), password: form.password,
      });
      toast.success(`${user.shop_name} is ready. Start by adding a category.`, `Welcome, ${user.name.split(' ')[0]}`);
      navigate('/', { replace: true });
    } catch (err) {
      const fields = fieldErrors(err);
      if (err.response?.status === 409) fields.email = errorMessage(err);
      setErrors(fields);
      if (!Object.keys(fields).length) setFormError(errorMessage(err, 'Sign up failed.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your shop"
      subtitle="Set up your own inventory. It stays private to your account."
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {formError && <div className="form-error" role="alert">{formError}</div>}
        <Field label="Your name" name="name" autoComplete="name" required value={form.name}
          onChange={set('name')} error={errors.name} />
        <Field label="Shop name" name="shop_name" autoComplete="organization" required value={form.shop_name}
          onChange={set('shop_name')} error={errors.shop_name} hint="Shown on your dashboard and receipts" />
        <Field label="Email" type="email" name="email" autoComplete="email" inputMode="email" required
          value={form.email} onChange={set('email')} error={errors.email} />
        <PasswordField autoComplete="new-password" required value={form.password} onChange={set('password')}
          error={errors.password} />
        <p className={longEnough ? 'password-rule met' : 'password-rule'} aria-live="polite">
          {longEnough ? <Check size={14} aria-hidden="true" /> : <Circle size={14} aria-hidden="true" />}
          At least 8 characters{longEnough ? ' (done)' : ''}
        </p>
        <Button type="submit" className="auth-submit" loading={submitting}>
          <Store size={18} aria-hidden="true" />Create my shop
        </Button>
      </form>
    </AuthLayout>
  );
}
