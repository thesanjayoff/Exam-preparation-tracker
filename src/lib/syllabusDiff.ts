import type { SyllabusNode, SyllabusVersion, TopicProgress } from '../types/domain';

export interface DiffItem {
  kind: 'added' | 'removed' | 'moved' | 'unchanged';
  node: SyllabusNode;
  previousNode?: SyllabusNode;
  matchedTopicId?: string;
}

export interface SyllabusDiffReport {
  fromVersion: string;
  toVersion: string;
  added: DiffItem[];
  removed: DiffItem[];
  moved: DiffItem[];
  unchanged: DiffItem[];
  carriedOverProgressCount: number;
}

function normalizeTitle(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes diff between two syllabus versions and carries over user TopicProgress
 * wherever topics match by stable ID or normalized bilingual title.
 */
export function diffSyllabusVersions(
  prev: SyllabusVersion,
  next: SyllabusVersion,
  existingProgress: Record<string, TopicProgress>
): { report: SyllabusDiffReport; migratedProgress: Record<string, TopicProgress> } {
  const prevById = new Map<string, SyllabusNode>();
  const prevByNormTitle = new Map<string, SyllabusNode>();
  for (const n of prev.nodes) {
    prevById.set(n.id, n);
    prevByNormTitle.set(normalizeTitle(n.title.en), n);
  }

  const nextMatchedPrevIds = new Set<string>();
  const added: DiffItem[] = [];
  const moved: DiffItem[] = [];
  const unchanged: DiffItem[] = [];
  const migratedProgress: Record<string, TopicProgress> = { ...existingProgress };
  let carriedOverProgressCount = 0;

  for (const nextNode of next.nodes) {
    const prevNode =
      prevById.get(nextNode.id) ?? prevByNormTitle.get(normalizeTitle(nextNode.title.en));

    if (!prevNode) {
      added.push({ kind: 'added', node: nextNode });
      continue;
    }

    nextMatchedPrevIds.add(prevNode.id);

    // Carry over progress if matched by title with a new ID
    const prevProg = existingProgress[prevNode.id];
    if (prevProg && !migratedProgress[nextNode.id]) {
      migratedProgress[nextNode.id] = {
        ...prevProg,
        topicId: nextNode.id,
      };
      carriedOverProgressCount++;
    } else if (prevProg && prevNode.id === nextNode.id) {
      carriedOverProgressCount++;
    }

    const parentChanged = prevNode.parentId !== nextNode.parentId;
    const orderChanged = prevNode.order !== nextNode.order;
    if (parentChanged || orderChanged) {
      moved.push({
        kind: 'moved',
        node: nextNode,
        previousNode: prevNode,
        matchedTopicId: prevNode.id,
      });
    } else {
      unchanged.push({
        kind: 'unchanged',
        node: nextNode,
        previousNode: prevNode,
        matchedTopicId: prevNode.id,
      });
    }
  }

  const removed: DiffItem[] = [];
  for (const prevNode of prev.nodes) {
    if (!nextMatchedPrevIds.has(prevNode.id)) {
      removed.push({ kind: 'removed', node: prevNode });
    }
  }

  return {
    report: {
      fromVersion: prev.versionLabel,
      toVersion: next.versionLabel,
      added,
      removed,
      moved,
      unchanged,
      carriedOverProgressCount,
    },
    migratedProgress,
  };
}
