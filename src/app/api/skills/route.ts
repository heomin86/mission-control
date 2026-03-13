import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const SKILLS_PATH = '/Users/heomin/.openclaw/skills';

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

function inferCategory(id: string, name: string): string {
  const combined = `${id} ${name}`.toLowerCase();
  if (combined.includes('obsidian') || combined.includes('note') || combined.includes('memory')) return 'Knowledge';
  if (combined.includes('x-') || combined.includes('twitter') || combined.includes('social') || combined.includes('youtube') || combined.includes('xai') || combined.includes('grok') || combined.includes('content')) return 'Content & Social';
  if (combined.includes('seo') || combined.includes('marketing') || combined.includes('copy') || combined.includes('landing') || combined.includes('cro') || combined.includes('email') || combined.includes('ad') || combined.includes('launch') || combined.includes('competitor') || combined.includes('referral') || combined.includes('pricing') || combined.includes('popup') || combined.includes('signup') || combined.includes('paywall') || combined.includes('form-') || combined.includes('page-')) return 'Marketing & CRO';
  if (combined.includes('skill') || combined.includes('agent') || combined.includes('claude') || combined.includes('opencode') || combined.includes('openclaw') || combined.includes('dexter') || combined.includes('gemini') || combined.includes('mcporter') || combined.includes('oracle') || combined.includes('cerebra') || combined.includes('ask')) return 'AI & Agents';
  if (combined.includes('code') || combined.includes('frontend') || combined.includes('design') || combined.includes('agentation') || combined.includes('brutalist') || combined.includes('neo-')) return 'Dev & Design';
  if (combined.includes('audio') || combined.includes('video') || combined.includes('whisper') || combined.includes('suno') || combined.includes('tts') || combined.includes('frame')) return 'Media';
  if (combined.includes('file') || combined.includes('clipping') || combined.includes('weather') || combined.includes('health') || combined.includes('blog') || combined.includes('himalaya') || combined.includes('gog') || combined.includes('tmux') || combined.includes('peekaboo') || combined.includes('warp')) return 'Utilities';
  return 'Other';
}

function parseSkillMd(content: string): { name: string; description: string; userInvocable: boolean } {
  let name = '';
  let description = '';
  let userInvocable = false;

  // Check frontmatter
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (frontmatterMatch) {
    const fm = frontmatterMatch[1];
    const invocableMatch = fm.match(/user-invocable:\s*true/i);
    if (invocableMatch) userInvocable = true;
    const descMatch = fm.match(/description:\s*(.+)/);
    if (descMatch) description = descMatch[1].trim();
  }

  // Extract title from first # heading
  const headingMatch = content.match(/^# (.+)/m);
  if (headingMatch) name = headingMatch[1].trim();

  // Extract first paragraph as description if not found in frontmatter
  if (!description) {
    const afterHeading = content.replace(/^---[\s\S]*?---\n/, '').replace(/^# .+\n/, '');
    const firstPara = afterHeading.split('\n\n').find(p => p.trim() && !p.startsWith('#') && !p.startsWith('```') && !p.startsWith('|'));
    if (firstPara) {
      description = firstPara.replace(/\n/g, ' ').trim().slice(0, 200);
      if (description.length === 200) description += '...';
    }
  }

  return { name, description, userInvocable };
}

export async function GET() {
  try {
    if (!fs.existsSync(SKILLS_PATH)) {
      return NextResponse.json({ skills: [], categories: [] });
    }

    const entries = fs.readdirSync(SKILLS_PATH, { withFileTypes: true });
    const skills: Skill[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith('_disabled_')) continue;

      const skillDir = path.join(SKILLS_PATH, entry.name);
      const skillMdPath = path.join(skillDir, 'SKILL.md');
      const hasSkillMd = fs.existsSync(skillMdPath);

      let name = entry.name;
      let description = '';
      let userInvocable = false;
      let size = 0;

      if (hasSkillMd) {
        const content = fs.readFileSync(skillMdPath, 'utf-8');
        size = Buffer.byteLength(content, 'utf-8');
        const parsed = parseSkillMd(content);
        if (parsed.name) name = parsed.name;
        description = parsed.description;
        userInvocable = parsed.userInvocable;
      }

      const files = fs.readdirSync(skillDir).filter(f => f !== 'SKILL.md');

      skills.push({
        id: entry.name,
        name,
        description,
        userInvocable,
        hasSkillMd,
        size,
        files,
        category: inferCategory(entry.name, name),
      });
    }

    // Sort: by category then name
    skills.sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      return a.name.localeCompare(b.name);
    });

    const categoriesSet = new Set(skills.map(s => s.category));
    const categories = Array.from(categoriesSet);

    return NextResponse.json({ skills, categories, total: skills.length });
  } catch (error) {
    console.error('[Skills API] Error:', error);
    return NextResponse.json({ error: 'Failed to load skills' }, { status: 500 });
  }
}
