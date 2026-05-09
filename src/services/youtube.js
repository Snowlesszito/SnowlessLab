// src/services/youtube.js
const API_KEY = import.meta.env.VITE_YOUTUBE_API_KEY
const BASE = 'https://www.googleapis.com/youtube/v3'

const BRAINROT_TERMS = [
  'skibidi', 'ohio', 'rizz', 'gyatt', 'sigma', 'fanum tax',
  'brain rot', 'brainrot', 'only in ohio', 'mewing', 'sus',
  'npc', 'caught in 4k', 'no cap', 'bussin', 'delulu',
  'sussy', 'amogus', 'phonk', 'edgycontent', 'clickbait fake',
]

export const COUNTRIES = [
  { code: 'BR', label: '🇧🇷 Brasil',          language: 'pt' },
  { code: 'US', label: '🇺🇸 Estados Unidos',  language: 'en' },
  { code: 'GB', label: '🇬🇧 Reino Unido',     language: 'en' },
  { code: 'PT', label: '🇵🇹 Portugal',        language: 'pt' },
  { code: 'ES', label: '🇪🇸 Espanha',         language: 'es' },
  { code: 'MX', label: '🇲🇽 México',          language: 'es' },
  { code: 'JP', label: '🇯🇵 Japão',           language: 'ja' },
]

// ── Cache localStorage ────────────────────────────────────────────────────
const CACHE_TTL = 2 * 60 * 60 * 1000 // 2 horas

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

const JA_CHARS = /[぀-ゟ゠-ヿ一-龯]/

const PT_TITLE = /[ãõçáéíóúâêôà]|\b(não|você|está|também|então|jogo|jogando|sobrevivi|consegui|escapei|fugindo|noites|noite|dias|horas|meu|minha|meus|minhas|monstro|mapa|modo|novo|nova|como|amigo|amigos|fiz|foi|fui|jogar|joguei|desafio|terror|assustador|brasil|portugal)\b/i

const ES_TITLE = /[ñÑ¿¡]|\b(el|la|los|las|un|una|mi|tu|su|es|fue|hay|muy|pero|como|que|por|con|para|del|al|sobreviví|jugando|jugué|días|noches|horas|mapa|desafío|amigo|amigos|México|España|latino)\b/i

const EN_TITLE = /\b(i survived|i played|i tried|i spent|i escaped|i built|i found|playing|the scariest|my friends|don't|i'm|you're|survived \d|\d+ days|\d+ nights|hours in|days in|with my|we played|we tried|i got|roblox horror|roblox but|if you|can you|this is)\b/i

function matchesCountry(video, country) {
  const title = video.title || ''
  if (country.language === 'ja') return JA_CHARS.test(title)
  if (country.language === 'pt') {
    if (EN_TITLE.test(title)) return false
    if (ES_TITLE.test(title)) return false
    return true
  }
  if (country.language === 'es') {
    if (EN_TITLE.test(title) && !ES_TITLE.test(title)) return false
    if (PT_TITLE.test(title) && !ES_TITLE.test(title)) return false
    return true
  }
  if (country.language === 'en') {
    if (PT_TITLE.test(title)) return false
    if (ES_TITLE.test(title)) return false
    return true
  }
  return true
}

// ── Helpers existentes ─────────────────────────────────────────────────────
export const isBrainrot = (video) => {
  const text = `${video.title} ${video.description}`.toLowerCase()
  return BRAINROT_TERMS.some(term => text.includes(term))
}

export const isShort = (video) => video.durationSeconds <= 61

export const formatViews = (num) => {
  if (!num) return '0'
  const n = parseInt(num)
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return n.toString()
}

export const formatDate = (dateStr) => {
  const date = new Date(dateStr)
  const diff = Math.ceil((date.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }).format(diff, 'day')
}

export async function getChannelStats(handle) {
  const params = new URLSearchParams({
    part: 'statistics,snippet,contentDetails',
    [handle.startsWith('@') ? 'forHandle' : 'id']: handle,
    key: API_KEY,
  })
  try {
    const res = await fetch(`${BASE}/channels?${params}`)
    const data = await res.json()
    return data.items?.[0] || null
  } catch (e) { return null }
}

export async function getRecentVideos(handle, count = 5) {
  try {
    const channel = await getChannelStats(handle)
    if (!channel) return []
    const playlistId = channel.contentDetails.relatedPlaylists.uploads

    const res  = await fetch(`${BASE}/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=${count}&key=${API_KEY}`)
    const data = await res.json()

    const ids  = data.items.map(i => i.snippet.resourceId.videoId).join(',')
    const vRes = await fetch(`${BASE}/videos?part=statistics,snippet,contentDetails&id=${ids}&key=${API_KEY}`)
    const vData = await vRes.json()

    return vData.items.map(v => {
      const views    = parseInt(v.statistics.viewCount    || 0)
      const likes    = parseInt(v.statistics.likeCount    || 0)
      const comments = parseInt(v.statistics.commentCount || 0)

      return {
        id: v.id,
        title: v.snippet.title,
        description: v.snippet.description,
        views,
        likes,
        comments,
        engagement: views > 0 ? (((likes + comments) / views) * 100).toFixed(2) : 0,
        thumbnail: v.snippet.thumbnails.medium?.url,
        publishedAt: v.snippet.publishedAt,
        durationSeconds: getDurationSeconds(v.contentDetails.duration),
        durationFormatted: formatDuration(v.contentDetails.duration),
      }
    })
  } catch (e) { return [] }
}

export async function getMyLatestVideo(handle) {
  const videos = await getRecentVideos(handle, 1)
  return videos.length > 0 ? `https://youtube.com/watch?v=${videos[0].id}` : ''
}

function getDurationSeconds(pt) {
  const match = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return 0
  const [, h, m, s] = match.map(x => parseInt(x) || 0)
  return h * 3600 + m * 60 + s
}

function formatDuration(pt) {
  const match = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!match) return '0:00'
  const [, h, m, s] = match.map(x => parseInt(x) || 0)
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  return `${m}:${s.toString().padStart(2, '0')}`
}

async function fetchVideoDetails(ids) {
  if (!ids.length) return []
  const res  = await fetch(`${BASE}/videos?part=snippet,statistics,contentDetails&id=${ids.join(',')}&key=${API_KEY}`)
  const data = await res.json()
  return (data.items || []).map(v => ({
    id: v.id,
    title: v.snippet.title,
    description: v.snippet.description,
    thumbnail: v.snippet.thumbnails.medium?.url,
    channel: v.snippet.channelTitle,
    channelId: v.snippet.channelId,
    views: v.statistics.viewCount,
    likes: v.statistics.likeCount,
    tags: v.snippet.tags || [],
    durationFormatted: formatDuration(v.contentDetails.duration),
    durationSeconds:   getDurationSeconds(v.contentDetails.duration),
    publishedAt: v.snippet.publishedAt,
    url: `https://youtube.com/watch?v=${v.id}`,
  }))
}

export async function searchAllCategories({ query, publishedAfter, regionCode }) {
  const country = COUNTRIES.find(c => c.code === regionCode) || COUNTRIES[0]

  // Cache key: query + região + dia (publishedAfter muda por minutos — normaliza pro dia)
  const cacheKey = `yt_${regionCode}_${publishedAfter.slice(0, 10)}_${query}`
  const cached = cacheGet(cacheKey)
  if (cached) return cached

  const baseParams = {
    q: query,
    publishedAfter,
    regionCode,
    relevanceLanguage: country.language,
    key: API_KEY,
    type: 'video',
    part: 'id',
    maxResults: 25,
  }

  const fetchPage = async (duration) => {
    const p = new URLSearchParams({ ...baseParams, videoDuration: duration })
    const r = await fetch(`${BASE}/search?${p}`)
    const d = await r.json()
    return (d.items || []).map(i => i.id.videoId)
  }

  const [idsS, idsM, idsL] = await Promise.all([
    fetchPage('short'),
    fetchPage('medium'),
    fetchPage('long'),
  ])

  const [shorts, medium, long] = await Promise.all([
    fetchVideoDetails(idsS),
    fetchVideoDetails(idsM),
    fetchVideoDetails(idsL),
  ])

  const result = {
    shorts: shorts.filter(v => matchesCountry(v, country)).slice(0, 15),
    medium: medium.filter(v => matchesCountry(v, country)).slice(0, 15),
    long:   long.filter(v => matchesCountry(v, country)).slice(0, 15),
  }

  cacheSet(cacheKey, result)
  try { localStorage.setItem('yt_last_key', cacheKey) } catch {}
  return result
}

export function extractKeywords(videos) {
  const counts = {}
  videos.forEach(v => {
    const words = `${v.title} ${v.tags.join(' ')}`.toLowerCase().split(/[\s,!-]+/)
    words.forEach(w => {
      if (w.length > 3) counts[w] = (counts[w] || 0) + 1
    })
  })
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([word, count]) => ({ word, count }))
}
