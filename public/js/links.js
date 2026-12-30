// Tautan materi dan video: kenali YouTube dan Google Drive supaya bisa dibuka di dalam aplikasi
const parse = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x : null; } catch { return null; } };
const on = (x, host) => x.hostname === host || x.hostname.endsWith('.' + host);

export function youTubeId(u) {
  const x = parse(u); if (!x) return null;
  const id = on(x, 'youtu.be') ? x.pathname.slice(1).split('/')[0] : on(x, 'youtube.com') ? x.searchParams.get('v') || (x.pathname.match(/\/(?:embed|shorts|live)\/([\w-]{6,})/) || [])[1] : null;
  return /^[\w-]{6,}$/.test(id || '') ? id : null;
}
// { src, kind } untuk ditampilkan di aplikasi, atau null bila hanya bisa dibuka di tab baru (situs lain, folder Drive)
export function embedOf(u) {
  const x = parse(u); if (!x) return null;
  const yt = youTubeId(u), list = on(x, 'youtube.com') && /^[\w-]{10,}$/.test(x.searchParams.get('list') || '') ? x.searchParams.get('list') : null;
  if (yt) return { kind: 'video', src: 'https://www.youtube-nocookie.com/embed/' + yt };
  if (list) return { kind: 'video', src: 'https://www.youtube-nocookie.com/embed/videoseries?list=' + list };
  if (x.hostname === 'drive.google.com') {
    const id = (x.pathname.match(/\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/) || [])[1] || (/^\/(open|uc)$/.test(x.pathname) && x.searchParams.get('id')), key = x.searchParams.get('resourcekey');
    if (/^[\w-]{10,}$/.test(id || '')) return { kind: 'file', src: `https://drive.google.com/file/d/${id}/preview${key ? '?resourcekey=' + encodeURIComponent(key) : ''}` };
  }
  if (x.hostname === 'docs.google.com') {
    const m = x.pathname.match(/^\/(document|presentation|spreadsheets)\/(?:u\/\d+\/)?d\/([\w-]{10,})/);
    if (m) return { kind: 'file', src: `https://docs.google.com/${m[1]}/d/${m[2]}/preview` };
  }
  return null;
}
export function linkName(u) {
  const x = parse(u); if (!x) return 'tautan';
  return on(x, 'youtube.com') || on(x, 'youtu.be') ? 'YouTube' : x.hostname === 'drive.google.com' ? 'Google Drive' : x.hostname === 'docs.google.com' ? 'Google Docs' : x.hostname.replace(/^www\./, '');
}
