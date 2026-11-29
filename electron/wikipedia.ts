export interface WikipediaSource {
  title: string;
  url: string;
}

export async function searchWikipediaSource(query: string): Promise<WikipediaSource | null> {
  const clean = query.trim();
  if (clean.length < 2) return null;

  try {
    const encoded = encodeURIComponent(clean);
    const apiUrl = `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encoded}&utf8=&format=json&srlimit=1`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    const resp = await fetch(apiUrl, {
      headers: { 'User-Agent': 'HoDowIADesk/1.0 (Windows)' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      query?: { search?: Array<{ title?: string }> };
    };
    const results = json?.query?.search;
    if (!results || results.length === 0) return null;

    const title = (results[0].title || '').trim();
    if (!title) return null;

    const slug = encodeURIComponent(title.replace(/ /g, '_'));
    return {
      title,
      url: `https://es.wikipedia.org/wiki/${slug}`,
    };
  } catch {
    return null;
  }
}
