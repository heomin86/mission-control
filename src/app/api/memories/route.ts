import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import os from 'os';

const MEMORY_DIR = path.join(os.homedir(), '.openclaw', 'workspace', 'memory');

interface MemoryFile {
  name: string;
  date: string;
  size: number;
  preview: string;
}

// GET /api/memories - List memory files
export async function GET() {
  try {
    const files: MemoryFile[] = [];

    if (fs.existsSync(MEMORY_DIR)) {
      const entries = fs.readdirSync(MEMORY_DIR);
      for (const entry of entries) {
        const filePath = path.join(MEMORY_DIR, entry);
        try {
          const stat = fs.statSync(filePath);
          if (!stat.isFile()) continue;

          const content = fs.readFileSync(filePath, 'utf-8');
          const preview = content.slice(0, 200).replace(/\n/g, ' ');

          // Try to extract date from filename (e.g., 2024-01-15.md or daily-2024-01-15.md)
          const dateMatch = entry.match(/(\d{4}-\d{2}-\d{2})/);
          const date = dateMatch ? dateMatch[1] : stat.mtime.toISOString().split('T')[0];

          files.push({
            name: entry,
            date,
            size: stat.size,
            preview,
          });
        } catch {
          // Skip files we can't read
        }
      }
    }

    // Sort newest first
    files.sort((a, b) => b.date.localeCompare(a.date));

    // Check for long-term memory
    const longTermPath = path.join(os.homedir(), '.openclaw', 'workspace', 'MEMORY.md');
    let longTermMemory: { exists: boolean; size: number; preview: string } = {
      exists: false,
      size: 0,
      preview: '',
    };

    if (fs.existsSync(longTermPath)) {
      const stat = fs.statSync(longTermPath);
      const content = fs.readFileSync(longTermPath, 'utf-8');
      longTermMemory = {
        exists: true,
        size: stat.size,
        preview: content.slice(0, 300).replace(/\n/g, ' '),
      };
    }

    return NextResponse.json({ files, longTermMemory });
  } catch (error) {
    console.error('Failed to list memories:', error);
    return NextResponse.json({ error: 'Failed to list memories' }, { status: 500 });
  }
}
