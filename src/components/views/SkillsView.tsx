'use client';

import { useState, useEffect, useMemo } from 'react';
import { Puzzle, Search, Tag, FileText, Loader2, ChevronRight, User, Folder } from 'lucide-react';

interface Skill {
  id: string;
  name: string;
  description: string;
  userInvocable: boolean;
  hasSkillMd: boolean;
  size: number;
  files: string[];
  category: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  'AI & Agents':     'bg-violet-500/20 text-violet-300 border-violet-500/30',
  'Content & Social':'bg-sky-500/20 text-sky-300 border-sky-500/30',
  'Marketing & CRO': 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  'Knowledge':       'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Dev & Design':    'bg-pink-500/20 text-pink-300 border-pink-500/30',
  'Media':           'bg-amber-500/20 text-amber-300 border-amber-500/30',
  'Utilities':       'bg-slate-500/20 text-slate-300 border-slate-500/30',
  'Other':           'bg-mc-bg-tertiary text-mc-text-secondary border-mc-border',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function SkillsView() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);

  useEffect(() => {
    fetch('/api/skills')
      .then(res => res.json())
      .then(data => {
        setSkills(data.skills || []);
        setCategories(data.categories || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return skills.filter(s => {
      const matchesSearch = !search
        || s.name.toLowerCase().includes(search.toLowerCase())
        || s.id.toLowerCase().includes(search.toLowerCase())
        || s.description.toLowerCase().includes(search.toLowerCase());
      const matchesCat = !selectedCategory || s.category === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [skills, search, selectedCategory]);

  const grouped = useMemo(() => {
    const map: Record<string, Skill[]> = {};
    for (const s of filtered) {
      if (!map[s.category]) map[s.category] = [];
      map[s.category].push(s);
    }
    return map;
  }, [filtered]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      {/* Left Panel */}
      <div className="flex flex-col w-80 flex-shrink-0 border-r border-mc-border overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-mc-border flex-shrink-0">
          <div className="flex items-center gap-2 mb-3">
            <Puzzle className="w-5 h-5 text-mc-accent" />
            <h2 className="text-base font-semibold text-mc-text">Skills</h2>
            <span className="text-xs text-mc-text-secondary ml-auto">{skills.length} total</span>
          </div>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-mc-text-secondary" />
            <input
              type="text"
              placeholder="Search skills..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-mc-bg border border-mc-border rounded-lg pl-9 pr-3 py-2 text-sm text-mc-text placeholder:text-mc-text-secondary focus:outline-none focus:border-mc-accent"
            />
          </div>
        </div>

        {/* Category filter chips */}
        <div className="px-3 py-2 flex flex-wrap gap-1.5 border-b border-mc-border flex-shrink-0">
          <button
            onClick={() => setSelectedCategory(null)}
            className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
              !selectedCategory
                ? 'bg-mc-accent/20 text-mc-accent border-mc-accent/40'
                : 'border-mc-border text-mc-text-secondary hover:text-mc-text'
            }`}
          >
            All
          </button>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat === selectedCategory ? null : cat)}
              className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                selectedCategory === cat
                  ? 'bg-mc-accent/20 text-mc-accent border-mc-accent/40'
                  : 'border-mc-border text-mc-text-secondary hover:text-mc-text'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Skill list */}
        <div className="flex-1 overflow-auto">
          {Object.keys(grouped).length === 0 ? (
            <div className="text-sm text-mc-text-secondary text-center py-8">
              No skills found
            </div>
          ) : (
            Object.entries(grouped).map(([category, catSkills]) => (
              <div key={category}>
                <div className="px-3 py-1.5 text-[10px] font-semibold text-mc-text-secondary uppercase tracking-wider sticky top-0 bg-mc-bg-secondary border-b border-mc-border z-10">
                  {category} ({catSkills.length})
                </div>
                {catSkills.map(skill => (
                  <button
                    key={skill.id}
                    onClick={() => setSelectedSkill(selectedSkill?.id === skill.id ? null : skill)}
                    className={`w-full text-left px-3 py-2.5 border-b border-mc-border/50 transition-colors flex items-start gap-2 ${
                      selectedSkill?.id === skill.id
                        ? 'bg-mc-accent/10 border-l-2 border-l-mc-accent pl-2.5'
                        : 'hover:bg-mc-bg-tertiary'
                    }`}
                  >
                    <Puzzle className="w-3.5 h-3.5 text-mc-accent mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm text-mc-text font-medium truncate">{skill.name}</span>
                        {skill.userInvocable && (
                          <span title="User invocable" className="text-[9px] px-1 py-0.5 rounded bg-mc-accent/20 text-mc-accent flex-shrink-0">
                            /cmd
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-mc-text-secondary truncate mt-0.5">{skill.id}</div>
                    </div>
                    <ChevronRight className="w-3 h-3 text-mc-text-secondary mt-0.5 flex-shrink-0" />
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Panel: Skill Detail */}
      <div className="flex-1 overflow-auto">
        {!selectedSkill ? (
          <div className="h-full flex flex-col items-center justify-center text-mc-text-secondary gap-3">
            <Puzzle className="w-12 h-12 opacity-20" />
            <div className="text-sm">Select a skill to view details</div>
            <div className="text-xs opacity-60">{skills.length} skills available from /Users/heomin/.openclaw/skills</div>
          </div>
        ) : (
          <div className="p-6">
            {/* Skill header */}
            <div className="flex items-start gap-4 mb-6">
              <div className="w-12 h-12 rounded-xl bg-mc-accent/20 flex items-center justify-center flex-shrink-0">
                <Puzzle className="w-6 h-6 text-mc-accent" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-xl font-bold text-mc-text">{selectedSkill.name}</h3>
                <div className="text-xs text-mc-text-secondary font-mono mt-0.5">{selectedSkill.id}</div>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border ${CATEGORY_COLORS[selectedSkill.category] || CATEGORY_COLORS['Other']}`}>
                    {selectedSkill.category}
                  </span>
                  {selectedSkill.userInvocable && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full border bg-mc-accent/20 text-mc-accent border-mc-accent/30 flex items-center gap-1">
                      <User className="w-2.5 h-2.5" />
                      User Invocable
                    </span>
                  )}
                  {selectedSkill.hasSkillMd && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full border bg-mc-bg-tertiary text-mc-text-secondary border-mc-border flex items-center gap-1">
                      <FileText className="w-2.5 h-2.5" />
                      {formatBytes(selectedSkill.size)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Description */}
            {selectedSkill.description && (
              <div className="mb-6 p-4 rounded-lg bg-mc-bg-secondary border border-mc-border">
                <div className="text-xs font-semibold text-mc-text-secondary uppercase tracking-wider mb-2">Description</div>
                <p className="text-sm text-mc-text leading-relaxed">{selectedSkill.description}</p>
              </div>
            )}

            {/* Usage */}
            <div className="mb-6 p-4 rounded-lg bg-mc-bg-secondary border border-mc-border">
              <div className="text-xs font-semibold text-mc-text-secondary uppercase tracking-wider mb-2">Usage</div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-mc-text-secondary w-28">Skill path</span>
                  <code className="text-xs font-mono text-mc-accent bg-mc-bg px-2 py-1 rounded truncate">
                    ~/.openclaw/skills/{selectedSkill.id}/
                  </code>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-mc-text-secondary w-28">SKILL.md</span>
                  <code className="text-xs font-mono text-mc-accent bg-mc-bg px-2 py-1 rounded">
                    ~/.openclaw/skills/{selectedSkill.id}/SKILL.md
                  </code>
                </div>
                {selectedSkill.userInvocable && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-mc-text-secondary w-28">Trigger</span>
                    <code className="text-xs font-mono text-mc-accent bg-mc-bg px-2 py-1 rounded">
                      /{selectedSkill.id.replace(/-/g, '')} or mention in chat
                    </code>
                  </div>
                )}
              </div>
            </div>

            {/* Extra files */}
            {selectedSkill.files.length > 0 && (
              <div className="p-4 rounded-lg bg-mc-bg-secondary border border-mc-border">
                <div className="text-xs font-semibold text-mc-text-secondary uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5" />
                  Additional Files ({selectedSkill.files.length})
                </div>
                <div className="space-y-1">
                  {selectedSkill.files.map(f => (
                    <div key={f} className="flex items-center gap-2 text-xs text-mc-text-secondary">
                      <FileText className="w-3 h-3 flex-shrink-0" />
                      <span className="font-mono">{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
