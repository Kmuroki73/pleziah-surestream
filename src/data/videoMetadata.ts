export type VideoCategory = 'shorts' | 'toys' | 'models' | 'stories';

const titles: Record<VideoCategory, string[]> = {
  shorts: [
    'After Dark Chemistry · 18+ Short',
    'Late-Night Vibes · Pleziah XXXShorts',
    'A Little After Dark · Adult Short',
    'The Midnight Edit · 18+',
    'Unfiltered After-Hours · Pleziah',
    'Your Next After-Dark Watch · 18+',
    'The Pleziah Night Feed · Adult Short',
    'A Different Kind of Chemistry · 18+'
  ],
  toys: [
    'Adult Wellness Spotlight · 18+',
    'The Intimate Wellness Edit',
    'Couples’ Wellness Discovery · 18+',
    'Pleasure & Wellness Guide',
    'Explore the Adult Wellness Collection',
    'The Private Shop Edit · 18+'
  ],
  models: [
    'Meet the Pleziah Creator · 18+',
    'Creator Spotlight · After Dark',
    'Discover a Pleziah Personality',
    'The Creator Edit · 18+'
  ],
  stories: [
    'After-Hours Story · 18+',
    'The Midnight Story Edit',
    'Pleziah After Dark · Short Story',
    'A Story for the Night · 18+'
  ]
};

const categoryTags: Record<VideoCategory, string[]> = {
  shorts: ['pleziah', 'xxxshorts', 'adultshorts', '18plus', 'afterdark', 'horny', 'sex'],
  toys: ['pleziah', 'adulttoys', 'sexualwellness', 'coupleswellness', '18plus'],
  models: ['pleziah', 'adultcreators', 'creatorprofiles', 'afterdark', '18plus'],
  stories: ['pleziah', 'adultstories', 'afterdark', '18plus']
};

function hash(value: string): number {
  let result = 2166136261;
  for (const char of value) {
    result ^= char.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function cleanTitle(value: string): string {
  return value.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function isOpaqueFilename(value: string): boolean {
  const cleaned = cleanTitle(value);
  return !cleaned ||
    /^(?:vid|video)\s*[\d\s]+$/i.test(cleaned) ||
    /^\d+(?:\s*\(?\d+\)?)?$/.test(cleaned) ||
    /^[a-f0-9]{5,}$/i.test(cleaned) ||
    /^(?:pleziah short|partner video|short video|video)$/i.test(cleaned);
}

function titleCase(value: string): string {
  return value.replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

/** Improves titles and captions without changing the underlying video object key. */
export function buildVideoMetadata(
  id: string,
  rawTitle: string | undefined,
  rawDescription: string | undefined,
  rawTags: string[] | undefined,
  category: VideoCategory = 'shorts'
): { title: string; description: string; tags: string[] } {
  const safeCategory = category in titles ? category : 'shorts';
  const sourceTitle = cleanTitle(String(rawTitle || ''));
  const generated = titles[safeCategory][hash(id || sourceTitle) % titles[safeCategory].length];
  const title = isOpaqueFilename(sourceTitle) ? generated : titleCase(sourceTitle);
  const defaultDescription = safeCategory === 'toys'
    ? 'Explore adult toys and sexual-wellness discoveries for consenting adults 18+. Browse the Pleziah private-shop video collection.'
    : safeCategory === 'models'
      ? 'Discover Pleziah adult creators and creator profiles. Explore interests, find a compatible connection and keep consent at the centre.'
      : safeCategory === 'stories'
        ? 'Explore Pleziah after-dark stories for adults 18+. Browse the collection and discover stories that match your interests.'
        : 'Discover Pleziah XXXShorts: an 18+ after-dark video feed for consenting adults. Explore adult short videos, browse interests and find your vibe.';
  const providedDescription = String(rawDescription || '').trim();
  const genericDescription = !providedDescription ||
    /^(?:a pleziah (?:community )?(?:original )?(?:short|video)\.?|original pleziah video\.?|pleziah original video\.?|community short\.?|pleziah product and wellness video\.?|a pleziah product video\.?|featured video\.?)$/i.test(providedDescription);
  const context = [id, rawTitle || '', ...(rawTags || [])].join(' ').toLowerCase();
  const raw = (rawTags || []).map(tag => String(tag).toLowerCase().replace(/^#/, '').replace(/\s+/g, ''));
  const tags = [...categoryTags[safeCategory], ...raw];
  if (/\b(lesbian|lesbians|wlw|sapphic)\b/i.test(context)) tags.push('lesbians', 'wlw', 'sapphic');
  if (/\bpussy\b/i.test(context)) tags.push('pussy');
  return {
    title,
    description: genericDescription ? defaultDescription : providedDescription,
    tags: [...new Set(tags)]
  };
}
