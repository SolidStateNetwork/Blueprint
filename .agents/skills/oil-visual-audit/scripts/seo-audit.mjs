const LANG_TAG_RE = /^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/;

export const BROWSER_SEO_SNAPSHOT_EXPR = `(() => {
  const isVisible = (el) => {
    if (!el || el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
    const st = getComputedStyle(el);
    return st.display !== 'none' && st.visibility !== 'hidden';
  };
  const robots = [];
  const og = { title: '', description: '', image: '', url: '' };
  let description = '';
  let viewport = '';
  for (const meta of document.querySelectorAll('meta')) {
    const name = (meta.getAttribute('name') || '').trim().toLowerCase();
    const prop = (meta.getAttribute('property') || '').trim().toLowerCase();
    const content = (meta.getAttribute('content') || '').trim();
    if (!content) continue;
    if (name === 'description' && !description) description = content;
    else if (name === 'viewport' && !viewport) viewport = content;
    else if (name === 'robots' || name === 'googlebot') robots.push(content);
    const ogKeySource = prop.startsWith('og:') ? prop : (name.startsWith('og:') ? name : '');
    if (ogKeySource) {
      const key = ogKeySource.slice(3);
      if (Object.prototype.hasOwnProperty.call(og, key) && !og[key]) og[key] = content;
    }
  }
  const canonicals = [];
  for (const link of document.querySelectorAll('link[rel]')) {
    const relTokens = (link.getAttribute('rel') || '').toLowerCase().split(/\\s+/);
    if (relTokens.includes('canonical')) {
      const href = (link.getAttribute('href') || '').trim();
      if (href) canonicals.push(href);
    }
  }
  const headings = [];
  for (const el of document.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    if (!isVisible(el)) continue;
    headings.push({ level: Number(el.tagName[1]), text: (el.textContent || '').trim() });
  }
  const jsonLdRaw = [];
  for (const script of document.querySelectorAll('script[type]')) {
    const mime = (script.getAttribute('type') || '').split(';')[0].trim().toLowerCase();
    if (mime === 'application/ld+json') {
      const raw = (script.textContent || '').trim();
      if (raw) jsonLdRaw.push(raw);
    }
  }
  const imagesMissingAlt = [];
  for (const img of document.images) {
    if (!isVisible(img)) continue;
    const role = (img.getAttribute('role') || '').trim().toLowerCase();
    if (role === 'presentation' || role === 'none') continue;
    if (!img.hasAttribute('alt')) imagesMissingAlt.push((img.getAttribute('src') || 'img').trim());
  }
  const uncrawlableLinks = [];
  const genericLinks = [];
  const genericSet = new Set(['click here', 'here', 'read more', 'learn more', 'more', 'link', 'this link']);
  for (const a of document.querySelectorAll('a')) {
    if (!isVisible(a)) continue;
    const href = (a.getAttribute('href') || '').trim();
    const text = (a.textContent || '').trim();
    if (/^javascript:/i.test(href)) {
      uncrawlableLinks.push((text || href || 'a').slice(0, 60));
      continue;
    }
    if (a.hasAttribute('href') && !a.getAttribute('aria-label') && !a.getAttribute('aria-labelledby')) {
      const norm = text.toLowerCase().replace(/[.!?:;\\u2192\\u00bb\\u203a]+$/g, '').trim();
      if (genericSet.has(norm)) genericLinks.push(text);
    }
  }
  return {
    lang: (document.documentElement.getAttribute('lang') || '').trim(),
    title: (document.title || '').trim(),
    description,
    viewport,
    robots,
    canonicals,
    og,
    headings,
    jsonLdRaw,
    imagesMissingAlt,
    uncrawlableLinks,
    genericLinks,
  };
})()`;

function isAbsoluteHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function asStringList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean);
}

function hasValidType(node) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return false;
  const t = node['@type'];
  if (typeof t === 'string') return t.trim().length > 0;
  return Array.isArray(t) && t.some((entry) => typeof entry === 'string' && entry.trim().length > 0);
}

function hasValidContext(node) {
  const ctx = node?.['@context'];
  if (typeof ctx === 'string') return /schema\.org/i.test(ctx);
  return Boolean(ctx && typeof ctx === 'object');
}

function isValidJsonLdPayload(payload) {
  const items = Array.isArray(payload) ? payload : [payload];
  if (!items.length) return false;
  return items.every((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    if (!hasValidContext(item)) return false;
    if (hasValidType(item)) return true;
    const graph = item['@graph'];
    return Array.isArray(graph) && graph.length > 0 && graph.every(hasValidType);
  });
}

export function evaluateSeoSnapshot(snapshot = {}) {
  const lang = typeof snapshot.lang === 'string' ? snapshot.lang.trim() : '';
  const title = typeof snapshot.title === 'string' ? snapshot.title.trim() : '';
  const description = typeof snapshot.description === 'string' ? snapshot.description.trim() : '';
  const viewport = typeof snapshot.viewport === 'string' ? snapshot.viewport.trim() : '';
  const robots = asStringList(snapshot.robots);
  const canonicals = asStringList(snapshot.canonicals);
  const rawOg = snapshot.og && typeof snapshot.og === 'object' ? snapshot.og : {};
  const og = {
    title: typeof rawOg.title === 'string' ? rawOg.title.trim() : '',
    description: typeof rawOg.description === 'string' ? rawOg.description.trim() : '',
    image: typeof rawOg.image === 'string' ? rawOg.image.trim() : '',
    url: typeof rawOg.url === 'string' ? rawOg.url.trim() : '',
  };
  const headings = Array.isArray(snapshot.headings)
    ? snapshot.headings.filter((h) => h && Number.isInteger(h.level) && h.level >= 1 && h.level <= 6)
    : [];
  const jsonLdRaw = asStringList(snapshot.jsonLdRaw);
  const imagesMissingAlt = asStringList(snapshot.imagesMissingAlt);
  const uncrawlableLinks = asStringList(snapshot.uncrawlableLinks);
  const genericLinks = asStringList(snapshot.genericLinks);

  const issues = [];
  const add = (rule, detail) => issues.push({ rule, detail });

  if (!lang) add('missingHtmlLang', 'Missing <html lang="..."> attribute');
  else if (!LANG_TAG_RE.test(lang)) add('invalidHtmlLang', lang);

  if (!title) add('missingTitle', 'Missing <title> element');
  else if (title.length < 10 || title.length > 70) add('titleLength', `${title.length} chars (expected 10-70)`);

  if (!description) add('missingMetaDescription', 'Missing meta description');
  else if (description.length < 50 || description.length > 170) {
    add('metaDescriptionLength', `${description.length} chars (expected 50-170)`);
  }

  if (!viewport) add('missingViewport', 'Missing meta viewport');

  for (const content of robots) {
    const tokens = content.toLowerCase().split(/[,;\s]+/).filter(Boolean);
    if (tokens.includes('noindex') || tokens.includes('none')) {
      add('noindexDetected', content);
      break;
    }
  }

  if (canonicals.length === 0) add('missingCanonical', 'Missing canonical link');
  else if (canonicals.length > 1) add('multipleCanonicals', `${canonicals.length} canonical links`);
  for (const href of canonicals) {
    if (!isAbsoluteHttpUrl(href)) add('invalidCanonical', href);
  }

  const missingOg = ['title', 'description', 'image'].filter((k) => !og[k]);
  if (missingOg.length) add('missingOpenGraph', missingOg.map((k) => `og:${k}`).join(', '));
  if (og.image && !isAbsoluteHttpUrl(og.image)) add('invalidOpenGraphImage', og.image);

  const h1Count = headings.filter((h) => h.level === 1).length;
  if (h1Count === 0) add('missingH1', 'No visible <h1> heading found');
  else if (h1Count > 1) add('multipleH1', `${h1Count} visible <h1> headings found`);

  let prevLevel = 0;
  for (const h of headings) {
    if (prevLevel && h.level > prevLevel + 1) add('skippedHeadingLevel', `h${prevLevel} -> h${h.level}`);
    prevLevel = h.level;
  }

  jsonLdRaw.forEach((raw, idx) => {
    try {
      const parsed = JSON.parse(raw);
      if (!isValidJsonLdPayload(parsed)) add('invalidJsonLd', `block #${idx + 1} missing @context or @type`);
    } catch (err) {
      add('invalidJsonLd', `block #${idx + 1}: ${err.message}`);
    }
  });

  for (const src of imagesMissingAlt) add('imageMissingAlt', src);
  for (const label of uncrawlableLinks) add('uncrawlableLink', label);
  for (const label of genericLinks) add('genericLinkText', label);

  return {
    metadata: {
      lang,
      title,
      titleLength: title.length,
      descriptionLength: description.length,
      canonical: canonicals[0] || '',
      h1Count,
      jsonLdCount: jsonLdRaw.length,
    },
    issues,
  };
}
