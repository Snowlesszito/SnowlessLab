// src/services/youtube.js
const API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY
const BASE    = 'https://www.googleapis.com/youtube/v3'
const CACHE_TTL = 2 * 60 * 60 * 1000 // 2 horas

// ── Países suportados ─────────────────────────────────────────────────────
export const COUNTRIES = [
  { code: 'BR', label: '🇧🇷 Brasil',         language: 'pt' },
  { code: 'US', label: '🇺🇸 Estados Unidos', language: 'en' },
  { code: 'GB', label: '🇬🇧 Reino Unido',    language: 'en' },
  { code: 'PT', label: '🇵🇹 Portugal',       language: 'pt' },
  { code: 'ES', label: '🇪🇸 Espanha',        language: 'es' },
  { code: 'MX', label: '🇲🇽 México',         language: 'es' },
  { code: 'JP', label: '🇯🇵 Japão',          language: 'ja' },
]

// ── Cache ─────────────────────────────────────────────────────────────────
function cacheGet(key) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const { data, ts } = JSON.parse(raw)
    if (Date.now() - ts > CACHE_TTL) { localStorage.removeItem(key); return null }
    return data
  } catch { return null }
}

function cacheSet(key, data) {
  try { localStorage.setItem(key, JSON.stringify({ data, ts: Date.now() })) } catch {}
}

const JA_CHARS = /[぀-ヿ一-鿿]/

// ── Helpers de formato ────────────────────────────────────────────────────
export const isBrainrot = (video) => {
  const TERMS = ['skibidi','ohio','rizz','gyatt','sigma','fanum tax','brainrot','only in ohio','mewing','npc','caught in 4k','bussin','delulu','sussy','amogus']
  const text = `${video.title} ${video.description}`.toLowerCase()
  return TERMS.some(t => text.includes(t))
}

export const isShort = (v) => v.durationSeconds <= 61

export function formatViews(num) {
  const n = parseInt(num) || 0
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000)     return (n / 1_000).toFixed(1)     + 'K'
  return n.toString()
}

export function formatDate(dateStr) {
  const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000)
  return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }).format(diff, 'day')
}

// ── Detalhes de vídeo ─────────────────────────────────────────────────────
async function fetchVideoDetails(ids) {
  if (!ids.length) return []
  // API aceita no máximo 50 IDs por chamada
  const chunks = []
  for (let i = 0; i < ids.length; i += 50) chunks.push(ids.slice(i, i + 50))

  const results = await Promise.all(chunks.map(async chunk => {
    const res  = await fetch(`${BASE}/videos?part=snippet,statistics,contentDetails&id=${chunk.join(',')}&key=${API_KEY}`)
    const data = await res.json()
    return (data.items || []).map(v => {
      const views    = parseInt(v.statistics.viewCount    || 0)
      const likes    = parseInt(v.statistics.likeCount    || 0)
      const comments = parseInt(v.statistics.commentCount || 0)
      return {
        id:            v.id,
        title:         v.snippet.title,
        description:   v.snippet.description || '',
        thumbnail:     v.snippet.thumbnails.medium?.url || v.snippet.thumbnails.default?.url,
        channel:       v.snippet.channelTitle,
        channelId:     v.snippet.channelId,
        views,
        likes,
        comments,
        engagement:    views > 0 ? (((likes + comments) / views) * 100).toFixed(2) : '0',
        tags:          v.snippet.tags || [],
        durationFormatted: formatDuration(v.contentDetails.duration),
        durationSeconds:   getDurationSeconds(v.contentDetails.duration),
        publishedAt:   v.snippet.publishedAt,
        url:           `https://youtube.com/watch?v=${v.id}`,
      }
    })
  }))
  return results.flat()
}

function getDurationSeconds(pt) {
  const m = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  return (parseInt(m[1]) || 0) * 3600 + (parseInt(m[2]) || 0) * 60 + (parseInt(m[3]) || 0)
}

function formatDuration(pt) {
  const s = getDurationSeconds(pt)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  return `${m}:${String(sec).padStart(2,'0')}`
}

// ── Busca principal ───────────────────────────────────────────────────────
// Duas buscas paralelas: geral (shorts+médios) + longa duração
// Junta, desplica e classifica por duração no cliente
export async function searchAllCategories({ query, publishedAfter, regionCode, includeShorts = false }) {
  const country = COUNTRIES.find(c => c.code === regionCode) || COUNTRIES[0]

  const cacheKey = `yt6_${regionCode}_${includeShorts ? 's' : 'n'}_${publishedAfter.slice(0, 10)}_${query}`
  const cached = cacheGet(cacheKey)
  if (cached) {
    try { localStorage.setItem('yt_last_key', cacheKey) } catch {}
    return cached
  }

  const base = {
    q:                 query,
    publishedAfter,
    regionCode,
    relevanceLanguage: country.language,
    order:             'relevance',   // viewCount tem bugs doc.; ordenamos por views reais no cliente
    type:              'video',
    part:              'id',
    key:               API_KEY,
  }

  // medium (4–20 min) + long (20+ min) no servidor — sem shorts a não ser que pedido
  const searches = [
    fetch(`${BASE}/search?${new URLSearchParams({ ...base, maxResults: 50, videoDuration: 'medium' })}`).then(r => r.json()),
    fetch(`${BASE}/search?${new URLSearchParams({ ...base, maxResults: 30, videoDuration: 'long'   })}`).then(r => r.json()),
  ]
  if (includeShorts) {
    searches.push(
      fetch(`${BASE}/search?${new URLSearchParams({ ...base, maxResults: 25, videoDuration: 'short' })}`).then(r => r.json())
    )
  }

  const responses = await Promise.all(searches)

  if (responses[0].error) {
    console.error('[YouTube API]', responses[0].error)
    throw new Error(responses[0].error.message)
  }

  // Junta e deduplica
  const seen = new Set()
  const allIds = responses
    .flatMap(r => (r.items || []).map(i => i.id.videoId))
    .filter(id => { if (seen.has(id)) return false; seen.add(id); return true })

  const videos = await fetchVideoDetails(allIds)

  // Japonês: exige caracteres japoneses no título
  const filtered = country.language === 'ja'
    ? videos.filter(v => JA_CHARS.test(v.title))
    : videos

  const sorted = [...filtered].sort((a, b) => b.views - a.views)

  const result = {
    all:    sorted,
    shorts: sorted.filter(v => v.durationSeconds <= 61),
    medium: sorted.filter(v => v.durationSeconds > 61 && v.durationSeconds <= 720),
    long:   sorted.filter(v => v.durationSeconds > 720),
  }

  cacheSet(cacheKey, result)
  try { localStorage.setItem('yt_last_key', cacheKey) } catch {}
  return result
}

// ── Canal próprio ─────────────────────────────────────────────────────────
export async function getChannelStats(handle) {
  const params = new URLSearchParams({
    part: 'statistics,snippet,contentDetails',
    [handle.startsWith('@') ? 'forHandle' : 'id']: handle,
    key: API_KEY,
  })
  try {
    const res  = await fetch(`${BASE}/channels?${params}`)
    const data = await res.json()
    return data.items?.[0] || null
  } catch { return null }
}

export async function getRecentVideos(handle, count = 50) {
  try {
    const channel = await getChannelStats(handle)
    if (!channel) return []
    const playlistId = channel.contentDetails.relatedPlaylists.uploads

    const res  = await fetch(`${BASE}/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=${count}&key=${API_KEY}`)
    const data = await res.json()
    const ids  = (data.items || []).map(i => i.snippet.resourceId.videoId)

    return fetchVideoDetails(ids)
  } catch { return [] }
}

export async function getMyLatestVideo(handle) {
  const videos = await getRecentVideos(handle, 1)
  return videos.length > 0 ? `https://youtube.com/watch?v=${videos[0].id}` : ''
}

export function extractKeywords(videos) {
  const counts = {}
  videos.forEach(v => {
    const words = `${v.title} ${v.tags.join(' ')}`.toLowerCase().split(/[\s,!?-]+/)
    words.forEach(w => { if (w.length > 3) counts[w] = (counts[w] || 0) + 1 })
  })
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([word, count]) => ({ word, count }))
}
