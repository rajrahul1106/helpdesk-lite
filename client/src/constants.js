// Copies of the allowed values in server/src/models/Ticket.js.
// The server still validates everything; these only fill the dropdowns.
export const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
export const CATEGORIES = ['Bug', 'Billing', 'Account', 'Other'];

// Mirrors NEXT_STATUS in server/src/models/Ticket.js: the only allowed next step.
export const NEXT_STATUS = {
  Open: 'In Progress',
  'In Progress': 'Resolved',
  Resolved: 'Closed',
  Closed: null,
};