import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorInfo } from '../api/client';
import { FormError, FieldError } from '../components/FormError';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login(form.email, form.password);
      // Go back to the page they originally asked for, or the ticket list
      navigate(location.state?.from?.pathname || '/tickets', { replace: true });
    } catch (err) {
      setError(getErrorInfo(err));
      setSubmitting(false);
    }
  }

  const fieldErrors = error?.fieldErrors || {};

  return (
    <main className="container">
      <div className="card card-narrow">
        <h1>Log in</h1>
        <FormError error={error} />

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              className={fieldErrors.email ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.email} />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              className={fieldErrors.password ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.password} />
          </div>

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className="muted">
          No account? <Link to="/register">Register</Link>
        </p>
      </div>
    </main>
  );
}