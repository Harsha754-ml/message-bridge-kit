import { config } from '../config';
import { createDatabase } from './db';

const db = createDatabase(config.sqliteDbPath);
console.log(`MessageBridge Kit SQLite database initialized at ${config.sqliteDbPath}`);
db.close();
