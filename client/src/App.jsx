import { useEffect, useState } from 'react';
import api, { getErrorInfo } from './api/client';

export default function App() {
  const [state, setState] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    let ignore = false; // avoids updating state after the component is gone

    api
      .get('/health')
      .then((res) => {
        if (!ignore) setState({ loading: false, data: res.data.data, error: null });
      })
      .catch((err) => {
        if (!ignore) setState({ loading: false, data: null, error: getErrorInfo(err).message });
      });

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <main className="container">
      <div className="card">
        <h1>HelpDesk Lite</h1>
        {state.loading && <p className="muted">Checking API…</p>}
        {state.error && <div className="alert alert-error">{state.error}</div>}
        {state.data && (
          <div className="alert alert-success">
            API: {state.data.status} · Database: {state.data.database}
          </div>
        )}
      </div>
    </main>
  );
}