import { randomUUID } from "crypto";
import { PlayerSession } from "@shared/schema";
import { storage } from "./storage";

/**
 * Generate a cryptographically secure session ID
 */
export function generateSessionId(): string {
  return randomUUID();
}

/**
 * Calculate session expiration timestamp (30 days from now)
 */
export function calculateSessionExpiration(): number {
  return Date.now() + (30 * 24 * 60 * 60 * 1000); // 30 days
}

/**
 * Create a new session for a player
 */
export async function createPlayerSession(
  walletAddress: string,
  signature: string
): Promise<PlayerSession> {
  const sessionData = {
    sessionId: generateSessionId(),
    walletAddress,
    signature,
    expiresAt: calculateSessionExpiration(),
  };

  return await storage.createSession(sessionData);
}

/**
 * Validate and refresh a session
 */
export async function validateAndRefreshSession(sessionId: string): Promise<PlayerSession | null> {
  const session = await storage.getSession(sessionId);
  
  if (!session) {
    return null;
  }

  // Update session activity
  await storage.updateSessionActivity(sessionId);
  
  return session;
}

/**
 * Clean up expired sessions (call periodically)
 */
export async function cleanupExpiredSessions(): Promise<void> {
  try {
    const deletedCount = await storage.cleanupExpiredSessions();
    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} expired sessions`);
    }
  } catch (error) {
    console.error('Error cleaning up expired sessions:', error);
  }
}

/**
 * Start periodic session cleanup (every hour)
 */
export function startSessionCleanup(): NodeJS.Timeout {
  const cleanupInterval = setInterval(cleanupExpiredSessions, 60 * 60 * 1000); // 1 hour
  console.log('Session cleanup task started (runs every hour)');
  return cleanupInterval;
}