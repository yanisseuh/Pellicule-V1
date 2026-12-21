'use strict';

const aliases = new Map();
for (const entry of localCatalog) {
  aliases.set(normalizeText(entry.title), entry);
  if (entry.alias) aliases.set(normalizeText(entry.alias), entry);
}

class TitleIndex {
  constructor(entries) {
    this.ids = new Map();
    this.names = new Map();
    for (const entry of entries) this.add(entry);
  }

  identity(entry) {
    return entry.tmdbType && entry.tmdbId ? entry.tmdbType + '-' + entry.tmdbId : '';
  }

  key(entry) {
    const name = normalizeText(entry.title);
    const match = aliases.get(name);
    const local = match && (!entry.year || Number(entry.year) === match.year) ? match : null;
    return entry.type + '|' + (local ? local.slug : name + '|' + (entry.year || ''));
  }

  add(entry) {
    const id = this.identity(entry);
    if (id) this.ids.set(id, entry);
    const key = this.key(entry);
    if (!this.names.has(key) || !id) this.names.set(key, entry);
  }

  find(entry) {
    const id = this.identity(entry);
    if (id && this.ids.has(id)) return this.ids.get(id);
    const candidate = this.names.get(this.key(entry));
    if (!candidate || (id && this.identity(candidate))) return null;
    return candidate;
  }

  has(entry) {
    return !!this.find(entry);
  }
}

function filteredLibrary(source, options) {
  const { favorites, query, playlist, type, status, sort, page, size } = options;
  const counts = { all: 0, 'to-watch': 0, watching: 0, watched: 0 };
  const text = normalizeText(query);
  const matched = [];
  for (const item of source) {
    if (favorites && !item.favorite) continue;
    if (playlist && playlist !== item.playlistId) continue;
    if (type !== 'all' && item.type !== type) continue;
    if (options.year && String(item.year) !== options.year) continue;
    if (options.genre && !(item.genre || '').split(', ').includes(options.genre)) continue;
    if (text && !normalizeText([item.title, item.genre, item.notes, item.year].join(' ')).includes(text))
      continue;
    counts.all++;
    counts[item.status]++;
    if (status === 'all' || status === item.status) matched.push(item);
  }
  const sorts = {
    title: (a, b) => a.title.localeCompare(b.title, 'fr'),
    'year-desc': (a, b) => Number(b.year || 0) - Number(a.year || 0),
    rating: (a, b) => Number(b.rating || 0) - Number(a.rating || 0),
    recent: (a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0),
  };
  matched.sort(sorts[sort] || sorts.recent);
  const pages = Math.max(1, Math.ceil(matched.length / size));
  const current = Math.min(pages, Math.max(1, page));
  return { counts, page: current, pages, entries: matched.slice((current - 1) * size, current * size) };
}
