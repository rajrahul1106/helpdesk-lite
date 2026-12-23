import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <nav className="navbar-inner">
        <Link to="/tickets" className="navbar-brand">HelpDesk Lite</Link>
        <NavLink to="/tickets" end>Tickets</NavLink>
        {user.role === 'customer' && <NavLink to="/tickets/new">New ticket</NavLink>}
        {user.role === 'admin' && <NavLink to="/dashboard">Dashboard</NavLink>}
        {user.role === 'admin' && <NavLink to="/agents">Agents</NavLink>}
        <span className="navbar-user">
          {user.name} ({user.role})
        </span>
        <button type="button" className="btn btn-secondary" onClick={handleLogout}>
          Log out
        </button>
      </nav>
    </header>
  );
}