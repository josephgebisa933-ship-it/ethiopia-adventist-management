/**
 * server.js — HTTP server entry point.
 */
const app    = require('./app');
const env    = require('./config/env');
const logger = require('./utils/logger');

// Kick off DB connection (imported for side-effect)
require('./config/db');

const server = app.listen(env.port, () => {
  logger.info(`[server] AMMS API running on http://localhost:${env.port}`);
  logger.info(`[server] Environment: ${env.nodeEnv}`);
});

// Graceful shutdown
const shutdown = (signal) => {
  logger.info(`[server] ${signal} received — shutting down gracefully.`);
  server.close(() => {
    logger.info('[server] HTTP server closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('[server] Unhandled promise rejection:', reason);
});
