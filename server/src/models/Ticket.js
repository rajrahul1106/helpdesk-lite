const mongoose = require('mongoose');

// Allowed values, exported so validation rules and controllers reuse the same lists
const CATEGORIES = ['Bug', 'Billing', 'Account', 'Other'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed'];

// Status can only move one step forward. Closed is final.
const NEXT_STATUS = {
  Open: 'In Progress',
  'In Progress': 'Resolved',
  Resolved: 'Closed',
  Closed: null,
};

const ticketSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: { values: CATEGORIES, message: '{VALUE} is not a valid category' },
    },
    priority: {
      type: String,
      enum: { values: PRIORITIES, message: '{VALUE} is not a valid priority' },
      default: 'Medium',
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: '{VALUE} is not a valid status' },
      default: 'Open',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Ticket must have a creator'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Speeds up the two most common queries: "my tickets" and "tickets assigned to me",
// both sorted newest first
ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, createdAt: -1 });

// Record when a ticket was resolved (used for the dashboard's resolution time)
ticketSchema.pre('save', function () {
  if (this.isModified('status') && this.status === 'Resolved') {
    this.resolvedAt = new Date();
  }
});

ticketSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Ticket = mongoose.model('Ticket', ticketSchema);

module.exports = { Ticket, CATEGORIES, PRIORITIES, STATUSES, NEXT_STATUS };