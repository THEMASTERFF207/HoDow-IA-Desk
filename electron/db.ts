import { app } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

export interface ChatSession {
  id: number;
  title: string;
  timestamp: number;
}

export interface ChatMessage {
  id: number;
  sessionId: number;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

interface DatabaseSchema {
  nextSessionId: number;
  nextMessageId: number;
  sessions: ChatSession[];
  messages: ChatMessage[];
  feedback: Record<number, number>;
}

const DEFAULT_DB: DatabaseSchema = {
  nextSessionId: 1,
  nextMessageId: 1,
  sessions: [],
  messages: [],
  feedback: {},
};

class LocalChatDatabase {
  private data: DatabaseSchema;
  private dbPath: string;

  constructor() {
    const dir = app.getPath('userData');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    this.dbPath = path.join(dir, 'hodow_chat_db.json');
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    if (!fs.existsSync(this.dbPath)) {
      return structuredClone(DEFAULT_DB);
    }
    try {
      const raw = fs.readFileSync(this.dbPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      return {
        nextSessionId: parsed.nextSessionId ?? 1,
        nextMessageId: parsed.nextMessageId ?? 1,
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        feedback: parsed.feedback && typeof parsed.feedback === 'object' ? parsed.feedback : {},
      };
    } catch {
      return structuredClone(DEFAULT_DB);
    }
  }

  private persist(): void {
    const tmp = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmp, this.dbPath);
  }

  getAllSessions(): ChatSession[] {
    return [...this.data.sessions].sort((a, b) => b.timestamp - a.timestamp);
  }

  getMessagesForSession(sessionId: number): ChatMessage[] {
    return this.data.messages
      .filter((m) => m.sessionId === sessionId)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  createSession(title: string): ChatSession {
    const session: ChatSession = {
      id: this.data.nextSessionId++,
      title,
      timestamp: Date.now(),
    };
    this.data.sessions.push(session);
    this.persist();
    return session;
  }

  updateSessionTitle(sessionId: number, title: string): void {
    const session = this.data.sessions.find((s) => s.id === sessionId);
    if (!session) return;
    const lastMsg = this.getLastMessage(sessionId);
    session.title = title;
    session.timestamp = lastMsg ? lastMsg.timestamp : Date.now();
    this.persist();
  }

  deleteSession(sessionId: number): void {
    this.data.sessions = this.data.sessions.filter((s) => s.id !== sessionId);
    const removedIds = new Set(
      this.data.messages.filter((m) => m.sessionId === sessionId).map((m) => m.id)
    );
    this.data.messages = this.data.messages.filter((m) => m.sessionId !== sessionId);
    for (const id of removedIds) {
      delete this.data.feedback[id];
    }
    this.persist();
  }

  clearAllSessions(): void {
    this.data.sessions = [];
    this.data.messages = [];
    this.data.feedback = {};
    this.persist();
  }

  insertMessage(sessionId: number, role: 'user' | 'model', text: string): ChatMessage {
    const msg: ChatMessage = {
      id: this.data.nextMessageId++,
      sessionId,
      role,
      text,
      timestamp: Date.now(),
    };
    this.data.messages.push(msg);
    const session = this.data.sessions.find((s) => s.id === sessionId);
    if (session) {
      session.timestamp = msg.timestamp;
    }
    this.persist();
    return msg;
  }

  deleteMessage(messageId: number): void {
    this.data.messages = this.data.messages.filter((m) => m.id !== messageId);
    delete this.data.feedback[messageId];
    this.persist();
  }

  getLastMessage(sessionId: number): ChatMessage | null {
    const msgs = this.getMessagesForSession(sessionId);
    return msgs.length > 0 ? msgs[msgs.length - 1] : null;
  }

  getFeedback(): Record<number, number> {
    return { ...this.data.feedback };
  }

  toggleFeedback(messageId: number, value: number): Record<number, number> {
    if (this.data.feedback[messageId] === value) {
      delete this.data.feedback[messageId];
    } else {
      this.data.feedback[messageId] = value;
    }
    this.persist();
    return this.getFeedback();
  }
}

let dbInstance: LocalChatDatabase | null = null;

export function getDb(): LocalChatDatabase {
  if (!dbInstance) {
    dbInstance = new LocalChatDatabase();
  }
  return dbInstance;
}
