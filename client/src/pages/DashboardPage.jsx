import { useEffect, useState } from 'react';
import api, { getErrorInfo } from '../api/client';
import { STATUSES, PRIORITIES } from '../constants';

function StatTile({ label, value }) {
  return (
    <div className="stat-tile">
      <p className="stat-value">{value}</p>
      <p className="stat-label muted">{label}</p>
    </div>
  );
}

// One row per value, in a fixed order, with a CSS bar sized as a share of all tickets.
function BreakdownBars({ title, counts, order, total }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      <ul className="bar-list">
        {order.map((key) => {
          const count = counts[key] ?? 0;
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <li key={key} className="bar-row">
              <span>{key}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${percent}%` }} />
              </div>
              <span className="bar-count">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    api
      .get('/dashboard/stats')
      .then((res) => {
        if (!ignore) setStats(res.data.data);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorInfo(err).message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  function refresh() {
    setLoading(true);
    setError('');
    setReloadKey((key) => key + 1);
  }

  let content;
  if (loading) {
    content = <p className="empty-state">Loading dashboard…</p>;
  } else if (error) {
    content = (
      <div className="alert alert-error">
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={refresh}>
          Try again
        </button>
      </div>
    );
  } else {
    // The server returns null when no ticket has been resolved yet.
    const noResolved = stats.avgResolutionHours === null;

    content = (
      <>
        <div className="stat-grid">
          <StatTile label="Total tickets" value={stats.totalTickets} />
          <StatTile label="Unassigned (not closed)" value={stats.unassigned} />
          <StatTile label="Open urgent" value={stats.openUrgent} />
          <StatTile
            label={noResolved ? 'Avg. resolution time (none resolved yet)' : 'Avg. resolution time'}
            value={noResolved ? 'N/A' : `${stats.avgResolutionHours} h`}
          />
        </div>

        <div className="dashboard-grid">
          <BreakdownBars
            title="By status"
            counts={stats.byStatus}
            order={STATUSES}
            total={stats.totalTickets}
          />
          <BreakdownBars
            title="By priority"
            counts={stats.byPriority}
            order={PRIORITIES}
            total={stats.totalTickets}
          />
        </div>

        <div className="card">
          <h2>Resolved per agent</h2>
          {stats.resolvedPerAgent.length === 0 ? (
            <p className="muted">No tickets resolved yet.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>Resolved</th>
                </tr>
              </thead>
              <tbody>
                {stats.resolvedPerAgent.map((a) => (
                  <tr key={a.agentId}>
                    <td>{a.name}</td>
                    <td>{a.resolved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </>
    );
  }

  return (
    <main className="container">
      <div className="page-header">
        <h1>Dashboard</h1>
        {!loading && !error && (
          <button type="button" className="btn btn-secondary" onClick={refresh}>
            Refresh
          </button>
        )}
      </div>
      {content}
    </main>
  );
}