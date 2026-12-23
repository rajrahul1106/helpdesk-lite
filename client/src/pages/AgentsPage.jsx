import { useEffect, useState } from 'react';
import api, { getErrorInfo } from '../api/client';
import { FormError, FieldError } from '../components/FormError';
import { formatDate } from '../utils/format';

const EMPTY_FORM = { name: '', email: '', password: '' };

export default function AgentsPage() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let ignore = false;

    api
      .get('/users/agents')
      .then((res) => {
        if (!ignore) {
          setAgents(res.data.data.agents);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (!ignore) setLoadError(getErrorInfo(err).message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  function retry() {
    setLoading(true);
    setLoadError('');
    setReloadKey((key) => key + 1);
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setSuccessMessage('');

    try {
      // Only name, email and password are sent. The server sets role: 'agent' itself.
      await api.post('/users/agents', form);
      setSuccessMessage(`${form.name.trim()} can now log in as an agent.`);
      setForm(EMPTY_FORM);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFormError(getErrorInfo(err));
    } finally {
      setSubmitting(false);
    }
  }

  const fieldErrors = formError?.fieldErrors || {};

  let list;
  if (loading) {
    list = <p className="muted">Loading agents…</p>;
  } else if (loadError) {
    list = (
      <div className="alert alert-error">
        <p>{loadError}</p>
        <button type="button" className="btn btn-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else if (agents.length === 0) {
    list = <p className="muted">No agents yet. Add one below.</p>;
  } else {
    list = (
      <table className="data-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Joined</th>
          </tr>
        </thead>
        <tbody>
          {agents.map((a) => (
            <tr key={a._id}>
              <td>{a.name}</td>
              <td>{a.email}</td>
              <td>{formatDate(a.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <main className="container">
      <div className="card">
        <div className="page-header">
          <h1>Agents</h1>
          {!loading && !loadError && (
            <p className="muted">
              {agents.length} {agents.length === 1 ? 'agent' : 'agents'}
            </p>
          )}
        </div>
        {list}
      </div>

      <div className="card">
        <h2>Add an agent</h2>
        {successMessage && <div className="alert alert-success">{successMessage}</div>}
        <FormError error={formError} />

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="agent-name">Name</label>
            <input
              id="agent-name"
              name="name"
              autoComplete="off"
              value={form.name}
              onChange={handleChange}
              className={fieldErrors.name ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.name} />
          </div>

          <div className="form-group">
            <label htmlFor="agent-email">Email</label>
            <input
              id="agent-email"
              name="email"
              type="email"
              autoComplete="off"
              value={form.email}
              onChange={handleChange}
              className={fieldErrors.email ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.email} />
          </div>

          <div className="form-group">
            <label htmlFor="agent-password">Password</label>
            <input
              id="agent-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              className={fieldErrors.password ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.password} />
          </div>

          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Creating agent…' : 'Create agent'}
          </button>
        </form>
      </div>
    </main>
  );
}