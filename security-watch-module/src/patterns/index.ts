/**
 * Pattern library with 60+ regex patterns
 * Organized by category with risk scores
 */

import { Pattern, DetectionType } from '../types';

export const patterns: Pattern[] = [
  // ========== FINANCIAL PATTERNS (Risk: 90-95) ==========
  {
    type: DetectionType.CREDIT_CARD,
    name: 'Credit Card (Visa)',
    regex: /\b4[0-9]{3}[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.CREDIT_CARD,
    name: 'Credit Card (Mastercard)',
    regex: /\b5[1-5][0-9]{2}[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{4}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.CREDIT_CARD,
    name: 'Credit Card (Amex)',
    regex: /\b3[47][0-9]{2}[-\s]?[0-9]{6}[-\s]?[0-9]{5}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.CVV,
    name: 'CVV/CVC Code',
    regex: /\b(cvv|cvc|code|securite|security code|cvv2|cvc2)[\s:=-]*[0-9]{3,4}\b/gi,
    riskScore: 95
  },
  {
    type: DetectionType.CVV,
    name: 'CVV Standalone',
    regex: /\b[0-9]{16}[-\s]?[0-9]{3,4}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.IBAN,
    name: 'IBAN',
    regex: /\b[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}\b/g,
    riskScore: 90
  },
  {
    type: DetectionType.CRYPTO_WALLET,
    name: 'Bitcoin Address',
    regex: /\b[13][a-km-zA-HJ-NP-Z1-9]{25,34}\b/g,
    riskScore: 85
  },
  {
    type: DetectionType.CRYPTO_WALLET,
    name: 'Ethereum Address',
    regex: /\b0x[a-fA-F0-9]{40}\b/g,
    riskScore: 85
  },

  // ========== AUTHENTICATION PATTERNS (Risk: 95-100) ==========
  {
    type: DetectionType.API_KEY,
    name: 'AWS Access Key',
    regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
    riskScore: 100
  },
  {
    type: DetectionType.API_KEY,
    name: 'Google API Key',
    regex: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.API_KEY,
    name: 'Generic API Key',
    regex: /\b(api[_-]?key|apikey)["\s:=]+[a-zA-Z0-9_-]{20,}\b/gi,
    riskScore: 90
  },
  {
    type: DetectionType.JWT_TOKEN,
    name: 'JWT Token',
    regex: /\beyJ[a-zA-Z0-9_-]{20,}\.eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.OAUTH_TOKEN,
    name: 'OAuth Token',
    regex: /\b(access[_-]?token|oauth[_-]?token)["\s:=]+[a-zA-Z0-9_-]{20,}\b/gi,
    riskScore: 95
  },
  {
    type: DetectionType.SESSION_COOKIE,
    name: 'Session Cookie',
    regex: /\b(session|PHPSESSID|JSESSIONID)[=:][a-zA-Z0-9_-]{20,}\b/gi,
    riskScore: 85
  },
  {
    type: DetectionType.PASSWORD,
    name: 'Password Field',
    regex: /\b(password|passwd|pwd)["\s:=]+[^\s]{6,}\b/gi,
    riskScore: 100
  },

  // ========== DATABASE & CONFIG (Risk: 90-95) ==========
  {
    type: DetectionType.DATABASE_URI,
    name: 'MongoDB URI',
    regex: /mongodb(\+srv)?:\/\/[a-zA-Z0-9_-]+:[^@\s]+@[^\s]+/g,
    riskScore: 95
  },
  {
    type: DetectionType.DATABASE_URI,
    name: 'PostgreSQL URI',
    regex: /postgres(ql)?:\/\/[a-zA-Z0-9_-]+:[^@\s]+@[^\s]+/g,
    riskScore: 95
  },
  {
    type: DetectionType.DATABASE_URI,
    name: 'MySQL URI',
    regex: /mysql:\/\/[a-zA-Z0-9_-]+:[^@\s]+@[^\s]+/g,
    riskScore: 95
  },
  {
    type: DetectionType.SQL_DUMP,
    name: 'SQL Dump Content',
    regex: /(CREATE TABLE|INSERT INTO|DROP TABLE|ALTER TABLE)[^;]+;/gi,
    riskScore: 80
  },
  {
    type: DetectionType.ENV_FILE,
    name: 'Environment Variable',
    regex: /\b[A-Z_]{3,}=[^\s]+/g,
    riskScore: 70
  },

  // ========== SSH & CERTIFICATES (Risk: 100) ==========
  {
    type: DetectionType.SSH_KEY,
    name: 'SSH Private Key',
    regex: /-----BEGIN (RSA|DSA|EC|OPENSSH) PRIVATE KEY-----/g,
    riskScore: 100
  },
  {
    type: DetectionType.SSH_KEY,
    name: 'PuTTY Private Key',
    regex: /-----BEGIN SSH2 ENCRYPTED PRIVATE KEY-----/g,
    riskScore: 100
  },
  {
    type: DetectionType.SSL_CERT,
    name: 'SSL Private Key',
    regex: /-----BEGIN PRIVATE KEY-----/g,
    riskScore: 100
  },
  {
    type: DetectionType.PGP_KEY,
    name: 'PGP Private Key',
    regex: /-----BEGIN PGP PRIVATE KEY BLOCK-----/g,
    riskScore: 100
  },

  // ========== PERSONAL IDENTITY (Risk: 85-95) ==========
  {
    type: DetectionType.SSN,
    name: 'US Social Security Number',
    regex: /\b[0-9]{3}-[0-9]{2}-[0-9]{4}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.PASSPORT,
    name: 'Passport Number',
    regex: /\b[A-Z]{1,2}[0-9]{6,9}\b/g,
    riskScore: 90
  },
  {
    type: DetectionType.PHONE,
    name: 'Phone Number',
    regex: /\b(\+?[1-9]\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g,
    riskScore: 60
  },
  {
    type: DetectionType.EMAIL,
    name: 'Email Address',
    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    riskScore: 50
  },
  {
    type: DetectionType.ADDRESS,
    name: 'Physical Address',
    regex: /\b\d{1,5}\s+[A-Za-z\s]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr)\b/gi,
    riskScore: 55
  },

  // ========== ENTERPRISE & CLOUD (Risk: 90-95) ==========
  {
    type: DetectionType.SLACK_TOKEN,
    name: 'Slack Token',
    regex: /xox[baprs]-[0-9]{10,13}-[0-9]{10,13}-[a-zA-Z0-9]{24,}/g,
    riskScore: 95
  },
  {
    type: DetectionType.GITHUB_TOKEN,
    name: 'GitHub Token',
    regex: /\bgh[pousr]_[a-zA-Z0-9]{36,}\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.AZURE_KEY,
    name: 'Azure Storage Key',
    regex: /\bDefaultEndpointsProtocol=https;AccountName=[^;]+;AccountKey=[^;]+\b/g,
    riskScore: 95
  },
  {
    type: DetectionType.GCP_KEY,
    name: 'GCP Service Account',
    regex: /"type":\s*"service_account"/g,
    riskScore: 95
  },
  {
    type: DetectionType.DOCKER_AUTH,
    name: 'Docker Auth Config',
    regex: /"auths":\s*\{[^}]+\}/g,
    riskScore: 85
  },

  // ========== NETWORK & SECURITY (Risk: 75-90) ==========
  {
    type: DetectionType.IP_ADDRESS,
    name: 'IPv4 Address',
    regex: /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
    riskScore: 40
  },
  {
    type: DetectionType.MAC_ADDRESS,
    name: 'MAC Address',
    regex: /\b([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})\b/g,
    riskScore: 50
  },
  {
    type: DetectionType.VPN_CONFIG,
    name: 'VPN Configuration',
    regex: /\b(openvpn|wireguard|ipsec)[^\n]{10,}/gi,
    riskScore: 80
  },

  // ========== DISCORD SPECIFIC (Risk: 95-100) ==========
  {
    type: DetectionType.DISCORD_TOKEN,
    name: 'Discord Bot Token',
    regex: /[MN][A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}/g,
    riskScore: 100
  },
  {
    type: DetectionType.DISCORD_WEBHOOK,
    name: 'Discord Webhook URL',
    regex: /https:\/\/discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/g,
    riskScore: 90
  },

  // ========== FILE CONTENT (Risk: 70-85) ==========
  {
    type: DetectionType.AWS_CREDENTIALS,
    name: 'AWS Credentials File',
    regex: /\[default\]\s*aws_access_key_id\s*=\s*[A-Z0-9]+/gi,
    riskScore: 95
  },
  {
    type: DetectionType.NPM_TOKEN,
    name: 'NPM Auth Token',
    regex: /\/\/registry\.npmjs\.org\/:_authToken=[a-zA-Z0-9_-]+/g,
    riskScore: 90
  },
  {
    type: DetectionType.PYPI_TOKEN,
    name: 'PyPI Token',
    regex: /pypi-[a-zA-Z0-9_-]{100,}/g,
    riskScore: 90
  },

  // ========== PAYMENT & FINANCIAL SERVICES (Risk: 90-95) ==========
  {
    type: DetectionType.STRIPE_KEY,
    name: 'Stripe Secret Key',
    regex: /\bsk_live_[0-9a-zA-Z]{24,}\b/g,
    riskScore: 100
  },
  {
    type: DetectionType.PAYPAL_TOKEN,
    name: 'PayPal OAuth Token',
    regex: /\baccess_token\$production\$[a-z0-9]{16}\$[a-z0-9]{32}\b/gi,
    riskScore: 95
  },

  // ========== TWILIO & COMMUNICATION (Risk: 90) ==========
  {
    type: DetectionType.TWILIO_KEY,
    name: 'Twilio API Key',
    regex: /SK[a-z0-9]{32}/g,
    riskScore: 90
  },
  {
    type: DetectionType.SENDGRID_KEY,
    name: 'SendGrid API Key',
    regex: /SG\.[a-zA-Z0-9_-]{22}\.[a-zA-Z0-9_-]{43}/g,
    riskScore: 85
  },

  // ========== HEROKU & PLATFORM (Risk: 85-90) ==========
  {
    type: DetectionType.HEROKU_KEY,
    name: 'Heroku API Key',
    regex: /[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g,
    riskScore: 85
  },

  // ========== SOCIAL MEDIA (Risk: 75-85) ==========
  {
    type: DetectionType.TWITTER_TOKEN,
    name: 'Twitter Access Token',
    regex: /\b[0-9]{15,}-[a-zA-Z0-9]{20,}\b/g,
    riskScore: 80
  },
  {
    type: DetectionType.FACEBOOK_TOKEN,
    name: 'Facebook Access Token',
    regex: /EAACEdEose0cBA[0-9A-Za-z]+/g,
    riskScore: 80
  },

  // ========== GENERIC SECRETS (Risk: 70-85) ==========
  {
    type: DetectionType.GENERIC_SECRET,
    name: 'Generic Secret',
    regex: /\b(secret[_-]?key|private[_-]?key)["\s:=]+[a-zA-Z0-9_-]{16,}\b/gi,
    riskScore: 85
  },
  {
    type: DetectionType.ENCRYPTION_KEY,
    name: 'Encryption Key',
    regex: /\b(encryption[_-]?key|master[_-]?key)["\s:=]+[a-zA-Z0-9_-]{16,}\b/gi,
    riskScore: 90
  },

  // ========== INTERNAL URLS (Risk: 60-70) ==========
  {
    type: DetectionType.INTERNAL_URL,
    name: 'Internal/Admin URL',
    regex: /https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)[^\s]+/g,
    riskScore: 65
  },

  // ========== FILE PATHS (Risk: 50-60) ==========
  {
    type: DetectionType.FILE_PATH,
    name: 'File System Path',
    regex: /\b[A-Za-z]:\\[^<>:"|?*\n]+|\/(?:home|root|etc|var|usr)\/[^\s]+/g,
    riskScore: 55
  }
];
