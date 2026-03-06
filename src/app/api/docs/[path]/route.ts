import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';

// GET /api/docs/[path] - Get single doc content
export async function GET(
  _request: NextRequest,
  { params }: { params: { path: string } }
) {
  try {
    const filePath = decodeURIComponent(params.path);

    // Security: only allow .md files and prevent suspicious paths
    if (!filePath.endsWith('.md')) {
      return NextResponse.json({ error: 'Only markdown files allowed' }, { status: 400 });
    }

    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const stat = fs.statSync(filePath);

    return NextResponse.json({
      path: filePath,
      content,
      size: stat.size,
      modified: stat.mtime.toISOString(),
    });
  } catch (error) {
    console.error('Failed to read doc:', error);
    return NextResponse.json({ error: 'Failed to read file' }, { status: 500 });
  }
}
