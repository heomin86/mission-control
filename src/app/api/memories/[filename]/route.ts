import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import os from 'os';

const MEMORY_DIR = path.join(os.homedir(), '.openclaw', 'workspace', 'memory');

// GET /api/memories/[filename] - Get single memory file content
export async function GET(
  _request: NextRequest,
  { params }: { params: { filename: string } }
) {
  try {
    const filename = decodeURIComponent(params.filename);

    // Prevent path traversal
    if (filename.includes('..') || filename.includes('/')) {
      return NextResponse.json({ error: 'Invalid filename' }, { status: 400 });
    }

    // Handle MEMORY.md specially
    const filePath = filename === 'MEMORY.md'
      ? path.join(os.homedir(), '.openclaw', 'workspace', 'MEMORY.md')
      : path.join(MEMORY_DIR, filename);

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const stat = fs.statSync(filePath);

    return NextResponse.json({
      name: filename,
      content,
      size: stat.size,
      modified: stat.mtime.toISOString(),
    });
  } catch (error) {
    console.error('Failed to read memory file:', error);
    return NextResponse.json({ error: 'Failed to read file' }, { status: 500 });
  }
}
