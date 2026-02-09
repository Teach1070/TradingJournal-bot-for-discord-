/**
 * SecurityWatch Discord Module
 * 
 * A modular package for detecting sensitive data exposure in Discord messages.
 * Part of a Red Hat cybersecurity research project.
 * 
 * @author Meda2013
 * @license MIT
 */

export { SecurityWatch } from './core/SecurityWatch';
export { PatternDetector } from './core/PatternDetector';
export { DatabaseStorage } from './storage/DatabaseStorage';
export { patterns } from './patterns';
export * from './types';
