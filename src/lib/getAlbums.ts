export interface Album {
    title: string;
    url: string;
    photo_count: number;
    cover: { url: string };
    when: string;
    date?: string;
}

const ENDPOINT =
    process.env.LEAFSHUTTER_ALBUMS_URL ??
    import.meta.env.LEAFSHUTTER_ALBUMS_URL ??
    "https://photo.feleuxens.de/api/v1/feeds/albums?limit=6";
const TTL = 5 * 60 * 1000;  // 5 minutes
const TIMEOUT = 4000;  // 4s

let cache: { at: number; albums: Album[] } | null = null;

async function fetchAlbums(): Promise<Album[]> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    try {
        const res = await fetch(ENDPOINT, { signal: ctrl.signal });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        const list: Album[] = Array.isArray(data) ? data : data.albums ?? [];
        // normalize cover scheme to https
        return list.map((a) => ({
            ...a,
            cover: {url: (a.cover?.url || "").replace(/^http:\/\//, "https://")},
            title: (a.title || "").replace("amp;", ""),
            date: a.date?.split("-").reverse().join("."),
        }));
    } finally {
        clearTimeout(timer);
    }
}

export async function getAlbums(): Promise<Album[]> {
    if (cache && Date.now() - cache.at < TTL) {
        return cache.albums;
    }
    try {
        const albums = await fetchAlbums();
        cache = { at: Date.now(), albums };
        return albums;
    } catch (err) {
        console.error("getAlbums failed:", err);
        return cache?.albums ?? []; // serve last-known-good, or empty
    }
}
