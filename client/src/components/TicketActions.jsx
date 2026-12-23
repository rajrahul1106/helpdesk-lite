import { useEffect, useState } from 'react';
import api, { getErrorInfo } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { NEXT_STATUS, PRIORITIES } from '../constants';

export default function TicketActions({ ticket, onChanged }) {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const nextStatus = NEXT_STATUS[ticket.status];
  const currentAgentId = ticket.assignedTo?._id ?? '';

  const [agents, setAgents] = useState([]);
  const [agentId, setAgentId] = useState(currentAgentId);
  const [priority, setPriority] = useState(ticket.priority);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Only admins assign tickets, so only admins load the agent list.
  useEffect(() => {
    if (!isAdmin) return undefined;
    let ignore = false;

    api
      .get('/users/agents')
      .then((res) => {
        if (!ignore) setAgents(res.data.data.agents);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorInfo(err).message);
      });

    return () => {
      ignore = true;
    };
  }, [isAdmin]);

  // Shared wrapper: one busy flag and one error message for all three actions.
  async function runAction(request) {
    setBusy(true);
    setError('');
    try {
      await request();
      onChanged();
    } catch (err) {
      setError(getErrorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  function handleStatus() {
    runAction(() => api.patch(`/tickets/${ticket._id}/status`, { status: nextStatus }));
  }

  function handlePriority(e) {
    e.preventDefault();
    runAction(() => api.patch(`/tickets/${ticket._id}/priority`, { priority }));
  }

  function handleAssign(e) {
    e.preventDefault();
    runAction(() => api.patch(`/tickets/${ticket._id}/assign`, { agentId }));
  }

  if (ticket.status === 'Closed') {
    return (
      <section>
        <h2>Actions</h2>
        <p className="muted">This ticket is closed. No further changes can be made.</p>
      </section>
    );
  }

  return (
    <section>
      <h2>Actions</h2>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="action-row">
        <span className="action-label">Status</span>
        {ticket.assignedTo ? (
          <button type="button" className="btn" onClick={handleStatus} disabled={busy}>
            Move to {nextStatus}
          </button>
        ) : (
          <span className="muted">Assign an agent before changing the status.</span>
        )}
      </div>

      <form className="action-row" onSubmit={handlePriority}>
        <label htmlFor="priority" className="action-label">
          Priority
        </label>
        <select
          id="priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          disabled={busy}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="btn btn-secondary"
          disabled={busy || priority === ticket.priority}
        >
          Update priority
        </button>
      </form>

      {isAdmin && (
        <form className="action-row" onSubmit={handleAssign}>
          <label htmlFor="agent" className="action-label">
            Assigned agent
          </label>
          <select
            id="agent"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            disabled={busy}
          >
            <option value="">Choose an agent</option>
            {agents.map((a) => (
              <option key={a._id} value={a._id}>
                {a.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="btn btn-secondary"
            disabled={busy || !agentId || agentId === currentAgentId}
          >
            {ticket.assignedTo ? 'Reassign' : 'Assign'}
          </button>
        </form>
      )}
    </section>
  );
}