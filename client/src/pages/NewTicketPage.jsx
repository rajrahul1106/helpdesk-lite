import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorInfo } from '../api/client';
import { FormError, FieldError } from '../components/FormError';
import { CATEGORIES, PRIORITIES } from '../constants';

export default function NewTicketPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    priority: 'Medium',
  });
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
      await api.post('/tickets', {
        title: form.title,
        description: form.description,
        // Leave category out when none is picked, so the server
        // answers "Category is required" instead of an isIn message.
        category: form.category || undefined,
        priority: form.priority,
      });
      navigate('/tickets', { replace: true });
    } catch (err) {
      setError(getErrorInfo(err));
      setSubmitting(false);
    }
  }

  const fieldErrors = error?.fieldErrors || {};

  return (
    <main className="container">
      <div className="card card-narrow">
        <h1>New ticket</h1>
        <p className="muted">Describe the problem and a support agent will pick it up.</p>
        <FormError error={error} />

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="title">Title</label>
            <input
              id="title"
              name="title"
              value={form.title}
              onChange={handleChange}
              className={fieldErrors.title ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.title} />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              rows={5}
              value={form.description}
              onChange={handleChange}
              className={fieldErrors.description ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.description} />
          </div>

          <div className="form-group">
            <label htmlFor="category">Category</label>
            <select
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              className={fieldErrors.category ? 'input-error' : ''}
            >
              <option value="">Choose a category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <FieldError message={fieldErrors.category} />
          </div>

          <div className="form-group">
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className={fieldErrors.priority ? 'input-error' : ''}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <FieldError message={fieldErrors.priority} />
          </div>

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting ? 'Creating ticket…' : 'Create ticket'}
          </button>
        </form>

        <p className="muted">
          <Link to="/tickets">Back to tickets</Link>
        </p>
      </div>
    </main>
  );
}