import DOMPurify from 'dompurify';
import type { StudyNote } from '../types/domain';

export function renderSafeMarkdownHtml(markdown: string): string {
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = escaped
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n{2,}/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');

  return DOMPurify.sanitize(html);
}

/**
 * Imports Notion-exported Markdown or CSV notes safely.
 */
export function parseNotionOrMarkdownImport(
  filename: string,
  content: string,
  examId: string,
  defaultTopicId: string
): StudyNote[] {
  const today = new Date().toISOString().slice(0, 10);
  if (filename.toLowerCase().endsWith('.csv')) {
    const lines = content.split(/\r?\n/).filter(Boolean);
    return lines.slice(1).map((line, i) => {
      const [title = `Imported Note ${i + 1}`, body = '', tags = ''] = line.split(',');
      return {
        id: `note-imp-${Date.now()}-${i}`,
        examId,
        topicId: defaultTopicId,
        title: title.replace(/^"|"$/g, '').trim(),
        markdown: body.replace(/^"|"$/g, '').trim(),
        tags: tags.split(/[;\s]+/).filter(Boolean),
        updatedAt: today,
      };
    });
  }

  const cleanTitle = filename.replace(/\.(md|markdown|txt)$/i, '').trim() || 'Imported Note';
  return [
    {
      id: `note-md-${Date.now()}`,
      examId,
      topicId: defaultTopicId,
      title: cleanTitle,
      markdown: content.slice(0, 200000),
      tags: ['imported'],
      updatedAt: today,
    },
  ];
}
