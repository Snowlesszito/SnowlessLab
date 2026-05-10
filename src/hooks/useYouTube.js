// src/hooks/useYouTube.js
import { useState, useCallback, useRef, useEffect } from 'react'
import { searchAllCategories, extractKeywords, isBrainrot } from '../services/youtube'

export const GAMES = [
  { value: 'Roblox',    label: '🟥 Roblox' },
  { value: 'Minecraft', label: '🟩 Minecraft' },
]

// Termos nativos em PT que garantem resultados brasileiros
const REGION_QUERY = {
  BR: 'brasil',
  PT: 'portugal',
  ES: 'español',
  MX: 'mexico',
  JP: '日本語',
  US: '',
  GB: '',
}

// ── Dados de demo — sem consumir cota da API ──────────────────────────────
function makeMock(game) {
  const ago   = (d) => new Date(Date.now() - d * 86400000).toISOString()
  const thumb = (s) => `https://picsum.photos/seed/${s}/320/180`
  const all = [
    { id:'d1', title:`Sobrevivi 100 Noites no ${game} mais Assustador`,  channel:'CanalBR',     views:284000, likes:18200, comments:940,  engagement:'6.74', thumbnail:thumb('d1'), publishedAt:ago(2), durationSeconds:720,  durationFormatted:'12:00', tags:[game,'horror','brasil'],    description:'Conteúdo incrível brasil', url:'#' },
    { id:'d2', title:`O ${game} mais ASSUSTADOR que já joguei (medo)`,   channel:'GamesBrasil', views:97000,  likes:5100,  comments:310,  engagement:'5.57', thumbnail:thumb('d2'), publishedAt:ago(4), durationSeconds:540,  durationFormatted:'9:00',  tags:[game,'mapa','terror'],      description:'brasil gameplay', url:'#' },
    { id:'d3', title:`Fiz um DESAFIO IMPOSSÍVEL no ${game} com meu amigo`,channel:'XpTuber',    views:510000, likes:34000, comments:1800, engagement:'7.02', thumbnail:thumb('d3'), publishedAt:ago(1), durationSeconds:900,  durationFormatted:'15:00', tags:[game,'desafio','gameplay'], description:'Nosso canal brasileiro', url:'#' },
    { id:'d4', title:`${game}: 24 DIAS no mapa secreto (brasileiro)`,     channel:'PlayBR',     views:73000,  likes:3900,  comments:210,  engagement:'5.63', thumbnail:thumb('d4'), publishedAt:ago(6), durationSeconds:1440, durationFormatted:'24:00', tags:[game,'segredo','mapa'],     description:'canal brasil', url:'#' },
    { id:'d5', title:`Jogando ${game} com meu amigo até as 3AM`,          channel:'DuoBR',      views:155000, likes:9800,  comments:540,  engagement:'6.67', thumbnail:thumb('d5'), publishedAt:ago(3), durationSeconds:660,  durationFormatted:'11:00', tags:[game,'amigo','noite'],      description:'jogamos muito brasil', url:'#' },
    { id:'s1', title:`${game} esse momento me matou 💀 #shorts`,          channel:'ClipsBR',    views:1200000,likes:88000, comments:2100, engagement:'7.51', thumbnail:thumb('s1'), publishedAt:ago(1), durationSeconds:42,   durationFormatted:'0:42',  tags:[game,'shorts','clip'],      description:'shorts brasil', url:'#' },
    { id:'s2', title:`Achei item RARO no ${game} #shorts`,                channel:'GameRaro',   views:430000, likes:27000, comments:890,  engagement:'6.49', thumbnail:thumb('s2'), publishedAt:ago(2), durationSeconds:55,   durationFormatted:'0:55',  tags:[game,'raro','item'],        description:'raro mesmo cara', url:'#' },
    { id:'l1', title:`REVISÃO COMPLETA do ${game} em 2025 (brasileiro)`,  channel:'ReviewBR',   views:312000, likes:19500, comments:1100, engagement:'6.59', thumbnail:thumb('l1'), publishedAt:ago(5), durationSeconds:2700, durationFormatted:'45:00', tags:[game,'review','2025'],      description:'revisão brasil', url:'#' },
    { id:'l2', title:`${game} DO ZERO ao PRO em 1 hora (guia brasileiro)`,channel:'GuiaBR',     views:198000, likes:12000, comments:680,  engagement:'6.40', thumbnail:thumb('l2'), publishedAt:ago(3), durationSeconds:3600, durationFormatted:'1:00:00',tags:[game,'tutorial','pro'],    description:'guia brasil completo', url:'#' },
  ]
  const sorted = [...all].sort((a, b) => b.views - a.views)
  return {
    all:    sorted,
    shorts: sorted.filter(v => v.durationSeconds <= 61),
    medium: sorted.filter(v => v.durationSeconds > 61 && v.durationSeconds <= 720),
    long:   sorted.filter(v => v.durationSeconds > 720),
  }
}

function loadLastCache() {
  try {
    const key = localStorage.getItem('yt_last_key')
    if (!key) return null
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const { data, ts } = JSON.parse(raw)
    if (Date.now() - ts > 2 * 60 * 60 * 1000) return null
    return data
  } catch { return null }
}

const EMPTY = { all: [], shorts: [], medium: [], long: [] }

export function useYouTube() {
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState('')
  const [demoMode,   setDemoMode]   = useState(false)
  const [categories, setCategories] = useState(() => loadLastCache() || EMPTY)
  const [keywords,   setKeywords]   = useState([])
  const lastQueryRef = useRef('')

  const [filters, setFilters] = useState({
    game:          'Roblox',
    regionCode:    'BR',
    minViews:      1000,
    periodDays:    30,
    blockBrainrot: true,
    includeShorts: false,
  })

  // Re-busca quando país ou jogo mudam (se já havia busca ativa)
  useEffect(() => {
    if (lastQueryRef.current && !demoMode) {
      doSearch(lastQueryRef.current)
    }
  }, [filters.regionCode, filters.game])

  const doSearch = useCallback(async (rawQuery) => {
    lastQueryRef.current = rawQuery
    setLoading(true)
    setError('')
    setDemoMode(false)

    try {
      const publishedAfter = new Date()
      publishedAfter.setDate(publishedAfter.getDate() - filters.periodDays)

      const regionTerm = REGION_QUERY[filters.regionCode] ?? ''
      const finalQuery  = [filters.game, rawQuery, regionTerm].filter(Boolean).join(' ')

      const results = await searchAllCategories({
        query:          finalQuery,
        publishedAfter: publishedAfter.toISOString(),
        regionCode:     filters.regionCode,
        includeShorts:  filters.includeShorts,
      })

      // Aplica filtros no cliente
      const gameLower = filters.game.toLowerCase()
      const pass = (v) => {
        const titleAndEarlyDesc = (v.title + ' ' + v.description.slice(0, 500)).toLowerCase()
        if (!titleAndEarlyDesc.includes(gameLower)) return false
        if (!filters.includeShorts && v.durationSeconds <= 61) return false
        if (filters.blockBrainrot && isBrainrot(v)) return false
        if (v.views < filters.minViews) return false
        return true
      }

      const filtered = {
        all:    results.all.filter(pass),
        shorts: filters.includeShorts ? results.shorts.filter(pass) : [],
        medium: results.medium.filter(pass),
        long:   results.long.filter(pass),
      }

      setCategories(filtered)
      setKeywords(extractKeywords(results.all))
    } catch (e) {
      console.error('[useYouTube]', e)
      setError(e.message || 'Erro ao buscar vídeos.')
    } finally {
      setLoading(false)
    }
  }, [filters])

  const loadDemo = useCallback(() => {
    if (demoMode) {
      setDemoMode(false)
      setCategories(EMPTY)
      setKeywords([])
      lastQueryRef.current = ''
      return
    }
    const data = makeMock(filters.game)
    setCategories(data)
    setKeywords(extractKeywords(data.all))
    setDemoMode(true)
  }, [demoMode, filters.game])

  const updateFilter = (key, val) => setFilters(p => ({ ...p, [key]: val }))
  const toggleFilter = (key)      => setFilters(p => ({ ...p, [key]: !p[key] }))

  return {
    categories, keywords,
    loading, error, demoMode,
    filters,
    search: doSearch,
    updateFilter, toggleFilter, loadDemo,
  }
}
