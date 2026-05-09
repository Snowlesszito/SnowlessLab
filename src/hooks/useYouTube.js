// src/hooks/useYouTube.js
import { useState, useCallback, useRef, useEffect } from 'react'
import { searchAllCategories, extractKeywords, isBrainrot } from '../services/youtube'

export const GAMES = [
  { value: 'Roblox',     label: '🟥 Roblox' },
  { value: 'Minecraft',  label: '🟩 Minecraft' },
]

// ── Dados de demo — nunca consomem cota da API ────────────────────────────
function makeMock(game) {
  const now = Date.now()
  const ago = (d) => new Date(now - d * 86400000).toISOString()
  const thumb = (s) => `https://picsum.photos/seed/${s}/320/180`

  const medium = [
    { id:'d1', title:`Sobrevivi 100 Noites no ${game} Horror`,   channel:'CanalBR',     views:'284000', likes:'18200', comments:'940',  engagement:'6.74', thumbnail:thumb('d1'), publishedAt:ago(2), durationSeconds:720,  durationFormatted:'12:00', tags:[game,'horror','brasil'],    description:'', url:'#' },
    { id:'d2', title:`O ${game} mais ASSUSTADOR que já joguei`,  channel:'GamesBrasil', views:'97000',  likes:'5100',  comments:'310',  engagement:'5.57', thumbnail:thumb('d2'), publishedAt:ago(4), durationSeconds:540,  durationFormatted:'9:00',  tags:[game,'mapa','terror'],      description:'', url:'#' },
    { id:'d3', title:`Fiz um DESAFIO IMPOSSÍVEL no ${game}`,     channel:'XpTuber',     views:'510000', likes:'34000', comments:'1800', engagement:'7.02', thumbnail:thumb('d3'), publishedAt:ago(1), durationSeconds:900,  durationFormatted:'15:00', tags:[game,'desafio','gameplay'], description:'', url:'#' },
    { id:'d4', title:`${game}: 24 HORAS no mapa secreto`,        channel:'PlayBR',      views:'73000',  likes:'3900',  comments:'210',  engagement:'5.63', thumbnail:thumb('d4'), publishedAt:ago(6), durationSeconds:1440, durationFormatted:'24:00', tags:[game,'segredo','mapa'],     description:'', url:'#' },
    { id:'d5', title:`Jogando ${game} com meu amigo até as 3AM`, channel:'DuoBR',       views:'155000', likes:'9800',  comments:'540',  engagement:'6.67', thumbnail:thumb('d5'), publishedAt:ago(3), durationSeconds:660,  durationFormatted:'11:00', tags:[game,'amigo','noite'],      description:'', url:'#' },
  ]
  const shorts = [
    { id:'s1', title:`${game} esse momento me matou 💀`,    channel:'ClipsBR',   views:'1200000', likes:'88000', comments:'2100', engagement:'7.51', thumbnail:thumb('s1'), publishedAt:ago(1), durationSeconds:42, durationFormatted:'0:42', tags:[game,'shorts','clip'],    description:'', url:'#' },
    { id:'s2', title:`Achei item RARO no ${game} #shorts`,  channel:'GameRaro',  views:'430000',  likes:'27000', comments:'890',  engagement:'6.49', thumbnail:thumb('s2'), publishedAt:ago(2), durationSeconds:55, durationFormatted:'0:55', tags:[game,'raro','item'],      description:'', url:'#' },
    { id:'s3', title:`Esse ${game} glitch é impossível 🤯`, channel:'GlitchBR',  views:'890000',  likes:'61000', comments:'1450', engagement:'7.02', thumbnail:thumb('s3'), publishedAt:ago(1), durationSeconds:38, durationFormatted:'0:38', tags:[game,'glitch','bug'],     description:'', url:'#' },
  ]
  const long = [
    { id:'l1', title:`REVISÃO COMPLETA: tudo que mudou no ${game} 2025`, channel:'ReviewBR', views:'312000', likes:'19500', comments:'1100', engagement:'6.59', thumbnail:thumb('l1'), publishedAt:ago(5), durationSeconds:2700, durationFormatted:'45:00', tags:[game,'review','2025'],      description:'', url:'#' },
    { id:'l2', title:`${game} DO ZERO ao PRO em 1 hora`,                 channel:'GuiaBR',   views:'198000', likes:'12000', comments:'680',  engagement:'6.40', thumbnail:thumb('l2'), publishedAt:ago(3), durationSeconds:3600, durationFormatted:'1:00:00',tags:[game,'tutorial','pro'], description:'', url:'#' },
  ]
  return { shorts, medium, long }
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

export function useYouTube() {
  const [loading, setLoading]     = useState(false)
  const [demoMode, setDemoMode]   = useState(false)
  const [categories, setCategories] = useState(() => loadLastCache() || { shorts: [], medium: [], long: [] })
  const [keywords, setKeywords]   = useState([])
  const lastQueryRef = useRef('')

  const [filters, setFilters] = useState({
    game:         'Roblox',
    blockBrainrot: true,
    minViews:      5000,
    regionCode:   'BR',
    periodDays:    7,
  })

  const REGION_BOOST = { BR: 'brasil', PT: 'portugal', ES: 'español', MX: 'mexico', JP: '日本語' }

  const loadDemo = useCallback(() => {
    if (demoMode) {
      setDemoMode(false)
      setCategories({ shorts: [], medium: [], long: [] })
      setKeywords([])
      return
    }
    const data = makeMock(filters.game)
    setCategories(data)
    setKeywords(extractKeywords([...data.shorts, ...data.medium, ...data.long]))
    setDemoMode(true)
  }, [demoMode, filters.game])

  const search = useCallback(async (query) => {
    lastQueryRef.current = query
    setLoading(true)
    setDemoMode(false)
    try {
      const publishedAfter = new Date()
      publishedAfter.setDate(publishedAfter.getDate() - filters.periodDays)

      const boost = REGION_BOOST[filters.regionCode] || ''
      const finalQuery = `${filters.game} ${query} ${boost}`.trim()

      const results = await searchAllCategories({
        query: finalQuery,
        publishedAfter: publishedAfter.toISOString(),
        regionCode: filters.regionCode,
      })

      const filterFn = (v) => {
        if (filters.blockBrainrot && isBrainrot(v)) return false
        if (parseInt(v.views) < filters.minViews) return false
        return true
      }

      const filtered = {
        shorts: results.shorts.filter(filterFn),
        medium: results.medium.filter(filterFn),
        long:   results.long.filter(filterFn),
      }

      setCategories(filtered)
      setKeywords(extractKeywords([...filtered.shorts, ...filtered.medium, ...filtered.long]))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [filters])

  // Re-busca automaticamente quando país ou jogo mudam (se já havia uma busca)
  useEffect(() => {
    if (lastQueryRef.current && !demoMode) {
      search(lastQueryRef.current)
    }
  }, [filters.regionCode, filters.game])

  const updateFilter = (key, value) => setFilters(prev => ({ ...prev, [key]: value }))
  const toggleFilter = (key)        => setFilters(prev => ({ ...prev, [key]: !prev[key] }))

  return { categories, keywords, loading, demoMode, filters, search, updateFilter, toggleFilter, loadDemo }
}
