/**
 * Database storage layer using SQLite
 * Manages detection persistence
 */

import sqlite3 from 'sqlite3';
import { Detection } from '../types';

export class DatabaseStorage {
  private db: sqlite3.Database | null = null;
  private dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  /**
   * Initialize database and create tables
   */
  async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          reject(err);
          return;
        }

        this.createTables()
          .then(() => resolve())
          .catch(reject);
      });
    });
  }

  /**
   * Create database schema
   */
  private async createTables(): Promise<void> {
    const schema = `
      CREATE TABLE IF NOT EXISTS detections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        channel_name TEXT,
        detected_type TEXT NOT NULL,
        matched_pattern TEXT NOT NULL,
        matched_value TEXT NOT NULL,
        risk_score INTEGER NOT NULL,
        context TEXT,
        message_content TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_user_id ON detections(user_id);
      CREATE INDEX IF NOT EXISTS idx_detected_type ON detections(detected_type);
      CREATE INDEX IF NOT EXISTS idx_timestamp ON detections(timestamp);
    `;

    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      this.db.exec(schema, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  /**
   * Save a detection to database
   */
  async save(detection: Detection): Promise<number> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      const sql = `
        INSERT INTO detections (
          timestamp, user_id, username, channel_id, channel_name,
          detected_type, matched_pattern, matched_value, risk_score, context, message_content
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      this.db.run(
        sql,
        [
          detection.timestamp.toISOString(),
          detection.userId,
          detection.username,
          detection.channelId,
          detection.channelName || null,
          detection.detectedType,
          detection.matchedPattern,
          detection.matchedValue,
          detection.riskScore,
          detection.context || null,
          detection.messageContent
        ],
        function (err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });
  }

  /**
   * Get all detections (with optional limit)
   */
  async getAll(limit?: number): Promise<Detection[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      const sql = `
        SELECT * FROM detections 
        ORDER BY timestamp DESC
        ${limit ? `LIMIT ${limit}` : ''}
      `;

      this.db.all(sql, [], (err, rows: any[]) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(this.mapRowToDetection));
        }
      });
    });
  }

  /**
   * Get detections by type
   */
  async getByType(type: string): Promise<Detection[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      const sql = 'SELECT * FROM detections WHERE detected_type = ? ORDER BY timestamp DESC';

      this.db.all(sql, [type], (err, rows: any[]) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(this.mapRowToDetection));
        }
      });
    });
  }

  /**
   * Get detections by user
   */
  async getByUser(userId: string): Promise<Detection[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      const sql = 'SELECT * FROM detections WHERE user_id = ? ORDER BY timestamp DESC';

      this.db.all(sql, [userId], (err, rows: any[]) => {
        if (err) {
          reject(err);
        } else {
          resolve(rows.map(this.mapRowToDetection));
        }
      });
    });
  }

  /**
   * Get detection statistics
   */
  async getStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    byUser: Record<string, number>;
  }> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      const queries = [
        'SELECT COUNT(*) as total FROM detections',
        'SELECT detected_type, COUNT(*) as count FROM detections GROUP BY detected_type',
        'SELECT username, COUNT(*) as count FROM detections GROUP BY username'
      ];

      Promise.all([
        this.runQuery(queries[0]),
        this.runQuery(queries[1]),
        this.runQuery(queries[2])
      ])
        .then(([totalResult, typeResult, userResult]: any[]) => {
          const byType: Record<string, number> = {};
          typeResult.forEach((row: any) => {
            byType[row.detected_type] = row.count;
          });

          const byUser: Record<string, number> = {};
          userResult.forEach((row: any) => {
            byUser[row.username] = row.count;
          });

          resolve({
            total: totalResult[0].total,
            byType,
            byUser
          });
        })
        .catch(reject);
    });
  }

  /**
   * Helper to run a query
   */
  private runQuery(sql: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        reject(new Error('Database not initialized'));
        return;
      }

      this.db.all(sql, [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  }

  /**
   * Map database row to Detection object
   */
  private mapRowToDetection(row: any): Detection {
    return {
      timestamp: new Date(row.timestamp),
      userId: row.user_id,
      username: row.username,
      channelId: row.channel_id,
      channelName: row.channel_name,
      detectedType: row.detected_type,
      matchedPattern: row.matched_pattern,
      matchedValue: row.matched_value,
      riskScore: row.risk_score,
      context: row.context,
      messageContent: row.message_content
    };
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.db) {
        resolve();
        return;
      }

      this.db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}
