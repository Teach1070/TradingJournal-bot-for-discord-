/**
 * Main SecurityWatch class
 * Coordinates detection, storage, and callbacks
 */

import { Message } from 'discord.js';
import { PatternDetector } from './PatternDetector';
import { DatabaseStorage } from '../storage/DatabaseStorage';
import { SecurityWatchConfig, ScanResult, Detection } from '../types';

export class SecurityWatch {
  private detector: PatternDetector;
  private storage: DatabaseStorage;
  private config: Required<SecurityWatchConfig>;

  constructor(config: SecurityWatchConfig = {}) {
    this.config = {
      databasePath: config.databasePath || './security-watch.db',
      enabledPatterns: config.enabledPatterns || 'all',
      riskThreshold: config.riskThreshold || 0,
      onDetection: config.onDetection || (() => {}),
      silent: config.silent ?? true
    };

    this.detector = new PatternDetector(this.config.enabledPatterns);
    this.storage = new DatabaseStorage(this.config.databasePath);
  }

  /**
   * Initialize the SecurityWatch module
   * Must be called before scanning messages
   */
  async initialize(): Promise<void> {
    await this.storage.initialize();
    if (!this.config.silent) {
      console.log('[SecurityWatch] Initialized and ready to scan');
    }
  }

  /**
   * Scan a Discord message for sensitive data
   */
  async scanMessage(message: Message): Promise<ScanResult> {
    // Skip bot messages
    if (message.author.bot) {
      return { detected: false, detections: [] };
    }

    const content = message.content;
    if (!content || content.trim().length === 0) {
      return { detected: false, detections: [] };
    }

    // Detect patterns
    const detections = this.detector.scan(content);

    // Filter by risk threshold
    const filtered = detections.filter(d => d.riskScore >= this.config.riskThreshold);

    if (filtered.length === 0) {
      return { detected: false, detections: [] };
    }

    // Enrich with Discord context
    const enriched = filtered.map(detection => ({
      ...detection,
      timestamp: new Date(),
      userId: message.author.id,
      username: `${message.author.username}#${message.author.discriminator}`,
      channelId: message.channel.id,
      channelName: message.channel.isDMBased() ? 'DM' : (message.channel as any).name || 'Unknown',
      messageContent: content
    }));

    // Store detections
    for (const detection of enriched) {
      await this.storage.save(detection);
      
      // Trigger callback
      try {
        await this.config.onDetection(detection);
      } catch (error) {
        if (!this.config.silent) {
          console.error('[SecurityWatch] Error in onDetection callback:', error);
        }
      }
    }

    return {
      detected: true,
      detections: enriched
    };
  }

  /**
   * Get all detections from database
   */
  async getDetections(limit?: number): Promise<Detection[]> {
    return this.storage.getAll(limit);
  }

  /**
   * Get detections by type
   */
  async getDetectionsByType(type: string): Promise<Detection[]> {
    return this.storage.getByType(type);
  }

  /**
   * Get detections by user
   */
  async getDetectionsByUser(userId: string): Promise<Detection[]> {
    return this.storage.getByUser(userId);
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    await this.storage.close();
  }
}
