# CLAUDE.md — Mission Control v2 Upgrade

## Project Context
This is an existing Next.js 14 dashboard (Mission Control v1.2.0) for AI agent orchestration.
- **Stack**: Next.js 14.2, React 18, Tailwind CSS, better-sqlite3, zustand, lucide-react, date-fns
- **Theme**: Dark mode (Linear-style), all colors use `mc-*` prefix from tailwind.config.ts
- **DB**: SQLite via better-sqlite3, schema in `src/lib/db/schema.ts`
- **Font**: JetBrains Mono / monospace
- **Running on**: localhost:4000

## Current State
- ✅ **Task Board**: Full kanban with agents, drag-drop, live feed — WORKING, DO NOT TOUCH
- ✅ **NavSidebar**: 7 tabs (left vertical nav) — exists but labels are truncated (w-14 too narrow)
- ⚠️ **Calendar**: Placeholder grid only
- ⚠️ **Projects**: Basic stats only (queued/in-progress/done counts)
- ⚠️ **Memories**: "Coming Soon" placeholder
- ⚠️ **Docs**: "Coming Soon" placeholder
- ⚠️ **Team**: Shows registered agents list only
- ⚠️ **Office**: "Coming Soon" placeholder

## Your Mission

Upgrade all 6 placeholder views into functional screens. Each view reads real data via API routes.

### 1. NavSidebar Fix
- Widen from `w-14` to `w-16` so labels aren't truncated
- Keep icon + label layout, ensure full text visibility

### 2. Calendar View — Cron Job Visualization
**API**: Create `GET /api/cron` that runs `openclaw cron list --json` and returns parsed JSON.
**UI**:
- Monthly calendar grid (current month, prev/next navigation)
- Each day cell shows colored dots for cron jobs scheduled that day
- Click a day → side panel showing cron job details (name, schedule, model, last run)
- Weekly recurring jobs should appear on their respective days
- Daily jobs appear on every day
- Color code by frequency: daily=blue, weekly=green, monthly=purple
- Show total count badge on each day
- Top stats bar: total cron jobs, daily count, weekly count

### 3. Memories View — Daily Journal Browser
**API**: Create `GET /api/memories` that:
- Lists files in `~/.openclaw/workspace/memory/` directory
- Returns `{ files: [{name, date, size, preview}], longTermMemory: {exists, size, preview} }`
- `GET /api/memories/[filename]` returns full file content as markdown

**UI**:
- Left sidebar: scrollable date list (newest first), each showing date + file size
- Highlight for "today" entry
- Main area: rendered markdown content of selected memory file
- Top section: "Long-term Memory" card linking to MEMORY.md with preview
- Search bar that filters memories by content (client-side grep)
- Render markdown with proper formatting (headers, lists, code blocks, bold/italic)
- Use a simple markdown-to-JSX renderer (implement with regex, DO NOT add new npm packages)

### 4. Docs View — Document Manager
**API**: Create `GET /api/docs` that:
- Scans `~/.openclaw/workspace/` for `.md` files (excluding memory/ folder and node_modules)
- Also scans `~/Developer/` top-level directories for `README.md`, `CLAUDE.md` files
- Returns `{ docs: [{name, path, category, size, modified, preview}] }`
- `GET /api/docs/[encodedPath]` returns full file content
- Categories: auto-detect based on path (workspace, project, config)

**UI**:
- Grid of document cards with icon, title, category badge, size, modified date
- Search bar (filters by title and content preview)
- Category filter tabs (All, Workspace, Projects)
- Click card → full document viewer with rendered markdown
- Back button to return to grid

### 5. Team View — Agent Org Chart
**API**: Enhance existing `/api/agents` + add `GET /api/team` that:
- Calls `openclaw cron list --json` to get scheduled jobs per agent
- Calls the OpenClaw gateway client to get active sessions
- Returns `{ mainAgent: {...}, subAgents: [...], cronJobs: [...], activeSessions: [...] }`

**UI**:
- Top: Main agent card (Luna 🌙) with role, model, status indicator
- "Mission Statement" section (editable text stored in DB or config)
- Below: Grid of sub-agents/sessions with their roles and current tasks
- Cron job assignment list (which cron jobs are assigned)
- Active session indicators (green dot = working, gray = idle)
- Stats: total agents, active now, cron jobs assigned

### 6. Office View — Pixel Art Office (FUN!)
**No API needed** — pure client-side.
**UI**:
- 2D isometric pixel-art style office scene using CSS/Tailwind only (NO canvas, NO images)
- Use colored div blocks and CSS to create a simple office layout
- 3-4 desk positions, each representing an agent
- Agents at desks shown as emoji avatars (🌙 Luna, 🤖 Sub-agents)
- Subtle CSS animations: floating particles, blinking status lights
- Active agents have a green glow, idle ones are dimmed
- Fun decorations: potted plant 🪴, coffee ☕, whiteboard 📋
- "Atmosphere" selector: Normal / Focus Mode / Late Night (changes color scheme)
- This should be visually delightful and fun — make people smile!

### 7. Projects View Enhancement
**Improve existing** — add more detail:
- Show task breakdown by status with progress bar
- List recent tasks under the project
- Add project description and icon
- "Health" indicator (tasks stuck in one status too long = warning)

## Technical Rules

1. **NO new npm packages** — use only what's in package.json already
2. **All API routes** go in `src/app/api/` following Next.js App Router conventions
3. **Reuse existing patterns**: look at how `/api/tasks/route.ts` and `/api/openclaw/status/route.ts` work
4. **Colors**: use ONLY `mc-*` Tailwind classes (mc-bg, mc-border, mc-text, mc-accent, etc.)
5. **Icons**: use lucide-react only
6. **State**: use zustand store (`src/lib/store.ts`) for shared state, local useState for view-specific state
7. **File reading**: use `fs.readFileSync` / `fs.readdirSync` in API routes (server-side only)
8. **Shell commands**: use `child_process.execSync` for `openclaw cron list --json` in API routes
9. **DO NOT modify**: TaskBoardView.tsx, any existing API routes, database schema, or the store's existing state
10. **TypeScript**: all new files must be properly typed
11. **Markdown rendering**: implement a simple `renderMarkdown(text)` utility using regex replacements (headers → h tags, **bold**, *italic*, `code`, ```blocks```, - lists, > quotes). No external markdown library.
12. **Error handling**: all API routes should handle errors gracefully with proper status codes
13. **Loading states**: show skeleton/spinner while data loads
14. **Responsive**: views should handle different content lengths gracefully

## File Structure for New Files
```
src/app/api/cron/route.ts          — GET cron jobs
src/app/api/memories/route.ts       — GET memory files list
src/app/api/memories/[filename]/route.ts — GET single memory file
src/app/api/docs/route.ts           — GET docs list
src/app/api/docs/[path]/route.ts    — GET single doc content
src/app/api/team/route.ts           — GET team overview

src/components/views/CalendarView.tsx   — REPLACE
src/components/views/MemoriesView.tsx   — REPLACE
src/components/views/DocsView.tsx       — REPLACE
src/components/views/TeamView.tsx       — REPLACE
src/components/views/OfficeView.tsx     — REPLACE
src/components/views/ProjectsView.tsx   — REPLACE (enhance)
src/components/NavSidebar.tsx           — EDIT (widen)

src/lib/markdown.ts                     — Simple markdown renderer utility
```

## Testing
After building, run `npm run build` to verify no TypeScript/build errors.
Then verify the dev server works: `npm run dev -- -p 4001` (use 4001 to avoid conflict with running instance).
