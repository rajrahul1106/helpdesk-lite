import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorInfo } from '../api/client';
import Badge from '../components/Badge';
import CommentSection from '../components/CommentSection';
import { formatDate, formatDateTime } from '../utils/format';
// 6B: new imports
import { useAuth } from '../context/AuthContext';
import TicketActions from '../components/TicketActions';

export default function TicketDetailPage() {
  const { id } = useParams();
  // 6B: the role decides whether the Actions card shows
  const { user } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    api
      .get(`/tickets/${id}`)
      .then((res) => {
        if (!ignore) setTicket(res.data.data.ticket);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorInfo(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [id, reloadKey]);

  function retry() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  // 6B: reload the ticket after an action, without the full-page loading state
  function refresh() {
    setReloadKey((key) => key + 1);
  }

  if (loading) {
    return (
      <main className="container">
        <p className="empty-state">Loading ticket…</p>
      </main>
    );
  }

  if (error) {
    // 404: the ticket doesn't exist or you aren't allowed to see it.
    // 400: the id in the URL isn't a valid ticket id.
    // Both mean the same thing to the user.
    const notFound = error.status === 404 || error.status === 400;
    return (
      <main className="container">
        <div className="card">
          <div className="alert alert-error">{notFound ? 'Ticket not found.' : error.message}</div>
          {!notFound && (
            <button type="button" className="btn btn-secondary" onClick={retry}>
              Try again
            </button>
          )}
          <p>
            <Link to="/tickets">Back to tickets</Link>
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="container">
      <Link to="/tickets" className="back-link">
        Back to tickets
      </Link>

      <div className="card">
        <div className="page-header">
          <h1>{ticket.title}</h1>
          <div className="ticket-badges">
            <Badge value={ticket.status} />
            <Badge value={ticket.priority} />
          </div>
        </div>

        <p className="ticket-meta">
          {ticket.category} · Raised by {ticket.createdBy?.name ?? 'Unknown user'} ·{' '}
          {ticket.assignedTo ? `Assigned to ${ticket.assignedTo.name}` : 'Unassigned'} · Created{' '}
          {formatDate(ticket.createdAt)}
        </p>

        <p className="ticket-description">{ticket.description}</p>

        {ticket.resolvedAt && (
          <p className="muted">Resolved on {formatDateTime(ticket.resolvedAt)}</p>
        )}
      </div>

      {/* 6B: agents and admins only. key resets the form after each change. */}
      {user.role !== 'customer' && (
        <div className="card">
          <TicketActions key={ticket.updatedAt} ticket={ticket} onChanged={refresh} />
        </div>
      )}

      <div className="card">
        <CommentSection ticketId={ticket._id} isClosed={ticket.status === 'Closed'} />
      </div>
    </main>
  );
}