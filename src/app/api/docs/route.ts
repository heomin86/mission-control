import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import os from 'os';

interface DocFile {
  name: string;
  path: string;
  category: 'workspace' | 'project' | 'config';
  size: number;
  modified: string;
  preview: string;
}

function scanDir(dirPath: string, category: DocFile['category'], maxDepth: number = 1, currentDepth: number = 0): DocFile[] {
  const docs: DocFile[] = [];
  if (!fs.existsSync(dirPath) || currentDepth > maxDepth) return docs;

  try {
    const entries = fs.readdirSync(dirPath);
    for (const entry of entries) {
      if (entry === 'node_modules' || entry === '.git' || entry === 'memory') continue;

      const fullPath = path.join(dirPath, entry);
      try {
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory() && currentDepth < maxDepth) {
          docs.push(...scanDir(fullPath, category, maxDepth, currentDepth + 1));
        } else if (stat.isFile() && entry.endsWith('.md')) {
          const content = fs.readFileSync(fullPath, 'utf-8');
          docs.push({
            name: entry,
            path: fullPath,
            category,
            size: stat.size,
            modified: stat.mtime.toISOString(),
            preview: content.slice(0, 200).replace(/\n/g, ' '),
          });
        }
      } catch {
        // Skip files we can't access
      }
    }
  } catch {
    // Skip directories we can't read
  }

  return docs;
}

// GET /api/docs - List all docs
export async function GET() {
  try {
    const docs: DocFile[] = [];

    // Scan workspace (excluding memory/)
    const workspaceDir = path.join(os.homedir(), '.openclaw', 'workspace');
    docs.push(...scanDir(workspaceDir, 'workspace', 2));

    // Scan ~/Developer/ top-level directories for README.md, CLAUDE.md
    const devDir = path.join(os.homedir(), 'Developer');
    if (fs.existsSync(devDir)) {
      try {
        const projects = fs.readdirSync(devDir);
        for (const project of projects) {
          const projectPath = path.join(devDir, project);
          try {
            const stat = fs.statSync(projectPath);
            if (!stat.isDirectory()) continue;

            for (const docName of ['README.md', 'CLAUDE.md']) {
              const docPath = path.join(projectPath, docName);
              if (fs.existsSync(docPath)) {
                try {
                  const docStat = fs.statSync(docPath);
                  const content = fs.readFileSync(docPath, 'utf-8');
                  docs.push({
                    name: `${project}/${docName}`,
                    path: docPath,
                    category: 'project',
                    size: docStat.size,
                    modified: docStat.mtime.toISOString(),
                    preview: content.slice(0, 200).replace(/\n/g, ' '),
                  });
                } catch {
                  // Skip unreadable files
                }
              }
            }
          } catch {
            // Skip inaccessible directories
          }
        }
      } catch {
        // Developer dir not readable
      }
    }

    // Sort by modified date (newest first)
    docs.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());

    return NextResponse.json({ docs });
  } catch (error) {
    console.error('Failed to list docs:', error);
    return NextResponse.json({ error: 'Failed to list docs' }, { status: 500 });
  }
}
