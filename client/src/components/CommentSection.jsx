import { useEffect, useState } from 'react';
import api, { getErrorInfo } from '../api/client';
import { FormError, FieldError } from './FormError';
import { formatDateTime } from '../utils/format';

export default function CommentSection({ ticketId, isClosed }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [text, setText] = useState('');
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    api
      .get(`/tickets/${ticketId}/comments`)
      .then((res) => {
        if (!ignore) {
          setComments(res.data.data.comments);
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
  }, [ticketId, reloadKey]);

  function retry() {
    setLoading(true);
    setLoadError('');
    setReloadKey((key) => key + 1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    try {
      await api.post(`/tickets/${ticketId}/comments`, { text });
      setText('');
      // Reload the list so it matches the server exactly, author name included.
      setReloadKey((key) => key + 1);
    } catch (err) {
      setSubmitError(getErrorInfo(err));
    } finally {
      setSubmitting(false);
    }
  }

  const fieldErrors = submitError?.fieldErrors || {};

  let list;
  if (loading) {
    list = <p className="muted">Loading comments…</p>;
  } else if (loadError) {
    list = (
      <div className="alert alert-error">
        <p>{loadError}</p>
        <button type="button" className="btn btn-secondary" onClick={retry}>
          Try again
        </button>
      </div>
    );
  } else if (comments.length === 0) {
    list = <p className="muted">No comments yet.</p>;
  } else {
    list = (
      <ul className="comment-list">
        {comments.map((c) => (
          <li key={c._id} className="comment">
            <p className="comment-meta muted">
              {c.author ? `${c.author.name} (${c.author.role})` : 'Unknown user'} ·{' '}
              {formatDateTime(c.createdAt)}
            </p>
            <p className="comment-text">{c.text}</p>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <section>
      <h2>Comments{!loading && !loadError ? ` (${comments.length})` : ''}</h2>
      {list}

      {isClosed ? (
        <p className="muted">This ticket is closed, so no new comments can be added.</p>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <FormError error={submitError} />
          <div className="form-group">
            <label htmlFor="comment">Add a comment</label>
            <textarea
              id="comment"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={fieldErrors.text ? 'input-error' : ''}
            />
            <FieldError message={fieldErrors.text} />
          </div>
          <button type="submit" className="btn" disabled={submitting}>
            {submitting ? 'Posting…' : 'Post comment'}
          </button>
        </form>
      )}
    </section>
  );
}