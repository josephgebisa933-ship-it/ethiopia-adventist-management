/**
 * db.js — MySQL connection pool.
 * Use pool.promise() for all async queries.
 */
const mysql = require('mysql2');
const env   = require('./env');
const logger = require('../utils/logger');

const pool = mysql.createPool({
  host:               env.db.host,
  port:               env.db.port,
  user:               env.db.user,
  password:           env.db.password,
  database:           env.db.database,
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone:           '+00:00',       // store all datetimes in UTC
  decimalNumbers:     true,
});

// Test connection on startup
pool.getConnection((err, connection) => {
  if (err) {
    logger.error(`[db] Failed to connect to MySQL: ${err.message}`);
    process.exit(1);
  }
  logger.info(`[db] Connected to MySQL database: ${env.db.database}`);
  connection.release();
});

module.exports = pool.promise();
