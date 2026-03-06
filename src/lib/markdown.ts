// Simple markdown-to-HTML renderer using regex replacements
// No external dependencies

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderMarkdown(text: string): string {
  if (!text) return '';

  // Split into lines for block-level processing
  const lines = text.split('\n');
  const result: string[] = [];
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  let codeBlockLang = '';
  let inList = false;
  let listItems: string[] = [];

  function flushList() {
    if (inList && listItems.length > 0) {
      result.push('<ul class="md-list">' + listItems.join('') + '</ul>');
      listItems = [];
      inList = false;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code block toggle
    if (line.trimStart().startsWith('```')) {
      if (!inCodeBlock) {
        flushList();
        inCodeBlock = true;
        codeBlockLang = line.trimStart().slice(3).trim();
        codeBlockContent = [];
      } else {
        result.push(
          `<pre class="md-code-block"><code${codeBlockLang ? ` class="language-${escapeHtml(codeBlockLang)}"` : ''}>` +
          escapeHtml(codeBlockContent.join('\n')) +
          '</code></pre>'
        );
        inCodeBlock = false;
        codeBlockLang = '';
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // Empty line
    if (line.trim() === '') {
      flushList();
      continue;
    }

    // Headers
    const headerMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headerMatch) {
      flushList();
      const level = headerMatch[1].length;
      result.push(`<h${level} class="md-h${level}">${renderInline(headerMatch[2])}</h${level}>`);
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('> ')) {
      flushList();
      const quoteContent = line.replace(/^>\s?/, '');
      result.push(`<blockquote class="md-blockquote">${renderInline(quoteContent)}</blockquote>`);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      flushList();
      result.push('<hr class="md-hr" />');
      continue;
    }

    // Unordered list item
    const ulMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
    if (ulMatch) {
      inList = true;
      listItems.push(`<li>${renderInline(ulMatch[2])}</li>`);
      continue;
    }

    // Ordered list item
    const olMatch = line.match(/^(\s*)\d+\.\s+(.+)$/);
    if (olMatch) {
      if (!inList) {
        inList = true;
      }
      listItems.push(`<li>${renderInline(olMatch[2])}</li>`);
      continue;
    }

    // Paragraph
    flushList();
    result.push(`<p class="md-p">${renderInline(line)}</p>`);
  }

  // Close any open code block
  if (inCodeBlock && codeBlockContent.length > 0) {
    result.push(
      `<pre class="md-code-block"><code>` +
      escapeHtml(codeBlockContent.join('\n')) +
      '</code></pre>'
    );
  }

  flushList();

  return result.join('\n');
}

function renderInline(text: string): string {
  let result = escapeHtml(text);

  // Inline code (must come before bold/italic to avoid conflicts)
  result = result.replace(/`([^`]+)`/g, '<code class="md-inline-code">$1</code>');

  // Bold + italic
  result = result.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');

  // Bold
  result = result.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/__(.+?)__/g, '<strong>$1</strong>');

  // Italic
  result = result.replace(/\*(.+?)\*/g, '<em>$1</em>');
  result = result.replace(/_(.+?)_/g, '<em>$1</em>');

  // Strikethrough
  result = result.replace(/~~(.+?)~~/g, '<del>$1</del>');

  // Links
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="md-link">$1</a>');

  return result;
}
