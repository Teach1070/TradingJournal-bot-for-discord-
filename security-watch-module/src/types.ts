/**
 * Type definitions for SecurityWatch module
 */

export interface Detection {
  timestamp: Date;
  userId: string;
  username: string;
  channelId: string;
  channelName?: string;
  messageContent: string;
  detectedType: DetectionType;
  matchedPattern: string;
  matchedValue: string;
  riskScore: number;
  context?: string;
}

export enum DetectionType {
  // Financial
  CREDIT_CARD = 'credit-card',
  CVV = 'cvv',
  IBAN = 'iban',
  CRYPTO_WALLET = 'crypto-wallet',
  STRIPE_KEY = 'stripe-key',
  PAYPAL_TOKEN = 'paypal-token',

  // Authentication & Tokens
  API_KEY = 'api-key',
  JWT_TOKEN = 'jwt-token',
  OAUTH_TOKEN = 'oauth-token',
  SESSION_COOKIE = 'session-cookie',
  PASSWORD = 'password',

  // Database & Config
  DATABASE_URI = 'database-uri',
  SQL_DUMP = 'sql-dump',
  ENV_FILE = 'env-file',

  // SSH & Certificates
  SSH_KEY = 'ssh-key',
  SSL_CERT = 'ssl-cert',
  PGP_KEY = 'pgp-key',

  // Personal Identity
  SSN = 'ssn',
  PASSPORT = 'passport',
  PHONE = 'phone',
  EMAIL = 'email',
  ADDRESS = 'address',

  // Enterprise & Cloud
  SLACK_TOKEN = 'slack-token',
  GITHUB_TOKEN = 'github-token',
  AZURE_KEY = 'azure-key',
  GCP_KEY = 'gcp-key',
  AWS_CREDENTIALS = 'aws-credentials',
  DOCKER_AUTH = 'docker-auth',
  NPM_TOKEN = 'npm-token',
  PYPI_TOKEN = 'pypi-token',
  HEROKU_KEY = 'heroku-key',

  // Network & Security
  IP_ADDRESS = 'ip-address',
  MAC_ADDRESS = 'mac-address',
  VPN_CONFIG = 'vpn-config',

  // Discord Specific
  DISCORD_TOKEN = 'discord-token',
  DISCORD_WEBHOOK = 'discord-webhook',

  // Communication
  TWILIO_KEY = 'twilio-key',
  SENDGRID_KEY = 'sendgrid-key',
  TWITTER_TOKEN = 'twitter-token',
  FACEBOOK_TOKEN = 'facebook-token',

  // Generic
  GENERIC_SECRET = 'generic-secret',
  ENCRYPTION_KEY = 'encryption-key',
  INTERNAL_URL = 'internal-url',
  FILE_PATH = 'file-path'
}

export interface Pattern {
  name: string;
  type: DetectionType;
  regex: RegExp;
  riskScore: number;
}

export interface SecurityWatchConfig {
  databasePath?: string;
  enabledPatterns?: DetectionType[] | 'all';
  riskThreshold?: number;
  onDetection?: (detection: Detection) => void | Promise<void>;
  silent?: boolean;
}

export interface ScanResult {
  detected: boolean;
  detections: Detection[];
  silent?: boolean;
}

export interface ScanResult {
  detected: boolean;
  detections: Detection[];
}
