import { useEffect, useState } from 'react';
import api, { getErrorInfo } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/Badge';
import { STATUSES, PRIORITIES } from '../constants';

const HEADINGS = {
  customer: 'My tickets',
  agent: 'Tickets assigned to me',
  admin: 'All tickets',
};

const EMPTY_MESSAGES = {
  customer: "You haven't raised any tickets yet.",
  agent: 'No tickets are assigned to you yet.',
  admin: 'No tickets have been raised yet.',
};

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function TicketItem({ ticket }) {
  return (
    <li className="ticket-item">
      <div>
        <p className="ticket-title">{ticket.title}</p>
        <p className="ticket-meta">
          {ticket.category} · Raised by {ticket.createdBy?.name ?? 'Unknown user'} ·{' '}
          {ticket.assignedTo ? `Assigned to ${ticket.assignedTo.name}` : 'Unassigned'} ·{' '}
          {formatDate(ticket.createdAt)}
        </p>
      </div>
      <div className="ticket-badges">
        <Badge value={ticket.status} />
        <Badge value={ticket.priority} />
      </div>
    </li>
  );
}

export default function TicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    // Only send filters that are set: an empty "status=" fails server validation.
    const params = {};
    if (status) params.status = status;
    if (priority) params.priority = priority;

    api
      .get('/tickets', { params })
      .then((res) => {
        if (!ignore) setTickets(res.data.data.tickets);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorInfo(err).message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    // If the filters change before this request finishes, ignore its result
    // so an older, slower response can't overwrite a newer one.
    return () => {
      ignore = true;
    };
  }, [status, priority, reloadKey]);

  // Loading starts in the event handlers, not inside the effect.
  function startLoading() {
    setLoading(true);
    setError('');
  }

  function handleStatusChange(event) {
    startLoading();
    setStatus(event.target.value);
  }

  function handlePriorityChange(event) {
    startLoading();
    setPriority(event.target.value);
  }

  function clearFilters() {
    startLoading();
    setStatus('');
    setPriority('');
  }

  function retry() {
    startLoading();
    setReloadKey((key) => key + 1);
  }

  const filtersActive = status !== '' || priority !== '';

  let content;
  if (loading) {
    content = <p className="empty-state">Loading tickets…</p>;
  } else if (error) {
    content = (
      <div className="alert alert-error">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else if (tickets.length === 0) {
    content = (
      <p className="empty-state">
        {filtersActive ? 'No tickets match these filters.' : EMPTY_MESSAGES[user.role]}
      </p>
    );
  } else {
    content = (
      <ul className="ticket-list">
        {tickets.map((ticket) => (
          <TicketItem key={ticket._id} ticket={ticket} />
        ))}
      </ul>
    );
  }

  return (
    <main className="container">
      <div className="card">
        <div className="page-header">
          <h1>{HEADINGS[user.role]}</h1>
          {!loading && !error && (
            <p className="muted">
              {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'}
            </p>
          )}
        </div>

        <div className="toolbar">
          <label>
            Status{' '}
            <select value={status} onChange={handleStatusChange}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority{' '}
            <select value={priority} onChange={handlePriorityChange}>
              <option value="">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          {filtersActive && (
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {content}
      </div>
    </main>
  );
}