// src/services/youtubeAnalytics.js
const BASE = 'https://youtubeanalytics.googleapis.com/v2/reports'

function daysAgo(n) {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

function parseRows(data) {
  if (!data?.rows?.length) return []
  const cols = data.columnHeaders.map(h => h.name)
  return data.rows.map(row => Object.fromEntries(cols.map((c, i) => [c, row[i]])))
}

async function get(token, params) {
  const res = await fetch(`${BASE}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (res.status === 401) throw new Error('TOKEN_EXPIRED')
  if (!res.ok) throw new Error('ANALYTICS_ERROR')
  return res.json()
}

export async function fetchOverview(token) {
  const data = await get(token, {
    ids: 'channel==MINE',
    startDate: daysAgo(28),
    endDate: daysAgo(0),
    metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost',
  })
  if (!data.rows?.[0]) return null
  const [views, watchMinutes, avgDuration, subsGained, subsLost] = data.rows[0]
  return { views, watchMinutes, avgDuration, subsGained, subsLost }
}

export async function fetchDailyViews(token) {
  const data = await get(token, {
    ids: 'channel==MINE',
    startDate: daysAgo(28),
    endDate: daysAgo(0),
    metrics: 'views,estimatedMinutesWatched',
    dimensions: 'day',
    sort: 'day',
  })
  return parseRows(data)
}

export async function fetchTrafficSources(token) {
  const data = await get(token, {
    ids: 'channel==MINE',
    startDate: daysAgo(28),
    endDate: daysAgo(0),
    metrics: 'views,estimatedMinutesWatched',
    dimensions: 'insightTrafficSourceType',
    sort: '-views',
    maxResults: 8,
  })
  return parseRows(data)
}

export const TRAFFIC_LABELS = {
  BROWSE_FEATURES:   'Página inicial',
  YT_SEARCH:         'Pesquisa',
  RELATED_VIDEO:     'Vídeos sugeridos',
  EXT_URL:           'Link externo',
  SUBSCRIBER:        'Inscritos',
  NOTIFICATION:      'Notificação',
  PLAYLIST:          'Playlist',
  END_SCREEN:        'Tela final',
  SHORTS:            'Shorts',
  ADVERTISING:       'Publicidade',
  YT_CHANNEL:        'Canal',
  HASHTAG:           'Hashtag',
  NO_LINK_OTHER:     'Outros',
  NO_LINK_EMBEDDED:  'Incorporado',
}

export function fmtWatchTime(minutes) {
  if (!minutes) return '0 min'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h < 24) return `${h}h ${m}m`
  const d = Math.floor(h / 24)
  return `${d}d ${h % 24}h`
}

export function fmtDuration(seconds) {
  if (!seconds) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}m ${s.toString().padStart(2, '0')}s`
}
