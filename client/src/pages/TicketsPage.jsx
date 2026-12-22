import { useAuth } from '../context/AuthContext';

export default function TicketsPage() {
  const { user } = useAuth();

  return (
    <main className="container">
      <div className="card">
        <h1>Tickets</h1>
        <p className="muted">
          Logged in as {user.name} ({user.role}). The ticket list arrives in Step 5C.
        </p>
      </div>
    </main>
  );
}