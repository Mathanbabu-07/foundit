const normalizeText = (value) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

const dedupeList = (values) => {
  if (!Array.isArray(values)) return [];
  const seen = new Set();
  const result = [];

  for (const raw of values) {
    const cleaned = normalizeText(raw);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result;
};

/**
 * Build concise, standardized text for semantic embeddings.
 * Deliberately excludes LOST/FOUND labels, contact info, user details,
 * and private found-item identifying details (ItemSecret).
 */
export const buildItemEmbeddingText = (item) => {
  if (!item || typeof item !== 'object') {
    return '';
  }

  const sections = [];
  const seenPhrases = new Set();

  const addLine = (label, value) => {
    const cleaned = normalizeText(value);
    if (!cleaned) return;
    const dedupeKey = cleaned.toLowerCase();
    if (seenPhrases.has(dedupeKey)) return;
    seenPhrases.add(dedupeKey);
    sections.push(`${label}: ${cleaned}.`);
  };

  addLine('Title', item.title);
  addLine('User description', item.description);
  addLine('Category', item.category);

  const ai = item.aiAttributes;
  if (ai && typeof ai === 'object') {
    addLine('AI item type', ai.itemType);

    const aiCategory = normalizeText(ai.category);
    if (
      aiCategory &&
      aiCategory.toLowerCase() !== normalizeText(item.category).toLowerCase()
    ) {
      addLine('AI category', aiCategory);
    }

    const colors = dedupeList(ai.color);
    if (colors.length > 0) {
      addLine('AI color', colors.join(', '));
    }

    if (ai.brand) {
      addLine('Brand', ai.brand);
    }

    const marks = dedupeList(ai.specialMarks);
    if (marks.length > 0) {
      addLine('AI special marks', marks.join(', '));
    }

    addLine('AI description', ai.description);
  }

  return sections.join('\n').trim();
};
