'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Brain, Search, FileText, Loader2, HardDrive } from 'lucide-react';
import { renderMarkdown } from '@/lib/markdown';
import { useSocket } from '@/hooks/useSocket';

interface MemoryFile {
  name: string;
  date: string;
  size: number;
  preview: string;
}

interface LongTermMemory {
  exists: boolean;
  size: number;
  preview: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MemoriesView() {
  const [files, setFiles] = useState<MemoryFile[]>([]);
  const [longTermMemory, setLongTermMemory] = useState<LongTermMemory>({ exists: false, size: 0, preview: '' });
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState(false);
  const [search, setSearch] = useState('');
  const [newFileBadge, setNewFileBadge] = useState(false);
  const socket = useSocket();

  const fetchMemories = useCallback(async () => {
    try {
      const res = await fetch('/api/memories');
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files);
        setLongTermMemory(data.longTermMemory);
      }
    } catch (err) {
      console.error('Failed to fetch memories:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchMemories(); }, [fetchMemories]);

  // Socket.io real-time file change detection
  useEffect(() => {
    if (!socket) return;

    const handleChange = ({ type, path }: { type: string; path: string }) => {
      if (type === 'add') {
        setNewFileBadge(true);
        fetchMemories();
      }
      if (type === 'change' && selectedFile && path.includes(selectedFile)) {
        loadFileContent(selectedFile);
      }
      if (type === 'unlink') {
        fetchMemories();
      }
    };

    socket.on('memories:change', handleChange);
    return () => { socket.off('memories:change', handleChange); };
  }, [socket, selectedFile, fetchMemories]);

  const loadFileContent = useCallback(async (filename: string) => {
    setLoadingContent(true);
    try {
      const res = await fetch(`/api/memories/${encodeURIComponent(filename)}`);
      if (res.ok) {
        const data = await res.json();
        setFileContent(data.content);
      }
    } catch (err) {
      console.error('Failed to load file:', err);
      setFileContent('Failed to load file content.');
    } finally {
      setLoadingContent(false);
    }
  }, []);

  const loadFile = useCallback(async (filename: string) => {
    setSelectedFile(filename);
    setLoadingContent(true);
    try {
      const res = await fetch(`/api/memories/${encodeURIComponent(filename)}`);
      if (res.ok) {
        const data = await res.json();
        setFileContent(data.content);
      }
    } catch (err) {
      console.error('Failed to load file:', err);
      setFileContent('Failed to load file content.');
    } finally {
      setLoadingContent(false);
    }
  }, []);

  const filteredFiles = useMemo(() => {
    if (!search) return files;
    const q = search.toLowerCase();
    return files.filter(
      (f) => f.name.toLowerCase().includes(q) || f.preview.toLowerCase().includes(q)
    );
  }, [files, search]);

  const today = new Date().toISOString().split('T')[0];

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-mc-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden p-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <Brain className="w-6 h-6 text-mc-accent" />
        <h2 className="text-xl font-semibold text-mc-text">Memories</h2>
        <span className="text-xs text-mc-text-secondary">{files.length} files</span>
      </div>

      {/* Long-term Memory Card */}
      {longTermMemory.exists && (
        <button
          onClick={() => loadFile('MEMORY.md')}
          className={`
            mb-4 p-3 rounded-lg border transition-colors text-left w-full
            ${selectedFile === 'MEMORY.md'
              ? 'border-mc-accent bg-mc-accent/10'
              : 'border-mc-border bg-mc-bg-secondary hover:border-mc-accent/50'
            }
          `}
        >
          <div className="flex items-center gap-2 mb-1">
            <HardDrive className="w-4 h-4 text-mc-accent-purple" />
            <span className="text-sm font-medium text-mc-text">Long-term Memory</span>
            <span className="text-xs text-mc-text-secondary ml-auto">{formatBytes(longTermMemory.size)}</span>
          </div>
          <p className="text-xs text-mc-text-secondary truncate">{longTermMemory.preview}</p>
        </button>
      )}

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-mc-text-secondary" />
        <input
          type="text"
          placeholder="Search memories..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-mc-bg-secondary border border-mc-border rounded-lg pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-mc-accent"
        />
      </div>

      {/* Main content area */}
      <div className="flex-1 flex gap-4 overflow-hidden">
        {/* File list sidebar */}
        <div className="w-56 flex-shrink-0 overflow-auto space-y-1">
          {filteredFiles.length === 0 ? (
            <p className="text-sm text-mc-text-secondary p-2">No memories found</p>
          ) : (
            filteredFiles.map((file) => {
              const isToday = file.date === today;
              const isSelected = selectedFile === file.name;
              return (
                <button
                  key={file.name}
                  onClick={() => loadFile(file.name)}
                  className={`
                    w-full text-left p-2.5 rounded-md transition-colors
                    ${isSelected
                      ? 'bg-mc-accent/20 border border-mc-accent/50'
                      : 'hover:bg-mc-bg-tertiary border border-transparent'
                    }
                  `}
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-mc-text-secondary flex-shrink-0" />
                    <span className="text-xs font-medium text-mc-text truncate">{file.date}</span>
                    {isToday && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-mc-accent/20 text-mc-accent">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-mc-text-secondary mt-0.5 ml-5.5">
                    {formatBytes(file.size)}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Content area */}
        <div className="flex-1 border border-mc-border rounded-lg bg-mc-bg-secondary overflow-auto">
          {!selectedFile ? (
            <div className="flex items-center justify-center h-full text-mc-text-secondary text-sm">
              Select a memory to view
            </div>
          ) : loadingContent ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-5 h-5 text-mc-accent animate-spin" />
            </div>
          ) : (
            <div
              className="p-6 prose-dark"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(fileContent) }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
