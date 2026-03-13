# Mission Control - Comprehensive Code Review Report

**Project**: Mission Control (Next.js 14 + SQLite + Socket.IO Dashboard)  
**Review Date**: 2026-03-13  
**Reviewer**: Subagent Code Review  
**Scope**: src/**/*.ts, src/**/*.tsx, server.js, package.json

---

## Executive Summary

| Category | Count | Severity Breakdown |
|----------|-------|-------------------|
| **CRITICAL** | 4 | Security, Data Loss, Memory Leaks |
| **HIGH** | 8 | Race Conditions, Error Handling, XSS |
| **MEDIUM** | 12 | Performance, Type Safety, Dead Code |
| **LOW** | 6 | Code Quality, Inconsistencies |

---

## 1. BUGS & RUNTIME ERRORS

### CRITICAL-001: Race Condition in `global._socketIo` Access
**Severity**: CRITICAL  
**File**: `server.js` (lines 12-13, 31)  
**Issue**: The global `io` instance is attached to `global._socketIo` but there's no synchronization mechanism. Multiple API routes accessing this concurrently could result in undefined behavior or missed broadcasts.

```javascript
// Current code (server.js:31)
global._socketIo = io;
```

**Fix Recommendation**:
```javascript
// Add null-check wrapper with proper initialization
const getSocketIO = () => {
  if (!global._socketIo) {
    throw new Error('Socket.IO not initialized');
  }
  return global._socketIo;
};

// Use getter instead of direct access
export function broadcast(event) {
  const io = getSocketIO();
  io.emit('event', event);
}
```

---

### CRITICAL-002: Missing UUID Import in dispatch/route.ts
**Severity**: CRITICAL  
**File**: `src/app/api/tasks/[id]/dispatch/route.ts` (line 148)  
**Issue**: Uses `crypto.randomUUID()` but `crypto` is not imported. This will throw `ReferenceError: crypto is not defined` at runtime.

```typescript
// Line 148 in dispatch/route.ts
const activityId = crypto.randomUUID(); // ❌ crypto not imported
```

**Fix Recommendation**:
```typescript
import { randomUUID } from 'crypto';
// ...
const activityId = randomUUID();
```

---

### HIGH-001: Unhandled Promise Rejection in Auto-Dispatch
**Severity**: HIGH  
**File**: `src/app/api/tasks/[id]/route.ts` (lines 157-162)  
**Issue**: The fetch call for auto-dispatch is fire-and-forget with only a catch for logging. If the dispatch fails, the task status has already been updated, leading to inconsistent state.

```typescript
// Current code
fetch(`${missionControlUrl}/api/tasks/${id}/dispatch`, {
  method: 'POST',
}).catch(err => {
  console.error('Auto-dispatch failed:', err);
});
```

**Fix Recommendation**:
```typescript
// Use async/await with proper error handling and state rollback
try {
  const response = await fetch(`${missionControlUrl}/api/tasks/${id}/dispatch`, {
    method: 'POST',
  });
  if (!response.ok) {
    // Rollback status change
    run('UPDATE tasks SET status = ? WHERE id = ?', ['assigned', id]);
    console.error('Auto-dispatch failed, rolled back');
  }
} catch (err) {
  run('UPDATE tasks SET status = ? WHERE id = ?', ['assigned', id]);
  console.error('Auto-dispatch error:', err);
}
```

---

### HIGH-002: Type Mismatch in Task Status Enum
**Severity**: HIGH  
**File**: `src/lib/types.ts` (line 5) vs `src/lib/db/schema.ts` (line 37)  
**Issue**: TypeScript type allows `'planning'` but schema CHECK constraint doesn't include it, causing runtime SQLite errors.

```typescript
// types.ts
export type TaskStatus = 'planning' | 'inbox' | 'assigned' | ...

// schema.ts - missing 'planning'!
status TEXT DEFAULT 'inbox' CHECK (status IN ('pending_dispatch', 'inbox', ...))
```

**Fix Recommendation**:
```sql
-- Update schema to include 'planning'
status TEXT DEFAULT 'inbox' CHECK (status IN ('planning', 'pending_dispatch', 'inbox', 'assigned', 'in_progress', 'testing', 'review', 'done'))
```

---

### HIGH-003: Potential Null Dereference in Agent Update
**Severity**: HIGH  
**File**: `src/app/api/agents/[id]/route.ts` (lines 51-58)  
**Issue**: `existing` is checked for null, but `existing.name` is accessed after the check passes. However, `existing.name` could be undefined (per Agent type definition), causing issues in event logging.

```typescript
// Line 57
run(`INSERT INTO events ... ${existing.name} is now ${body.status} ...`);
```

**Fix Recommendation**:
```typescript
const agentName = existing.name || 'Unknown Agent';
run(`INSERT INTO events ... ${agentName} is now ${body.status} ...`);
```

---

### MEDIUM-001: Inconsistent Params Destructuring
**Severity**: MEDIUM  
**File**: Multiple API routes  
**Issue**: Some routes use `params: Promise<{ id: string }>` with `await params`, others use `params: { id: string }`. This inconsistency can cause runtime errors during Next.js version upgrades.

**Affected Routes**:
- `src/app/api/tasks/[id]/route.ts` - uses `Promise<{ id: string }>` ✓
- `src/app/api/tasks/[id]/activities/route.ts` - uses `{ id: string }` ✗
- `src/app/api/tasks/[id]/deliverables/route.ts` - uses `{ id: string }` ✗

**Fix Recommendation**:
Standardize all route handlers to use the Promise-based pattern for Next.js 14+ compatibility:
```typescript
{ params }: { params: Promise<{ id: string }> }
const { id } = await params;
```

---

### MEDIUM-002: Date Parsing Without Validation
**Severity**: MEDIUM  
**File**: `src/lib/validation.ts` (lines 22, 41)  
**Issue**: `due_date` is accepted as any string without ISO date validation, leading to potential invalid date storage.

```typescript
due_date: z.string().optional().nullable(), // No date validation
```

**Fix Recommendation**:
```typescript
import { z } from 'zod';

const isoDateSchema = z.string().refine(
  (val) => !val || !isNaN(Date.parse(val)),
  { message: 'Invalid date format' }
);

due_date: isoDateSchema.optional().nullable(),
```

---

## 2. SECURITY VULNERABILITIES

### CRITICAL-003: SQL Injection via Dynamic Query Construction
**Severity**: CRITICAL  
**File**: `src/lib/db/index.ts` (lines 33-44)  
**Issue**: The `queryAll`, `queryOne`, and `run` functions accept raw SQL strings without parameterization validation. While the current codebase uses parameterized queries correctly, these functions expose a dangerous API that could be misused.

```typescript
// Dangerous pattern - SQL string concatenation possible
export function queryAll<T>(sql: string, params: unknown[] = []): T[] {
  const stmt = getDb().prepare(sql); // No validation
  return stmt.all(...params) as T[];
}
```

**Fix Recommendation**:
Add SQL validation or use a query builder pattern:
```typescript
// Option 1: Whitelist validation
const ALLOWED_SQL_PATTERN = /^[\s\w*,.=()_?]+$/i;

export function queryAll<T>(sql: string, params: unknown[] = []): T[] {
  if (!ALLOWED_SQL_PATTERN.test(sql)) {
    throw new Error('Invalid SQL pattern detected');
  }
  const stmt = getDb().prepare(sql);
  return stmt.all(...params) as T[];
}
```

---

### HIGH-004: XSS Vulnerability in Markdown Renderer
**Severity**: HIGH  
**File**: `src/lib/markdown.ts` (lines 15-20)  
**Issue**: The `renderInline` function escapes HTML but the link regex doesn't validate URLs, allowing `javascript:` protocol injection.

```typescript
// Vulnerable pattern
result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="md-link">$1</a>');
// $2 can be: javascript:alert('xss')
```

**Fix Recommendation**:
```typescript
function sanitizeUrl(url: string): string {
  const allowedProtocols = ['http:', 'https:', 'mailto:', 'tel:'];
  try {
    const parsed = new URL(url, 'http://localhost');
    if (!allowedProtocols.includes(parsed.protocol)) {
      return '#';
    }
    return parsed.href;
  } catch {
    return '#';
  }
}

// In renderInline:
result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
  const safeUrl = sanitizeUrl(url);
  return `<a href="${safeUrl}" class="md-link" target="_blank" rel="noopener noreferrer">${text}</a>`;
});
```

---

### HIGH-005: Missing Rate Limiting on File Upload
**Severity**: HIGH  
**File**: `src/app/api/files/upload/route.ts` (entire file)  
**Issue**: No rate limiting or file size limits on upload endpoint. Attackers could exhaust disk space with repeated large uploads.

**Fix Recommendation**:
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit'; // Implement rate limiter

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(request: NextRequest) {
  // Rate limiting
  const rateLimitResult = await rateLimit(request);
  if (!rateLimitResult.success) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  // Size validation
  const contentLength = parseInt(request.headers.get('content-length') || '0');
  if (contentLength > MAX_FILE_SIZE) {
    return NextResponse.json({ error: 'File too large' }, { status: 413 });
  }
  
  // ... rest of handler
}
```

---

### HIGH-006: Path Traversal in File Preview
**Severity**: HIGH  
**File**: `src/app/api/files/preview/route.ts`  
**Issue**: While `realpathSync` is used for validation, the error handling returns the resolved path in error messages, potentially leaking server directory structure.

---

### MEDIUM-003: Weak CORS Configuration in Socket.IO
**Severity**: MEDIUM  
**File**: `server.js` (line 26)  
**Issue**: `cors: { origin: '*' }` allows any origin to connect via WebSocket.

```javascript
const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }, // Too permissive
  path: '/socket.io',
});
```

**Fix Recommendation**:
```javascript
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:4000'];

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST']
  },
  path: '/socket.io',
});
```

---

### MEDIUM-004: Missing Input Validation in Planning Poll
**Severity**: MEDIUM  
**File**: `src/app/api/tasks/[id]/planning/poll/route.ts` (lines 165-180)  
**Issue**: JSON parsing from OpenClaw messages has no depth limit or schema validation, potentially leading to prototype pollution or DoS via deeply nested JSON.

**Fix Recommendation**:
```typescript
import { z } from 'zod';

const PlanningMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(100000), // Limit content size
});

// Validate parsed messages
const validatedMessage = PlanningMessageSchema.safeParse(msg);
if (!validatedMessage.success) {
  console.warn('Invalid message format from OpenClaw');
  continue;
}
```

---

## 3. PERFORMANCE ISSUES

### CRITICAL-004: Memory Leak in Global Event Cache
**Severity**: CRITICAL  
**File**: `src/lib/openclaw/client.ts` (lines 38-42, 67-98)  
**Issue**: The `globalProcessedEvents` Map grows without bound. While there's LRU cleanup logic, it's only triggered on new events, meaning idle systems accumulate entries indefinitely.

```typescript
// Lines 38-42
const GLOBAL_EVENT_CACHE_KEY = '__openclaw_processed_events__';
if (!(GLOBAL_EVENT_CACHE_KEY in globalThis)) {
  (globalThis as Record<string, unknown>)[GLOBAL_EVENT_CACHE_KEY] = new Map<string, number>();
}
```

**Fix Recommendation**:
```typescript
// Add max size hard limit and periodic cleanup
const MAX_CACHE_SIZE = 5000; // Hard limit

private performCacheCleanup(): void {
  // Existing cleanup logic...
  
  // Emergency cleanup if still over limit
  if (globalProcessedEvents.size > MAX_CACHE_SIZE) {
    const entriesToDelete = globalProcessedEvents.size - MAX_CACHE_SIZE + 500;
    const keys = Array.from(globalProcessedEvents.keys()).slice(0, entriesToDelete);
    keys.forEach(k => globalProcessedEvents.delete(k));
  }
}
```

---

### HIGH-007: N+1 Query Pattern in Tasks List
**Severity**: HIGH  
**File**: `src/app/api/tasks/route.ts` (lines 19-67)  
**Issue**: The JOIN query fetches agent data, but separate queries are run for task creation events to get creator names (lines 60-66).

```typescript
// N+1 pattern - separate query for each event
if (validatedData.created_by_agent_id) {
  const creator = queryOne<Agent>('SELECT name FROM agents WHERE id = ?', [validatedData.created_by_agent_id]);
  // ...
}
```

**Fix Recommendation**:
Use a single query with LEFT JOIN or batch the lookups:
```typescript
// Batch lookup before loop
const agentIds = [...new Set(tasks.map(t => t.created_by_agent_id).filter(Boolean))];
const agents = queryAll<Agent>(`SELECT id, name FROM agents WHERE id IN (${agentIds.map(() => '?').join(',')})`, agentIds);
const agentMap = new Map(agents.map(a => [a.id, a]));
```

---

### HIGH-008: Missing Pagination on Events Endpoint
**Severity**: HIGH  
**File**: `src/app/api/events/route.ts`  
**Issue**: No limit or pagination on events query. The `events` table can grow indefinitely, causing unbounded memory usage.

**Fix Recommendation**:
```typescript
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(parseInt(searchParams.get('limit') || '100'), 500);
  const offset = parseInt(searchParams.get('offset') || '0');
  
  const events = queryAll<Event>(
    'SELECT * FROM events ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [limit, offset]
  );
  
  return NextResponse.json(events);
}
```

---

### MEDIUM-005: Blocking File I/O in Upload Handler
**Severity**: MEDIUM  
**File**: `src/app/api/files/upload/route.ts` (line 68)  
**Issue**: `writeFileSync` blocks the event loop. For large files, this causes request processing delays.

```typescript
writeFileSync(fullPath, content, { encoding }); // Blocking
```

**Fix Recommendation**:
```typescript
import { writeFile } from 'fs/promises';

// Non-blocking
await writeFile(fullPath, content, { encoding });
```

---

### MEDIUM-006: No Connection Pooling for SQLite
**Severity**: MEDIUM  
**File**: `src/lib/db/index.ts` (lines 10-28)  
**Issue**: Each request gets the same database instance, but better-sqlite3 is synchronous and single-threaded. Under high load, this becomes a bottleneck.

**Fix Recommendation**:
Consider using a connection pool or implementing request queuing:
```typescript
import { AsyncQueue } from '@/lib/async-queue';

const dbQueue = new AsyncQueue();

export async function queryAllAsync<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return dbQueue.enqueue(() => {
    const stmt = getDb().prepare(sql);
    return stmt.all(...params) as T[];
  });
}
```

---

## 4. ARCHITECTURE PROBLEMS

### HIGH-009: Tight Coupling Between Socket.IO and Express
**Severity**: HIGH  
**File**: `server.js` (entire file)  
**Issue**: Socket.IO server initialization is tightly coupled with the Next.js server. This makes testing difficult and prevents running multiple instances behind a load balancer.

**Fix Recommendation**:
Separate concerns with dependency injection:
```typescript
// server.ts
import { createServer } from './lib/server';
import { createSocketServer } from './lib/socket';

const app = next({ dev });
const httpServer = createServer(app);
const io = createSocketServer(httpServer, { cors: getCorsConfig() });

// Export for testing
export { httpServer, io };
```

---

### MEDIUM-007: Global State for Socket.IO Instance
**Severity**: MEDIUM  
**File**: `server.js` (line 31)  
**Issue**: Using `global._socketIo` is an anti-pattern that makes code harder to test and reason about.

**Fix Recommendation**:
Use a proper dependency injection container or context pattern:
```typescript
// lib/server-context.ts
export class ServerContext {
  private static instance: ServerContext;
  private _io: Server | null = null;
  
  static getInstance(): ServerContext {
    if (!ServerContext.instance) {
      ServerContext.instance = new ServerContext();
    }
    return ServerContext.instance;
  }
  
  setIO(io: Server) {
    this._io = io;
  }
  
  getIO(): Server {
    if (!this._io) throw new Error('IO not initialized');
    return this._io;
  }
}
```

---

### MEDIUM-008: Duplicate Validation Logic
**Severity**: MEDIUM  
**Files**: Multiple route files  
**Issue**: Zod schemas are defined but some routes still have manual validation, leading to inconsistent error messages and maintenance overhead.

**Example**:
```typescript
// agents/route.ts - manual validation
if (!body.name || !body.role) {
  return NextResponse.json({ error: 'Name and role are required' }, { status: 400 });
}

// But Zod schema exists in validation.ts
```

**Fix Recommendation**:
Use Zod schemas consistently across all routes:
```typescript
import { CreateAgentSchema } from '@/lib/validation';

const validation = CreateAgentSchema.safeParse(body);
if (!validation.success) {
  return NextResponse.json({ error: validation.error }, { status: 400 });
}
```

---

### LOW-001: Missing Repository Pattern
**Severity**: LOW  
**File**: Multiple API routes  
**Issue**: Database queries are scattered throughout route handlers. No abstraction layer for data access.

**Fix Recommendation**:
Create repository classes:
```typescript
// lib/repositories/task-repository.ts
export class TaskRepository {
  static async findById(id: string): Promise<Task | null> {
    return queryOne<Task>('SELECT * FROM tasks WHERE id = ?', [id]);
  }
  
  static async update(id: string, data: Partial<Task>): Promise<Task> {
    // ...
  }
}
```

---

## 5. DEAD CODE

### MEDIUM-009: Unused Socket.IO Hook
**Severity**: MEDIUM  
**File**: `src/hooks/useSocket.ts` (entire file)  
**Issue**: The `useSocket` hook creates a Socket.IO client but the application appears to use SSE exclusively via `useSSE`. The Socket.IO server in `server.js` is also only used for file watching events that could be handled via SSE.

**Evidence**:
- `useSocket.ts` exports a hook that is not imported anywhere
- All real-time updates go through `/api/events/stream` (SSE)
- Socket.IO only broadcasts file watch events which could use SSE

**Fix Recommendation**:
Remove Socket.IO entirely and migrate file watching to SSE, or document why Socket.IO is needed for future features.

---

### MEDIUM-010: Unused Debug Exports
**Severity**: MEDIUM  
**File**: `src/lib/debug.ts` (lines 48-52)  
**Issue**: `config` and `file` debug methods are defined but never used.

```typescript
config: (message: string, data?: unknown) => { /* ... */ }, // Unused
file: (message: string, data?: unknown) => { /* ... */ },   // Unused
```

---

### LOW-002: Unused Import in Migration
**Severity**: LOW  
**File**: `src/lib/db/migrations.ts` (line 5)  
**Issue**: `getMigrationStatus` is imported but never used in `index.ts`.

```typescript
export { runMigrations, getMigrationStatus } from './migrations'; // getMigrationStatus unused
```

---

### LOW-003: Unreachable Code in Planning Route
**Severity**: LOW  
**File**: `src/app/api/tasks/[id]/planning/route.ts` (lines 120-140)  
**Issue**: File system imports are commented out but still present in the file.

```typescript
// File system imports removed - using OpenClaw API instead
// (But the imports are still there, just commented)
```

---

## 6. ERROR HANDLING

### HIGH-010: Swallowed Errors in WebSocket Client
**Severity**: HIGH  
**File**: `src/lib/openclaw/client.ts` (lines 145-148, 210-213)  
**Issue**: Multiple try-catch blocks silently swallow errors, making debugging difficult.

```typescript
try {
  this.deviceIdentity = loadOrCreateDeviceIdentity();
} catch (err) {
  console.warn('[OpenClaw] Failed to load device identity, will connect without:', err);
  // Error swallowed - connection continues without identity
}
```

**Fix Recommendation**:
```typescript
try {
  this.deviceIdentity = loadOrCreateDeviceIdentity();
} catch (err) {
  console.error('[OpenClaw] Failed to load device identity:', err);
  // Decide: throw, emit error event, or continue with degraded functionality
  this.emit('error', new Error('Device identity failed to load'));
}
```

---

### HIGH-011: Generic Error Messages in API Routes
**Severity**: HIGH  
**File**: Multiple API routes  
**Issue**: Most routes return generic "Internal server error" without logging the actual error details.

```typescript
} catch (error) {
  console.error('Failed to fetch tasks:', error);
  return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 });
}
```

**Fix Recommendation**:
Add structured error logging with correlation IDs:
```typescript
import { createLogger } from '@/lib/logger';

const logger = createLogger('api:tasks');

catch (error) {
  const errorId = crypto.randomUUID();
  logger.error({ errorId, error: error.stack }, 'Failed to fetch tasks');
  return NextResponse.json(
    { error: 'Failed to fetch tasks', errorId },
    { status: 500 }
  );
}
```

---

### MEDIUM-011: No Retry Logic for OpenClaw Connection
**Severity**: MEDIUM  
**File**: `src/lib/openclaw/client.ts` (lines 312-320)  
**Issue**: WebSocket reconnect has no exponential backoff, potentially causing thundering herd on Gateway restart.

```typescript
this.reconnectTimer = setTimeout(async () => {
  // ...
}, 10000); // Fixed 10s - no backoff
```

**Fix Recommendation**:
```typescript
private reconnectAttempts = 0;
private readonly MAX_RECONNECT_DELAY = 60000;

private scheduleReconnect(): void {
  if (this.reconnectTimer || !this.autoReconnect) return;
  
  const delay = Math.min(
    1000 * Math.pow(2, this.reconnectAttempts),
    this.MAX_RECONNECT_DELAY
  );
  this.reconnectAttempts++;
  
  this.reconnectTimer = setTimeout(async () => {
    this.reconnectTimer = null;
    // ...
  }, delay);
}

// Reset counter on successful connection
private onConnected() {
  this.reconnectAttempts = 0;
  // ...
}
```

---

### MEDIUM-012: Missing Transaction Rollback Handling
**Severity**: MEDIUM  
**File**: `src/app/api/tasks/[id]/planning/poll/route.ts` (lines 72-120)  
**Issue**: The `handlePlanningCompletion` function uses transactions but doesn't handle partial failures well.

---

## 7. CODE QUALITY

### LOW-004: Inconsistent Naming Conventions
**Severity**: LOW  
**File**: Multiple files  
**Issue**: Mix of camelCase, snake_case, and PascalCase in the same codebase.

**Examples**:
- Database columns: `openclaw_session_id` (snake_case)
- TypeScript types: `OpenClawSession` (PascalCase)
- Variables: `openclawSessionId` (camelCase)
- Some API responses use snake_case, others camelCase

**Recommendation**: Standardize on camelCase for JavaScript/TypeScript, snake_case only for database columns.

---

### LOW-005: Magic Numbers
**Severity**: LOW  
**File**: Multiple files  
**Issue**: Hardcoded numbers without explanation.

```typescript
// client.ts
const MAX_PROCESSED_EVENTS = 1000; // Why 1000?
const CLEANUP_THRESHOLD = 100; // Why 100?
const CACHE_ENTRY_TTL_MS = 60 * 60 * 1000; // 1 hour - OK

// poll/route.ts
const PLANNING_TIMEOUT_MS = parseInt(process.env.PLANNING_TIMEOUT_MS || '30000', 10); // 30s default
```

**Recommendation**: Add comments explaining the rationale for thresholds.

---

### LOW-006: Missing Type Exports
**Severity**: LOW  
**File**: `src/lib/types.ts` (various)  
**Issue**: Some types are defined but not exported, preventing reuse.

```typescript
// Defined but not exported
interface PlanningQuestionOption { ... }
interface PlanningSpec { ... }
```

---

## Prioritized Fix Roadmap

### Immediate (This Week)
1. **CRITICAL-002**: Add missing `crypto` import in dispatch route
2. **CRITICAL-003**: Add SQL validation to database helpers
3. **CRITICAL-004**: Fix memory leak in event cache
4. **HIGH-004**: Sanitize URLs in markdown renderer

### Short Term (Next 2 Weeks)
5. **HIGH-001**: Fix unhandled promise rejection in auto-dispatch
6. **HIGH-005**: Add rate limiting to file upload
7. **HIGH-010**: Improve error handling in WebSocket client
8. **HIGH-007**: Implement pagination for events endpoint

### Medium Term (Next Month)
9. **MEDIUM-009**: Evaluate and potentially remove Socket.IO
10. **MEDIUM-007**: Refactor global state to use DI
11. **HIGH-002**: Fix task status enum mismatch
12. **MEDIUM-005**: Convert blocking file I/O to async

---

## Appendix: Files Requiring Immediate Attention

| File | Issues | Priority |
|------|--------|----------|
| `src/app/api/tasks/[id]/dispatch/route.ts` | CRITICAL-002 | P0 |
| `src/lib/db/index.ts` | CRITICAL-003 | P0 |
| `src/lib/openclaw/client.ts` | CRITICAL-004, HIGH-010 | P0 |
| `src/lib/markdown.ts` | HIGH-004 | P0 |
| `src/app/api/files/upload/route.ts` | HIGH-005 | P1 |
| `src/app/api/events/route.ts` | HIGH-008 | P1 |
| `src/app/api/tasks/[id]/route.ts` | HIGH-001 | P1 |
| `src/hooks/useSocket.ts` | MEDIUM-009 | P2 |
| `server.js` | CRITICAL-001, MEDIUM-003 | P1 |

---

*End of Code Review Report*
