'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { FileText, Search, ArrowLeft, Loader2, FolderOpen, Code, Settings } from 'lucide-react';
import { renderMarkdown } from '@/lib/markdown';
import { useSocket } from '@/hooks/useSocket';

interface DocFile {
  name: string;
  path: string;
  category: 'workspace' | 'project' | 'config';
  size: number;
  modified: string;
  preview: string;
}

type CategoryFilter = 'all' | 'workspace' | 'project';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(isoStr: string): string {
  const d = new Date(isoStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getCategoryIcon(cat: string) {
  switch (cat) {
    case 'workspace': return FolderOpen;
    case 'project': return Code;
    default: return Settings;
  }
}

function getCategoryBadgeClass(cat: string): string {
  switch (cat) {
    case 'workspace': return 'bg-mc-accent/20 text-mc-accent';
    case 'project': return 'bg-mc-accent-green/20 text-mc-accent-green';
    default: return 'bg-mc-accent-purple/20 text-mc-accent-purple';
  }
}

export function DocsView() {
  const [docs, setDocs] = useState<DocFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [viewingDoc, setViewingDoc] = useState<DocFile | null>(null);
  const [docContent, setDocContent] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState(false);

  const socket = useSocket();

  const fetchDocs = useCallback(async () => {
    try {
      const res = await fetch('/api/docs');
      if (res.ok) {
        const data = await res.json();
        setDocs(data.docs);
      }
    } catch (err) {
      console.error('Failed to fetch docs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDocs(); }, [fetchDocs]);

  // Socket.io real-time docs change detection
  useEffect(() => {
    if (!socket) return;

    const handleChange = ({ event }: { event: string; path: string }) => {
      if (event === 'add' || event === 'unlink') {
        fetchDocs();
      }
    };

    socket.on('docs:change', handleChange);
    return () => { socket.off('docs:change', handleChange); };
  }, [socket, fetchDocs]);

  const openDoc = useCallback(async (doc: DocFile) => {
    setViewingDoc(doc);
    setLoadingContent(true);
    try {
      const res = await fetch(`/api/docs/${encodeURIComponent(doc.path)}`);
      if (res.ok) {
        const data = await res.json();
        setDocContent(data.content);
      }
    } catch (err) {
      console.error('Failed to load doc:', err);
      setDocContent('Failed to load document.');
    } finally {
      setLoadingContent(false);
    }
  }, []);

  const filteredDocs = useMemo(() => {
    let result = docs;
    if (category !== 'all') {
      result = result.filter((d) => d.category === category);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (d) => d.name.toLowerCase().includes(q) || d.preview.toLowerCase().includes(q)
      );
    }
    return result;
  }, [docs, category, search]);

  const categories: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'workspace', label: 'Workspace' },
    { id: 'project', label: 'Projects' },
  ];

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
      </div>
    );
  }

  // Document viewer
  if (viewingDoc) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden p-6">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => { setViewingDoc(null); setDocContent(''); }}
            className="flex items-center gap-1.5 text-sm text-mc-text-secondary hover:text-mc-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-mc-border">/</span>
          <FileText className="w-4 h-4 text-mc-accent" />
          <span className="text-sm font-medium text-mc-text">{viewingDoc.name}</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full ${getCategoryBadgeClass(viewingDoc.category)}`}>
            {viewingDoc.category}
          </span>
        </div>
        <div className="flex-1 border border-mc-border rounded-lg bg-mc-bg-secondary overflow-auto">
          {loadingContent ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-5 h-5 text-mc-accent animate-spin" />
            </div>
          ) : (
            <div
              className="p-6 prose-dark"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(docContent) }}
            />
          )}
        </div>
      </div>
    );
  }

  // Grid view
  return (
    <div className="flex-1 flex flex-col overflow-hidden p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <FileText className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Docs</h2>
        <span className="text-xs text-mc-text-secondary">{docs.length} documents</span>
      </div>

      {/* Search + filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-mc-text-secondary" />
          <input
            type="text"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-mc-bg-secondary border border-mc-border rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-mc-accent"
          />
        </div>
        <div className="flex rounded-lg border border-mc-border overflow-hidden">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`
                px-3 py-2 text-xs font-medium transition-colors
                ${category === cat.id
                  ? 'bg-mc-accent/20 text-mc-accent'
                  : 'bg-mc-bg-secondary text-mc-text-secondary hover:text-mc-text'
                }
              `}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Document grid */}
      <div className="flex-1 overflow-auto">
        {filteredDocs.length === 0 ? (
          <div className="flex items-center justify-center h-full text-sm text-mc-text-secondary">
            No documents found
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredDocs.map((doc) => {
              const Icon = getCategoryIcon(doc.category);
              return (
                <button
                  key={doc.path}
                  onClick={() => openDoc(doc)}
                  className="text-left p-4 rounded-lg border border-mc-border bg-mc-bg-secondary hover:border-mc-accent/50 transition-colors"
                >
                  <div className="flex items-start gap-3 mb-2">
                    <Icon className="w-5 h-5 text-mc-text-secondary flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-mc-text truncate">{doc.name}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${getCategoryBadgeClass(doc.category)}`}>
                          {doc.category}
                        </span>
                        <span className="text-[10px] text-mc-text-secondary">{formatBytes(doc.size)}</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-mc-text-secondary line-clamp-2 mb-2">{doc.preview}</p>
                  <div className="text-[10px] text-mc-text-secondary">
                    Modified {formatDate(doc.modified)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
