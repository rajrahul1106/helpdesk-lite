// Shared test helpers: an in-memory MongoDB and test-only settings.
// Tests never read .env, so they never touch the real Atlas database.
const os = require('os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test-secret-for-jest-only';
process.env.JWT_EXPIRES_IN = '1h';

let mongo;

// Start a fresh in-memory MongoDB and connect Mongoose to it
async function connect() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), {
    // Jest blocks the driver's dynamic import('os'), so the driver would send an
    // empty handshake that MongoDB 8 rejects. Passing os directly avoids that.
    runtimeAdapters: { os },
    // Fail in 5s instead of the default 30s if the test DB is unreachable
    serverSelectionTimeoutMS: 5000,
  });
}

// Delete all documents but keep collections and indexes
async function clear() {
  const collections = mongoose.connection.collections;
  for (const name in collections) {
    await collections[name].deleteMany({});
  }
}

// Disconnect and shut down the in-memory server
async function close() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

module.exports = { connect, clear, close };