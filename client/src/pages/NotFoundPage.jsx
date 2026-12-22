import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="container">
      <div className="card card-narrow">
        <h1>Page not found</h1>
        <p className="muted">The page you are looking for does not exist.</p>
        <Link to="/tickets" className="btn">Go to tickets</Link>
      </div>
    </main>
  );
}