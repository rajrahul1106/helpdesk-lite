const mongoose = require('mongoose');

// Connects to MongoDB. The URI is passed in (not read from .env here)
// so tests can pass an in-memory database URI instead.
async function connectDB(uri) {
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;