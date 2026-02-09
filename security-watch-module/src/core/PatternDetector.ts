/**
 * Pattern detection engine
 * Scans text content against regex patterns
 */

import { patterns } from '../patterns';
import { Detection, DetectionType, Pattern } from '../types';

export class PatternDetector {
  private activePatterns: Pattern[];

  constructor(enabledPatterns: DetectionType[] | 'all' = 'all') {
    if (enabledPatterns === 'all') {
      this.activePatterns = patterns;
    } else {
      this.activePatterns = patterns.filter(p => enabledPatterns.includes(p.type));
    }
  }

  /**
   * Scan text content for sensitive data patterns
   */
  scan(content: string): Omit<Detection, 'timestamp' | 'userId' | 'username' | 'channelId' | 'channelName' | 'messageContent'>[] {
    const detections: Omit<Detection, 'timestamp' | 'userId' | 'username' | 'channelId' | 'channelName' | 'messageContent'>[] = [];

    for (const pattern of this.activePatterns) {
      const matches = content.match(pattern.regex);
      
      if (matches) {
        for (const match of matches) {
          detections.push({
            detectedType: pattern.type,
            matchedPattern: pattern.name,
            matchedValue: match,
            riskScore: pattern.riskScore,
            context: this.extractContext(content, match)
          });
        }
      }
    }

    return detections;
  }

  /**
   * Mask sensitive data for logging (show only first/last chars)
   */
  private maskSensitiveData(value: string): string {
    if (value.length <= 8) {
      return '***';
    }
    return `${value.substring(0, 4)}...${value.substring(value.length - 4)}`;
  }

  /**
   * Extract surrounding context (50 chars before/after)
   */
  private extractContext(content: string, match: string): string {
    const index = content.indexOf(match);
    const start = Math.max(0, index - 50);
    const end = Math.min(content.length, index + match.length + 50);
    return content.substring(start, end);
  }
}
