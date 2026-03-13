# Mission Control v3 — Phase 1 구현 가이드

## 목표
현재 v1.3.0에 3가지 핵심 기능 추가:
1. **WebSocket 실시간 알림** — 크론잡 실행/완료/실패 실시간 브로드캐스트
2. **Crons 대시보드** — 신규 탭, 크론잡 실시간 상태 + 제어
3. **Memories/Docs 실시간 연동** — 파일 변경 시 UI 자동 갱신

## 기술 스택
- Next.js 14.2 (App Router), TypeScript, Tailwind, SQLite (better-sqlite3), Zustand
- **신규 패키지 설치 필요**: `socket.io`, `socket.io-client`, `chokidar`

## 구현 방법: Custom Next.js Server + Socket.io

Next.js App Router는 기본적으로 WebSocket을 지원하지 않으므로,
`server.js` (커스텀 서버)를 만들어 Socket.io를 통합한다.

---

## 1단계: 패키지 설치

```bash
npm install socket.io socket.io-client chokidar
npm install --save-dev @types/chokidar
```

---

## 2단계: Custom Server (server.js) 생성

프로젝트 루트에 `server.js` 생성:

```javascript
const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');
const chokidar = require('chokidar');

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

// 파일 감시 경로
const MEMORY_DIR = '/Users/heomin/.openclaw/workspace/memory/';
const OBSIDIAN_VAULT = '/Users/heomin/Obsidian Vault/';
const WORKSPACE_DIR = '/Users/heomin/.openclaw/workspace/';

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  // Socket.io 서버
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    path: '/socket.io',
  });

  // 전역으로 io 접근 가능하도록
  global._socketIo = io;

  io.on('connection', (socket) => {
    console.log('[Socket.io] Client connected:', socket.id);
    socket.on('disconnect', () => {
      console.log('[Socket.io] Client disconnected:', socket.id);
    });
  });

  // Memories 파일 감시
  const memoriesWatcher = chokidar.watch(`${MEMORY_DIR}*.md`, {
    ignoreInitial: true,
    persistent: true,
  });
  memoriesWatcher
    .on('add', (path) => io.emit('memories:change', { type: 'add', path }))
    .on('change', (path) => io.emit('memories:change', { type: 'change', path }))
    .on('unlink', (path) => io.emit('memories:change', { type: 'unlink', path }));

  // Docs 파일 감시 (워크스페이스 .md)
  const docsWatcher = chokidar.watch(`${WORKSPACE_DIR}*.md`, {
    ignoreInitial: true,
    persistent: true,
    depth: 1,
  });
  docsWatcher.on('all', (event, path) => {
    io.emit('docs:change', { event, path });
  });

  // Obsidian Vault 감시 (상위 레벨만, 깊이 제한)
  const vaultWatcher = chokidar.watch(OBSIDIAN_VAULT, {
    ignoreInitial: true,
    persistent: true,
    depth: 3,
    ignored: /(^|[\/\\])\../,
  });
  vaultWatcher.on('all', (event, path) => {
    if (path.endsWith('.md')) {
      io.emit('docs:change', { event, path });
    }
  });

  httpServer.listen(4000, () => {
    console.log('> Mission Control running on http://localhost:4000');
  });
});
```

---

## 3단계: package.json scripts 수정

```json
{
  "scripts": {
    "dev": "node server.js",
    "dev:next": "next dev -p 4000",
    "build": "next build",
    "start": "NODE_ENV=production node server.js"
  }
}
```

---

## 4단계: DB 스키마 추가 (cron_runs 테이블)

`src/lib/db.ts` (또는 기존 DB 초기화 파일)에 추가:

```sql
CREATE TABLE IF NOT EXISTS cron_runs (
  id TEXT PRIMARY KEY,
  cron_id TEXT NOT NULL,
  cron_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',  -- running | completed | failed | skipped
  started_at TEXT NOT NULL,
  completed_at TEXT,
  duration_ms INTEGER,
  error_message TEXT,
  output_preview TEXT,  -- 처음 500자
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cron_runs_cron_id ON cron_runs(cron_id);
CREATE INDEX IF NOT EXISTS idx_cron_runs_status ON cron_runs(status);
CREATE INDEX IF NOT EXISTS idx_cron_runs_started_at ON cron_runs(started_at DESC);
```

---

## 5단계: Webhook API 추가

### `src/app/api/webhooks/luna/route.ts`
루나(OpenClaw)의 크론잡 → Mission Control 알림 수신

```typescript
// POST /api/webhooks/luna
// Body: { cron_id, cron_name, event: 'start'|'complete'|'failed', output?, error? }

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { cron_id, cron_name, event, output, error } = body;
  const db = getDb();
  const io = (global as any)._socketIo;
  const now = new Date().toISOString();

  if (event === 'start') {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO cron_runs (id, cron_id, cron_name, status, started_at)
      VALUES (?, ?, ?, 'running', ?)
    `).run(id, cron_id, cron_name, now);

    io?.emit('cron:event', { type: 'start', cron_id, cron_name, run_id: id, timestamp: now });
    return NextResponse.json({ ok: true, run_id: id });
  }

  if (event === 'complete' || event === 'failed') {
    const run = db.prepare(`
      SELECT * FROM cron_runs WHERE cron_id = ? AND status = 'running' ORDER BY started_at DESC LIMIT 1
    `).get(cron_id) as any;

    if (run) {
      const duration = Date.now() - new Date(run.started_at).getTime();
      db.prepare(`
        UPDATE cron_runs
        SET status = ?, completed_at = ?, duration_ms = ?, output_preview = ?, error_message = ?
        WHERE id = ?
      `).run(
        event === 'complete' ? 'completed' : 'failed',
        now,
        duration,
        output?.substring(0, 500) || null,
        error || null,
        run.id
      );

      io?.emit('cron:event', {
        type: event,
        cron_id,
        cron_name,
        run_id: run.id,
        duration_ms: duration,
        timestamp: now,
        error: error || null,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
```

### `src/app/api/cron/status/route.ts`
크론잡 실행 히스토리 조회

```typescript
// GET /api/cron/status?limit=50&cron_id=xxx
import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const db = getDb();
  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get('limit') || '50');
  const cron_id = searchParams.get('cron_id');

  const query = cron_id
    ? `SELECT * FROM cron_runs WHERE cron_id = ? ORDER BY started_at DESC LIMIT ?`
    : `SELECT * FROM cron_runs ORDER BY started_at DESC LIMIT ?`;

  const params = cron_id ? [cron_id, limit] : [limit];
  const runs = db.prepare(query).all(...params);

  // 크론잡별 통계 집계
  const stats = db.prepare(`
    SELECT
      cron_id,
      cron_name,
      COUNT(*) as total_runs,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as success_count,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as fail_count,
      AVG(CASE WHEN status = 'completed' THEN duration_ms END) as avg_duration_ms,
      MAX(started_at) as last_run_at
    FROM cron_runs
    GROUP BY cron_id
  `).all();

  return NextResponse.json({ runs, stats });
}
```

### `src/app/api/cron/run/route.ts`
크론잡 즉시 실행

```typescript
// POST /api/cron/run  Body: { cron_id }
import { NextRequest, NextResponse } from 'next/server';
import { execSync } from 'child_process';

const OPENCLAW_PATH = [
  '/Users/heomin/.local/nodejs/bin',
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
].join(':');

export async function POST(req: NextRequest) {
  const { cron_id } = await req.json();
  try {
    execSync(`openclaw cron run ${cron_id}`, {
      env: { ...process.env, PATH: OPENCLAW_PATH },
      timeout: 10000,
    });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
```

---

## 6단계: CronsView.tsx 신규 컴포넌트

위치: `src/components/views/CronsView.tsx`

### UI 구성:
- **상단 통계 바**: 전체 크론잡 수 / 오늘 실행 수 / 성공률 / 현재 실행 중
- **크론잡 목록** (좌측 패널):
  - 각 크론잡 카드: 이름, 스케줄, 마지막 실행 시간, 상태 뱃지
  - 상태 뱃지: 🟢 running / ✅ completed / 🔴 failed / ⏰ scheduled
  - "즉시 실행" 버튼
  - "로그 보기" 버튼 (우측 패널 열기)
- **실행 히스토리** (우측 패널):
  - 선택된 크론잡의 최근 50개 실행 기록
  - 타임라인 형태: 시작시간, 소요시간, 성공/실패, 출력 미리보기
  - 성공률 그래프 (7일, 간단한 bar chart)
- **실시간 Activity Feed** (하단):
  - Socket.io로 cron:event 수신 → 애니메이션 토스트

### Socket.io 클라이언트 훅 (`src/hooks/useSocket.ts`):
```typescript
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!socket) {
      socket = io('/', { path: '/socket.io' });
    }
    socketRef.current = socket;

    return () => {
      // 소켓은 앱 레벨에서 유지 (컴포넌트 언마운트 시 disconnect 안 함)
    };
  }, []);

  return socketRef.current;
}
```

### CronsView에서 실시간 이벤트 수신:
```typescript
const socket = useSocket();

useEffect(() => {
  if (!socket) return;

  socket.on('cron:event', (event) => {
    // 토스트 알림
    addToast(event);
    // 목록 갱신
    if (event.type === 'start') {
      setRunningCrons(prev => [...prev, event.cron_id]);
    } else {
      setRunningCrons(prev => prev.filter(id => id !== event.cron_id));
    }
    // 히스토리 갱신
    refetchHistory();
  });

  return () => { socket.off('cron:event'); };
}, [socket]);
```

---

## 7단계: MemoriesView.tsx 실시간 연동

기존 `MemoriesView.tsx`에 Socket.io 추가:

```typescript
const socket = useSocket();

useEffect(() => {
  if (!socket) return;

  socket.on('memories:change', ({ type, path }) => {
    // 새 파일 추가 시 목록 상단에 추가
    if (type === 'add') {
      setNewFileBadge(true);
      refetchFiles();
    }
    // 변경 시 현재 보고 있는 파일이면 새로고침
    if (type === 'change' && currentFile && path.includes(currentFile)) {
      refetchContent();
    }
    if (type === 'unlink') {
      refetchFiles();
    }
  });

  return () => { socket.off('memories:change'); };
}, [socket, currentFile]);
```

---

## 8단계: DocsView.tsx 실시간 연동

기존 `DocsView.tsx`에 Socket.io 추가:

```typescript
socket.on('docs:change', ({ event, path }) => {
  // 새 파일이면 목록 새로고침 + 상단 뱃지
  if (event === 'add') {
    setNewDocBadge(true);
    refetchDocs();
  }
  if (event === 'unlink') {
    refetchDocs();
  }
});
```

---

## 9단계: NavSidebar.tsx에 Crons 탭 추가

기존 탭 목록에 추가:
```typescript
{ id: 'crons', label: 'Crons', icon: Timer }
```

아이콘: `lucide-react`의 `Timer` 또는 `Clock`

---

## 10단계: 브라우저 토스트 알림 컴포넌트

`src/components/CronToast.tsx` 신규 생성:
- 우측 하단 fixed position
- 크론잡 이벤트마다 슬라이드인 애니메이션
- 🟢 시작 / ✅ 완료 / 🔴 실패 색상
- 3초 후 자동 사라짐
- 최대 5개 스택 (오래된 것부터 제거)

---

## 구현 순서 (권장)

1. `npm install socket.io socket.io-client chokidar @types/chokidar`
2. `server.js` 생성
3. `package.json` scripts 수정
4. DB 스키마 `cron_runs` 테이블 추가 (기존 DB 초기화 코드에 추가)
5. `src/hooks/useSocket.ts` 생성
6. `src/app/api/webhooks/luna/route.ts` 생성
7. `src/app/api/cron/status/route.ts` 생성
8. `src/app/api/cron/run/route.ts` 생성
9. `src/components/CronToast.tsx` 생성
10. `src/components/views/CronsView.tsx` 생성
11. `NavSidebar.tsx` 수정 (Crons 탭 추가)
12. `MemoriesView.tsx` 수정 (Socket.io 연동)
13. `DocsView.tsx` 수정 (Socket.io 연동)
14. `src/app/page.tsx` 또는 레이아웃에 CronToast 마운트
15. 서버 재시작 및 테스트

---

## 테스트 방법

```bash
# 1. 서버 시작
npm run dev

# 2. 웹훅 테스트 (크론잡 시작 시뮬레이션)
curl -X POST http://localhost:4000/api/webhooks/luna \
  -H "Content-Type: application/json" \
  -d '{"cron_id":"test-001","cron_name":"🔥 X/AI 트렌드","event":"start"}'

# 3. 크론잡 완료 시뮬레이션
curl -X POST http://localhost:4000/api/webhooks/luna \
  -H "Content-Type: application/json" \
  -d '{"cron_id":"test-001","cron_name":"🔥 X/AI 트렌드","event":"complete","output":"완료: 노트 저장됨"}'

# 4. 상태 조회
curl http://localhost:4000/api/cron/status

# 5. Memories 실시간 테스트
echo "# 테스트" > /Users/heomin/.openclaw/workspace/memory/test-realtime.md
# → 브라우저 Memories 탭이 자동 갱신되어야 함
rm /Users/heomin/.openclaw/workspace/memory/test-realtime.md
```

---

## 주의사항

1. **server.js는 CommonJS** — `require()` 사용, `import` 아님
2. **chokidar watchOptions**: macOS에서 `usePolling: false` (기본값, FSEvents 사용)
3. **Socket.io path**: `/socket.io` (Next.js 라우팅과 충돌 방지)
4. **global._socketIo**: API 라우트에서 socket.io 접근 시 사용 (Next.js 제약)
5. **LaunchAgent 업데이트**: `npm run dev` 대신 `node server.js` 또는 `npm run dev`로 동일하게 유지 (package.json에서 dev 스크립트를 server.js로 바꿨으므로)

---

## 완료 기준

- [ ] `http://localhost:4000` 접속 시 Crons 탭 표시
- [ ] `/api/webhooks/luna` POST 시 브라우저에 실시간 토스트 알림
- [ ] Crons 탭에서 크론잡 목록 + 실행 히스토리 표시
- [ ] 즉시 실행 버튼 동작
- [ ] memory/ 폴더 파일 변경 시 Memories 탭 자동 갱신
- [ ] Docs 변경 시 Docs 탭 자동 갱신
- [ ] 서버 재시작 후에도 정상 동작

완료 후 알림:
openclaw system event --text "Done: Mission Control v3 Phase 1 완료 — WebSocket + Crons 대시보드 + 실시간 Memories/Docs" --mode now
