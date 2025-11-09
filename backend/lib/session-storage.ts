import fs from 'fs';
import path from 'path';

const SESSION_DIR = path.join(process.cwd(), '.sessions');

// Ensure session directory exists
if (!fs.existsSync(SESSION_DIR)) {
  fs.mkdirSync(SESSION_DIR, { recursive: true });
}

export interface SessionData {
  sessionId: string;
  status: 'in_progress' | 'completed' | 'error';
  result?: any;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export class SessionStorage {
  private static getSessionPath(sessionId: string): string {
    return path.join(SESSION_DIR, `${sessionId}.json`);
  }

  static async saveSession(sessionId: string, data: SessionData): Promise<void> {
    try {
      const sessionPath = this.getSessionPath(sessionId);
      await fs.promises.writeFile(sessionPath, JSON.stringify(data, null, 2));
      console.log(`💾 Session ${sessionId} saved to file`);
    } catch (error) {
      console.error(`❌ Failed to save session ${sessionId}:`, error);
    }
  }

  static async getSession(sessionId: string): Promise<SessionData | null> {
    try {
      const sessionPath = this.getSessionPath(sessionId);
      if (!fs.existsSync(sessionPath)) {
        return null;
      }
      
      const data = await fs.promises.readFile(sessionPath, 'utf-8');
      const session = JSON.parse(data) as SessionData;
      
      // Check if session is expired (24 hours)
      const sessionAge = Date.now() - new Date(session.createdAt).getTime();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours
      
      if (sessionAge > maxAge) {
        await this.deleteSession(sessionId);
        return null;
      }
      
      console.log(`📁 Session ${sessionId} loaded from file`);
      return session;
    } catch (error) {
      console.error(`❌ Failed to load session ${sessionId}:`, error);
      return null;
    }
  }

  static async deleteSession(sessionId: string): Promise<void> {
    try {
      const sessionPath = this.getSessionPath(sessionId);
      if (fs.existsSync(sessionPath)) {
        await fs.promises.unlink(sessionPath);
        console.log(`🗑️ Session ${sessionId} deleted from file`);
      }
    } catch (error) {
      console.error(`❌ Failed to delete session ${sessionId}:`, error);
    }
  }

  static async listSessions(): Promise<string[]> {
    try {
      const files = await fs.promises.readdir(SESSION_DIR);
      return files
        .filter(file => file.endsWith('.json'))
        .map(file => file.replace('.json', ''));
    } catch (error) {
      console.error('❌ Failed to list sessions:', error);
      return [];
    }
  }
}