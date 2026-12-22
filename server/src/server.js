// Load .env before anything else reads process.env
require('dotenv').config({ quiet: true });

const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 8000;

async function start() {
  try {
    // Fail fast if required settings are missing
    const required = ['MONGO_URI', 'JWT_SECRET'];
    for (const key of required) {
      if (!process.env[key]) {
        throw new Error(`${key} is missing in .env`);
      }
    }

    // Connect to the database first; only then accept requests
    await connectDB(process.env.MONGO_URI);

    app.listen(PORT, (err) => {
      // Express 5 passes listen errors (e.g. port already in use) here,
      // not to the surrounding try/catch
      if (err) {
        console.error('Failed to start server:', err.message);
        process.exit(1);
      }
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();