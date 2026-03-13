# Mission Control v2.0 — Paperclip 핵심 기능 내장 확장

> 단일 대시보드 원칙: Paperclip을 별도로 쓰지 않고, Mission Control에 직접 구현한다.

## 추가할 핵심 기능 (Paperclip에서 가져올 것)

### 1. 🏢 조직도 (Organization Chart)
- 에이전트 간 계층 구조: CEO → 팀장 → 직원
- `agents` 테이블에 `parent_agent_id`, `role_level` 컬럼 추가
- 트리 뷰 UI 컴포넌트 (사이드바 또는 전용 뷰)

### 2. 💰 에이전트별 예산 관리 (Budget Control)
- 새 테이블: `agent_budgets` (monthly_limit_usd, spent_usd, period_start)
- 새 테이블: `cost_logs` (agent_id, task_id, cost_usd, provider, model, timestamp)
- 예산 초과 시 에이전트 자동 일시정지
- 대시보드에 예산 현황 카드

### 3. 🛡️ 거버넌스 (Governance Gates)
- 새 테이블: `governance_gates` (gate_type, requires_approval, auto_approve_under_usd)
- 디스패치 전 예산 체크 미들웨어
- 고위험 작업(신규 에이전트 추가, 전략 변경) 승인 요청 UI

### 4. 📋 불변 감사 로그 (Immutable Audit Log)
- 새 테이블: `audit_log` (actor, action, target, details, checksum, created_at)
- INSERT-only (UPDATE/DELETE 금지)
- 감사 로그 뷰어 UI

### 5. 🎯 목표 체계 (Goal Alignment)
- 새 테이블: `goals` (title, description, parent_goal_id, status, deadline)
- 태스크 → 목표 연결 (tasks.goal_id)
- 목표 진행률 시각화

## DB 스키마 변경

```sql
-- 1. agents 테이블 확장
ALTER TABLE agents ADD COLUMN parent_agent_id TEXT REFERENCES agents(id);
ALTER TABLE agents ADD COLUMN role_level TEXT DEFAULT 'worker' CHECK (role_level IN ('ceo', 'lead', 'worker'));

-- 2. 목표 테이블
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  parent_goal_id TEXT REFERENCES goals(id),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'achieved', 'paused', 'cancelled')),
  deadline TEXT,
  workspace_id TEXT DEFAULT 'default' REFERENCES workspaces(id),
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- 3. 태스크에 목표 연결
ALTER TABLE tasks ADD COLUMN goal_id TEXT REFERENCES goals(id);

-- 4. 에이전트 예산
CREATE TABLE IF NOT EXISTS agent_budgets (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id),
  monthly_limit_usd REAL DEFAULT 100.0,
  spent_usd REAL DEFAULT 0.0,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  auto_pause_on_exceed INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- 5. 비용 로그
CREATE TABLE IF NOT EXISTS cost_logs (
  id TEXT PRIMARY KEY,
  agent_id TEXT REFERENCES agents(id),
  task_id TEXT REFERENCES tasks(id),
  cost_usd REAL NOT NULL,
  provider TEXT,
  model TEXT,
  tokens_input INTEGER,
  tokens_output INTEGER,
  description TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- 6. 거버넌스 게이트
CREATE TABLE IF NOT EXISTS governance_gates (
  id TEXT PRIMARY KEY,
  gate_type TEXT NOT NULL CHECK (gate_type IN ('dispatch', 'agent_create', 'budget_change', 'strategy_change')),
  requires_approval INTEGER DEFAULT 1,
  auto_approve_under_usd REAL DEFAULT 5.0,
  approver_agent_id TEXT REFERENCES agents(id),
  workspace_id TEXT DEFAULT 'default',
  created_at TEXT DEFAULT (datetime('now'))
);

-- 7. 거버넌스 승인 요청
CREATE TABLE IF NOT EXISTS approval_requests (
  id TEXT PRIMARY KEY,
  gate_id TEXT REFERENCES governance_gates(id),
  requestor_agent_id TEXT REFERENCES agents(id),
  task_id TEXT REFERENCES tasks(id),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  request_details TEXT,
  response_details TEXT,
  responded_at TEXT,
  responded_by TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

-- 8. 불변 감사 로그
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('agent', 'human', 'system')),
  actor_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details TEXT,
  checksum TEXT,
  workspace_id TEXT DEFAULT 'default',
  created_at TEXT DEFAULT (datetime('now'))
);

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_goals_workspace ON goals(workspace_id);
CREATE INDEX IF NOT EXISTS idx_goals_parent ON goals(parent_goal_id);
CREATE INDEX IF NOT EXISTS idx_tasks_goal ON tasks(goal_id);
CREATE INDEX IF NOT EXISTS idx_agent_budgets_agent ON agent_budgets(agent_id);
CREATE INDEX IF NOT EXISTS idx_cost_logs_agent ON cost_logs(agent_id);
CREATE INDEX IF NOT EXISTS idx_cost_logs_task ON cost_logs(task_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor ON audit_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_approval_requests_status ON approval_requests(status);
```

## UI 변경

### NavSidebar 확장
현재: Tasks | Agents | Events | Cron
추가: **Goals** | **Budget** | **Audit** | **Org Chart**

### 새 뷰 컴포넌트
1. `views/GoalsView.tsx` — 목표 트리 + 진행률 바
2. `views/BudgetView.tsx` — 에이전트별 예산 대시보드 (도넛 차트 + 테이블)
3. `views/AuditView.tsx` — 감사 로그 타임라인 (필터 가능)
4. `views/OrgChartView.tsx` — 조직도 트리 (드래그 앤 드롭으로 계층 변경)

### 기존 뷰 수정
- `MissionQueue.tsx` — 태스크 카드에 목표 태그 표시
- `AgentsSidebar.tsx` — 예산 현황 뱃지, 조직 계층 표시
- `TaskModal.tsx` — 목표 선택 드롭다운, 예상 비용 필드 추가
- `AgentModal.tsx` — 예산 설정, 상위 에이전트 선택, 역할 레벨 설정

## API 엔드포인트

### Goals
- `GET /api/goals` — 목표 목록
- `POST /api/goals` — 목표 생성
- `PATCH /api/goals/[id]` — 목표 수정
- `DELETE /api/goals/[id]` — 목표 삭제

### Budget
- `GET /api/budget` — 전체 예산 현황
- `GET /api/budget/[agentId]` — 에이전트별 예산
- `POST /api/budget` — 예산 설정
- `POST /api/budget/log` — 비용 기록

### Audit
- `GET /api/audit` — 감사 로그 조회 (페이지네이션)

### Governance
- `GET /api/governance/gates` — 거버넌스 게이트 목록
- `POST /api/governance/approve/[id]` — 승인 요청 처리
- `POST /api/governance/check-dispatch` — 디스패치 전 체크

## 디자인 톤
- 기존 Mission Control 디자인 유지 (다크 테마, Lucide 아이콘)
- 새 뷰도 동일한 디자인 시스템 적용
- 예산 차트: 초록(여유) → 노랑(경고) → 빨강(초과) 컬러 시스템
