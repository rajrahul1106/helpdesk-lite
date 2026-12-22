// Page-level error at the top of a form.
// If the server returned field errors, those show under each input instead.
export function FormError({ error }) {
    if (!error) return null;
  
    const hasFieldErrors = Object.keys(error.fieldErrors || {}).length > 0;
    const message = hasFieldErrors ? 'Please fix the highlighted fields.' : error.message;
  
    return <div className="alert alert-error">{message}</div>;
  }
  
  // Small error under one input
  export function FieldError({ message }) {
    if (!message) return null;
    return <p className="field-error">{message}</p>;
  }