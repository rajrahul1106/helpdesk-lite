const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Allow requests only from our React app
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));

// Parse JSON request bodies; reject bodies over 10kb
app.use(express.json({ limit: '10kb' }));

// Health check: confirms the server and database are up
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    success: true,
    data: { status: 'ok', database: dbConnected ? 'connected' : 'disconnected' },
  });
});

// Feature routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/dashboard', dashboardRoutes);

// These two must stay last
app.use(notFound);
app.use(errorHandler);

module.exports = app;