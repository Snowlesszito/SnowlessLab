// src/components/AnalyticsDashboard.jsx
import { useEffect, useState, useMemo, useRef } from 'react'
import { TrendingUp, Users, Target, Loader, RefreshCw, AlertTriangle, Star, BarChart2, Award, ArrowLeft, Eye, ThumbsUp, MessageSquare, Clock, Zap, Sparkles, LogIn, LogOut, CheckCircle, Watch, Bot, Send, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import { getChannelStats, getRecentVideos, formatViews, formatDate } from '../services/youtube'
import { startOAuth, extractTokenFromUrl, getToken, clearToken } from '../services/googleAuth'
import { fetchOverview, fetchDailyViews, fetchTrafficSources, TRAFFIC_LABELS, fmtWatchTime, fmtDuration } from '../services/youtubeAnalytics'
import { analyzeSingleVideo, chatWithChannelAI } from '../services/gemini'
import styles from './AnalyticsDashboard.module.css'

// ── Score helpers ──────────────────────────────────────────────────────────
function calcScore(video, allVideos) {
  const avgViews = allVideos.reduce((s, v) => s + v.views, 0) / allVideos.length
  const avgEng   = allVideos.reduce((s, v) => s + parseFloat(v.engagement), 0) / allVideos.length
  return Math.round(
    Math.min((video.views / avgViews) * 40, 60) +
    Math.min((parseFloat(video.engagement) / avgEng) * 25, 40)
  )
}

function scoreColor(s) {
  if (s >= 80) return '#15803d'
  if (s >= 55) return '#b45309'
  return '#dc2626'
}

function scoreLabel(s) {
  if (s >= 80) return 'Viral'
  if (s >= 55) return 'Bom'
  return 'Fraco'
}

function viewsPerDay(video) {
  const days = Math.max(1, (Date.now() - new Date(video.publishedAt)) / 86400000)
  return Math.round(video.views / days)
}

// ── Mini bar ───────────────────────────────────────────────────────────────
function MiniBar({ value, max, color = '#66a4db' }) {
  const pct = Math.min((value / max) * 100, 100)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ flex: 1, height: 4, background: 'rgba(102,164,219,0.12)', borderRadius: 2 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 2, transition: 'width .4s' }} />
      </div>
      <span style={{ fontSize: 11, color: '#bbb', minWidth: 36, textAlign: 'right' }}>{formatViews(value)}</span>
    </div>
  )
}

// ── Sparkline SVG ──────────────────────────────────────────────────────────
function Sparkline({ points }) {
  if (!points?.length) return null
  const max = Math.max(...points) || 1
  const w = 400, h = 40, pad = 6
  const pts = points.map((v, i) => {
    const x = pad + (i / (points.length - 1 || 1)) * (w - pad * 2)
    const y = h - pad - ((v / max) * (h - pad * 2))
    return `${x},${y}`
  }).join(' ')

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible', display: 'block', height: 40 }}>
      <polyline points={pts} fill="none" stroke="#66a4db" strokeWidth="2" strokeLinejoin="round" />
      {points.map((v, i) => {
        const x = pad + (i / (points.length - 1 || 1)) * (w - pad * 2)
        const y = h - pad - ((v / max) * (h - pad * 2))
        return <circle key={i} cx={x} cy={y} r="3" fill="#66a4db" />
      })}
    </svg>
  )
}

// ── Radar chart ────────────────────────────────────────────────────────────
function RadarChart({ video, allVideos }) {
  const cx = 90, cy = 90, r = 68
  const axes = [
    { label: 'Views',   val: video.views / (Math.max(...allVideos.map(v => v.views)) || 1) },
    { label: 'Likes',   val: video.likes / (Math.max(...allVideos.map(v => v.likes)) || 1) },
    { label: 'Coments', val: video.comments / (Math.max(...allVideos.map(v => v.comments)) || 1) },
    { label: 'Engaj.',  val: Math.min(parseFloat(video.engagement) / 10, 1) },
    { label: 'Recente', val: (() => { const d = (Date.now() - new Date(video.publishedAt)) / 86400000; return Math.max(0, 1 - d / 30) })() },
  ]
  const n = axes.length
  const angle = (i) => (Math.PI * 2 * i) / n - Math.PI / 2
  const gridPts = (s) => axes.map((_, i) => `${cx + Math.cos(angle(i)) * r * s},${cy + Math.sin(angle(i)) * r * s}`).join(' ')
  const valuePts = axes.map((ax, i) => `${cx + Math.cos(angle(i)) * r * ax.val},${cy + Math.sin(angle(i)) * r * ax.val}`).join(' ')

  return (
    <svg width={180} height={180}>
      {[0.25, 0.5, 0.75, 1].map(s => <polygon key={s} points={gridPts(s)} fill="none" stroke="rgba(102,164,219,0.2)" strokeWidth="1" />)}
      {axes.map((_, i) => <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(angle(i)) * r} y2={cy + Math.sin(angle(i)) * r} stroke="rgba(102,164,219,0.2)" strokeWidth="1" />)}
      <polygon points={valuePts} fill="rgba(102,164,219,0.18)" stroke="#66a4db" strokeWidth="1.5" />
      {axes.map((ax, i) => {
        const lx = cx + Math.cos(angle(i)) * (r + 16)
        const ly = cy + Math.sin(angle(i)) * (r + 16)
        return <text key={i} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill="#555">{ax.label}</text>
      })}
    </svg>
  )
}

// ── Compare panel ──────────────────────────────────────────────────────────
function ComparePanel({ videos }) {
  const [metric, setMetric] = useState('views')
  const sorted = [...videos].sort((a, b) => parseFloat(b[metric]) - parseFloat(a[metric]))
  const max = parseFloat(sorted[0]?.[metric]) || 1
  return (
    <div className={styles.comparePanel}>
      <div className={styles.compareTabs}>
        {['views', 'likes', 'comments', 'engagement'].map(m => (
          <button key={m} className={metric === m ? styles.activeMetric : ''} onClick={() => setMetric(m)}>
            {m === 'views' ? 'Views' : m === 'likes' ? 'Likes' : m === 'comments' ? 'Comentários' : 'Engajamento'}
          </button>
        ))}
      </div>
      <div className={styles.compareRows}>
        {sorted.map((v, i) => (
          <div key={v.id} className={styles.compareRow}>
            <span className={styles.compareRank}>#{i + 1}</span>
            <img src={v.thumbnail} alt="" className={styles.compareThumb} />
            <div className={styles.compareInfo}>
              <p className={styles.compareTitle}>{v.title}</p>
              <MiniBar value={parseFloat(v[metric])} max={max} color={i === 0 ? '#15803d' : '#66a4db'} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Traffic sources ────────────────────────────────────────────────────────
function TrafficSources({ sources }) {
  if (!sources?.length) return null
  const max = sources[0]?.views || 1
  return (
    <div className={styles.trafficCard}>
      <p className={styles.chartCardLabel}>Fontes de Tráfego — 28 dias</p>
      <div className={styles.trafficRows}>
        {sources.map((s, i) => (
          <div key={i} className={styles.trafficRow}>
            <span className={styles.trafficLabel}>{TRAFFIC_LABELS[s.insightTrafficSourceType] || s.insightTrafficSourceType}</span>
            <div className={styles.trafficBar}>
              <div className={styles.trafficFill} style={{ width: `${(s.views / max) * 100}%` }} />
            </div>
            <span className={styles.trafficVal}>{formatViews(s.views)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Score breakdown row ────────────────────────────────────────────────────
function BreakRow({ label, value, max }) {
  return (
    <div className={styles.breakRow}>
      <span className={styles.breakLabel}>{label}</span>
      <div className={styles.breakBar}>
        <div className={styles.breakFill} style={{ width: `${Math.min((value / max) * 100, 100)}%` }} />
      </div>
      <span className={styles.breakVal}>{Math.round(value)}<span style={{ color: '#333', fontSize: 10 }}>/{max}</span></span>
    </div>
  )
}

// ── Metric card ────────────────────────────────────────────────────────────
function MetricCard({ icon, label, value, highlight, sub }) {
  return (
    <div className={`${styles.metricCard} ${highlight ? styles.metricHighlight : ''}`}>
      <div className={styles.metricIcon}>{icon}</div>
      <div className={styles.metricVal}>{value}</div>
      <div className={styles.metricLabel}>{label}</div>
      {sub && <div className={styles.metricSub}>{sub}</div>}
    </div>
  )
}

// ── Dashboard inline ───────────────────────────────────────────────────────
function VideoDashboard({ video, allVideos, channelNiche, onClose }) {
  const score    = useMemo(() => calcScore(video, allVideos), [video, allVideos])
  const [analysis, setAnalysis]   = useState(null)
  const [aiLoading, setAiLoading] = useState(true)
  const [aiError, setAiError]     = useState('')

  const runAnalysis = () => {
    setAnalysis(null); setAiLoading(true); setAiError('')
    analyzeSingleVideo(video, channelNiche)
      .then(raw => {
        if (!raw) throw new Error('Resposta vazia da API Gemini')
        const clean = raw.replace(/```json\n?|```/g, '').trim()
        const match = clean.match(/\{[\s\S]*\}/)
        const parsed = JSON.parse(match ? match[0] : clean)
        return parsed
      })
      .then(setAnalysis)
      .catch(err => {
        console.error('[Gemini] Erro:', err)
        setAiError(err.message || 'Erro desconhecido')
        setAnalysis({ error: true })
      })
      .finally(() => setAiLoading(false))
  }

  useEffect(() => { runAnalysis() }, [video.id])
  const sc = scoreColor(score)
  const views = parseInt(video.views) || 0
  const likes = parseInt(video.likes) || 0

  let viewPts = 0
  if (views >= 1_000_000) viewPts = 50
  else if (views >= 500_000) viewPts = 40
  else if (views >= 200_000) viewPts = 30
  else if (views >= 100_000) viewPts = 20
  else if (views >= 50_000)  viewPts = 10

  const engRatio = views > 0 ? likes / views : 0
  const engPts = engRatio >= 0.05 ? 30 : engRatio >= 0.03 ? 20 : engRatio >= 0.01 ? 10 : 0
  const dur = video.durationSeconds || 0
  const durPts = dur >= 240 && dur <= 1200 ? 20 : dur > 60 ? 10 : 0

  return (
    <div className={styles.dashboardPanel}>
      <button className={styles.backBtn} onClick={onClose}><ArrowLeft size={14} /> Voltar para lista</button>

      <div className={styles.dashHeader}>
        <div className={styles.dashThumbWrap}>
          <img src={video.thumbnail} alt={video.title} className={styles.dashThumb} />
          <span className={styles.dashDuration}>{video.durationFormatted}</span>
        </div>
        <div className={styles.dashInfo}>
          <p className={styles.dashChannel}>{video.channel}</p>
          <h2 className={styles.dashTitle}>{video.title}</h2>
          <p className={styles.dashDate}>{formatDate(video.publishedAt)}</p>
          <div className={styles.dashScoreBadge} style={{ color: sc, background: sc + '18', borderColor: sc + '44' }}>
            <Zap size={12} /> Score {score} — {scoreLabel(score)}
          </div>
        </div>
      </div>

      <div className={styles.metricCards}>
        <MetricCard icon={<Eye size={16} />}           label="Views"       value={formatViews(views)} />
        <MetricCard icon={<ThumbsUp size={16} />}      label="Likes"       value={formatViews(likes)} />
        <MetricCard icon={<MessageSquare size={16} />} label="Comentários" value={formatViews(parseInt(video.comments) || 0)} />
        <MetricCard icon={<TrendingUp size={16} />}    label="Engajamento" value={`${video.engagement}%`} highlight />
        <MetricCard icon={<Clock size={16} />}         label="Duração"     value={video.durationFormatted} />
        <MetricCard icon={<Zap size={16} />}           label="Views/dia"   value={formatViews(viewsPerDay(video))} />
      </div>

      <div className={styles.chartsRow}>
        <div className={styles.chartCard}>
          <p className={styles.chartCardLabel}>Tendência — últimos {allVideos.length} vídeos do canal</p>
          <Sparkline points={[...allVideos].reverse().map(v => v.views)} />
        </div>
        <div className={`${styles.chartCard} ${styles.chartRadar}`}>
          <p className={styles.chartCardLabel}>Métricas relativas ao canal</p>
          <RadarChart video={video} allVideos={allVideos} />
        </div>
      </div>

      <div className={styles.scoreBreakCard}>
        <p className={styles.chartCardLabel}>Composição do Score</p>
        <div className={styles.breakRows}>
          <BreakRow label="Views"                     value={viewPts} max={50} />
          <BreakRow label="Engajamento (likes/views)" value={engPts}  max={30} />
          <BreakRow label="Duração ideal (4–20 min)"  value={durPts}  max={20} />
        </div>
        <div className={styles.scoreTotalRow}>
          <span style={{ color: '#555', fontSize: 12 }}>Total</span>
          <span style={{ color: sc, fontWeight: 800, fontSize: 20 }}>{score}<span style={{ color: '#333', fontSize: 12, fontWeight: 400 }}>/100</span></span>
        </div>
      </div>

      <div className={styles.aiBlock}>
        <div className={styles.aiBlockHeader}>
          <Sparkles size={13} /> Análise IA
          {aiLoading && <Loader className={styles.spinSmall} size={13} />}
          {analysis?.error && <span className={styles.aiOfflineBadge}>Erro ao analisar</span>}
        </div>

        {aiLoading ? (
          <div className={styles.aiGrid}>
            {[1,2,3,4].map(i => (
              <div key={i} className={styles.aiSection}>
                <div className={styles.placeholderBlock} style={{ width: '40%', marginBottom: 8 }} />
                <div className={styles.placeholderBlock} />
              </div>
            ))}
          </div>
        ) : analysis && !analysis.error ? (
          <div className={styles.aiGrid}>
            <div className={styles.aiSection}>
              <p className={styles.aiSectionLabel}>📊 Performance</p>
              <p style={{ fontSize: 13, color: '#333', lineHeight: 1.6, margin: 0 }}>{analysis.performance}</p>
            </div>

            <div className={styles.aiSection}>
              <p className={styles.aiSectionLabel}>⚡ Gatilhos Emocionais</p>
              <div className={styles.tagContainer}>
                {analysis.triggers?.map(t => <span key={t} className={styles.tag}>{t}</span>)}
              </div>
            </div>

            <div className={styles.aiSection}>
              <p className={styles.aiSectionLabel}>🎯 Títulos Sugeridos</p>
              <div className={styles.titlesGrid}>
                {analysis.titles?.map((t, i) => (
                  <div key={i} className={styles.titleChip}>
                    <Star size={11} color="#b45309" />
                    <span style={{ flex: 1, fontSize: 13, color: '#111' }}>{t}</span>
                    <button className={styles.copyBtn} onClick={() => navigator.clipboard.writeText(t)}>Copiar</button>
                  </div>
                ))}
              </div>
            </div>

            <div className={styles.aiSection}>
              <p className={styles.aiSectionLabel}>🏷️ Tags Recomendadas</p>
              <div className={styles.tagContainer}>
                {analysis.tagsToAdd?.map(tag => (
                  <span key={tag} className={styles.tag} style={{ background: 'rgba(21,128,61,0.08)', color: '#15803d' }}>#{tag}</span>
                ))}
              </div>
            </div>

            <div className={`${styles.aiSection} ${styles.aiSectionFull}`}>
              <p className={styles.aiSectionLabel}>💡 Melhorias Detalhadas</p>
              <div className={styles.improvementsList}>
                {analysis.improvements?.map((item, i) => (
                  <div key={i} className={styles.improvementItem}>
                    <span className={styles.improvementNum}>{i + 1}</span>
                    <p style={{ margin: 0, fontSize: 13, color: '#333', lineHeight: 1.6 }}>{item}</p>
                  </div>
                ))}
              </div>
            </div>

            {analysis.descriptionTips && (
              <div className={styles.aiSection}>
                <p className={styles.aiSectionLabel}>📝 Dicas de Descrição</p>
                <p style={{ fontSize: 13, color: '#333', lineHeight: 1.6, margin: 0 }}>{analysis.descriptionTips}</p>
              </div>
            )}
          </div>
        ) : (
          <div className={styles.aiSection} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p style={{ color: '#dc2626', fontSize: 13, margin: 0 }}>
              Erro ao analisar: <code style={{ fontSize: 12, background: '#fef2f2', padding: '2px 6px', borderRadius: 4 }}>{aiError || 'Erro desconhecido'}</code>
            </p>
            <button onClick={runAnalysis} style={{ alignSelf: 'flex-start', padding: '6px 14px', background: '#66a4db', color: '#fff', border: 'none', borderRadius: 999, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 700 }}>
              Tentar novamente
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Stat card ──────────────────────────────────────────────────────────────
function StatCard({ icon, label, value, color, sub }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon}>{icon}</div>
      <div>
        <div className={styles.statValue} style={color ? { color } : {}}>{value ?? '—'}</div>
        <div className={styles.statLabel}>{label}</div>
        {sub && <div className={styles.statSub}>{sub}</div>}
      </div>
    </div>
  )
}

// ── Ask Canal ─────────────────────────────────────────────────────────────
const CHANNEL_CHAT_KEY = 'channel_chat_history'
const CHANNEL_INIT_MSG = { role: 'model', parts: [{ text: 'Olá! Sou seu analista de canal. Pergunte sobre performance, padrões dos seus vídeos ou sugestões de melhoria.' }] }

function ChannelChat({ stats, videos, niche }) {
  const [open,     setOpen]     = useState(false)
  const [messages, setMessages] = useState(() => {
    try { const s = localStorage.getItem(CHANNEL_CHAT_KEY); return s ? JSON.parse(s) : [CHANNEL_INIT_MSG] } catch { return [CHANNEL_INIT_MSG] }
  })
  const [input,   setInput]   = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    try { localStorage.setItem(CHANNEL_CHAT_KEY, JSON.stringify(messages)) } catch {}
  }, [messages])

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight)
  }, [messages, open])

  const send = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    const userMsg = { role: 'user', parts: [{ text: input }] }
    const history = [...messages, userMsg]
    setMessages(history)
    setInput('')
    setLoading(true)
    try {
      const reply = await chatWithChannelAI(history, { stats, videos, niche })
      setMessages([...history, { role: 'model', parts: [{ text: reply }] }])
    } catch (err) {
      setMessages([...history, { role: 'model', parts: [{ text: 'Erro: ' + err.message }] }])
    }
    setLoading(false)
  }

  return (
    <div className={styles.askCanalWrap}>
      <button className={styles.askCanalToggle} onClick={() => setOpen(v => !v)}>
        <Bot size={15} /> Ask Canal — Pergunte sobre seu canal
        {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>

      {open && (
        <div className={styles.askCanalBody}>
          <div className={styles.askCanalMessages} ref={scrollRef}>
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? styles.askUserRow : styles.askBotRow}>
                <div className={styles.askBubble}>{m.parts[0].text}</div>
              </div>
            ))}
            {loading && <div className={styles.askBotRow}><Loader className={styles.spinSmall} size={14} /></div>}
          </div>
          <form className={styles.askCanalInput} onSubmit={send}>
            <button type="button" className={styles.askClear} onClick={() => setMessages([CHANNEL_INIT_MSG])} title="Limpar"><Trash2 size={13} /></button>
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Ex: qual meu vídeo com melhor engajamento?" />
            <button type="submit" disabled={loading}><Send size={14} /></button>
          </form>
        </div>
      )}
    </div>
  )
}

// ── Componente principal ───────────────────────────────────────────────────
export function AnalyticsDashboard({ channelHandle = '@Snowlessweasel', channelNiche = 'horror' }) {
  const [stats, setStats]         = useState(null)
  const [videos, setVideos]       = useState([])
  const [filtered, setFiltered]   = useState([])
  const [activeTab, setActiveTab] = useState('todos')
  const [view, setView]           = useState('list')
  const [selected, setSelected]   = useState(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState('')

  // Analytics API state
  const [token, setToken]               = useState(() => getToken())
  const [overview, setOverview]         = useState(null)
  const [dailyViews, setDailyViews]     = useState([])
  const [trafficSrc, setTrafficSrc]     = useState([])
  const [analyticsLoading, setALoading] = useState(false)
  const [analyticsError, setAError]     = useState('')

  const CACHE_KEY = `analytics_cache_${channelHandle.replace('@', '')}`

  // Captura token do redirect OAuth
  useEffect(() => {
    const t = extractTokenFromUrl()
    if (t) setToken(t)
  }, [])

  // Carrega dados do canal (Data API)
  useEffect(() => { loadData() }, [channelHandle])

  // Carrega dados do Analytics quando autenticado
  useEffect(() => {
    if (!token) return
    loadAnalytics()
  }, [token])

  const loadData = async () => {
    setLoading(true); setError(''); setSelected(null)
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) {
      const p = JSON.parse(cached)
      setStats(p.stats); setVideos(p.videos); filterBy(p.videos, 'todos')
      setLoading(false); return
    }
    try {
      const [s, v] = await Promise.all([
        getChannelStats(channelHandle),
        getRecentVideos(channelHandle, 50),
      ])
      localStorage.setItem(CACHE_KEY, JSON.stringify({ stats: s, videos: v }))
      setStats(s); setVideos(v); filterBy(v, 'todos')
    } catch { setError('Erro ao carregar dados do canal.') }
    finally { setLoading(false) }
  }

  const loadAnalytics = async () => {
    setALoading(true); setAError('')
    try {
      const [ov, daily, traffic] = await Promise.all([
        fetchOverview(token),
        fetchDailyViews(token),
        fetchTrafficSources(token),
      ])
      setOverview(ov)
      setDailyViews(daily)
      setTrafficSrc(traffic)
    } catch (e) {
      if (e.message === 'TOKEN_EXPIRED') { clearToken(); setToken(null) }
      setAError('Erro ao carregar Analytics. Tente reconectar.')
    } finally { setALoading(false) }
  }

  const filterBy = (all, tab) => {
    setActiveTab(tab)
    if (tab === 'longos')      setFiltered(all.filter(v => v.durationSeconds > 60))
    else if (tab === 'shorts') setFiltered(all.filter(v => v.durationSeconds <= 60))
    else setFiltered(all)
  }

  const refresh = () => { localStorage.removeItem(CACHE_KEY); loadData() }

  const disconnect = () => { clearToken(); setToken(null); setOverview(null); setDailyViews([]); setTrafficSrc([]) }

  if (loading) return (
    <div className={styles.centerState}><Loader className={styles.spin} size={40} /><p>Carregando Analytics...</p></div>
  )
  if (error) return (
    <div className={styles.centerState}><AlertTriangle size={32} color="#f87171" /><p>{error}</p></div>
  )

  if (selected) return (
    <div className={styles.container}>
      <VideoDashboard video={selected} allVideos={videos} channelNiche={channelNiche} onClose={() => setSelected(null)} />
    </div>
  )

  const avgViews = videos.length ? Math.round(videos.reduce((s, v) => s + v.views, 0) / videos.length) : 0
  const maxViews = Math.max(...filtered.map(v => v.views), 1)
  const sparkPoints = dailyViews.length
    ? dailyViews.map(d => d.views)
    : [...videos].reverse().map(v => v.views)

  return (
    <div className={styles.container}>

      {/* Banner de autenticação Analytics */}
      {!token ? (
        <div className={styles.authBanner}>
          <div className={styles.authBannerText}>
            <span className={styles.authBannerTitle}>Conectar YouTube Analytics</span>
            <span className={styles.authBannerSub}>Veja Watch Time, Retenção e Fontes de Tráfego do seu canal</span>
          </div>
          <button className={styles.authBtn} onClick={startOAuth}>
            <LogIn size={14} /> Conectar com Google
          </button>
        </div>
      ) : (
        <div className={styles.authConnected}>
          <CheckCircle size={14} color="#4ade80" />
          <span>YouTube Analytics conectado</span>
          {analyticsLoading && <Loader className={styles.spinSmall} size={13} />}
          {analyticsError && <span className={styles.authErr}>{analyticsError}</span>}
          <button className={styles.disconnectBtn} onClick={disconnect}><LogOut size={12} /> Desconectar</button>
        </div>
      )}

      {/* Stats Analytics (28 dias) — só quando autenticado */}
      {token && overview && (
        <div className={styles.analyticsGrid}>
          <StatCard icon={<Watch size={18} />}      label="Watch Time (28d)"   value={fmtWatchTime(overview.watchMinutes)} color="#a78bfa" />
          <StatCard icon={<Clock size={18} />}      label="Duração Média"      value={fmtDuration(overview.avgDuration)}   color="#60a5fa" />
          <StatCard icon={<TrendingUp size={18} />} label="Inscritos Ganhos"   value={`+${overview.subsGained}`}          color="#4ade80" />
          <StatCard icon={<Users size={18} />}      label="Inscritos Perdidos" value={`-${overview.subsLost}`}            color="#f87171" />
        </div>
      )}

      {/* Stats gerais do canal (Data API) */}
      <div className={styles.statsGrid}>
        <StatCard icon={<Users size={18} />}      label="Inscritos"      value={formatViews(stats?.statistics?.subscriberCount)} />
        <StatCard icon={<TrendingUp size={18} />} label="Views Totais"   value={formatViews(stats?.statistics?.viewCount)} />
        <StatCard icon={<Eye size={18} />}        label="Média de Views" value={formatViews(avgViews)} />
        <StatCard icon={<Target size={18} />}     label="Vídeos"         value={videos.length} />
        <StatCard icon={<Award size={18} />}      label="Melhor Score"
          value={videos.length ? calcScore(videos.reduce((a, b) => calcScore(b, videos) > calcScore(a, videos) ? b : a), videos) : '—'}
          color="#4ade80"
        />
      </div>

      {/* Sparkline + Traffic Sources */}
      <div className={token && trafficSrc.length ? styles.trendTrafficRow : ''}>
        <div className={styles.trendBox}>
          <p className={styles.trendLabel}>
            {dailyViews.length ? 'Views diárias — últimos 28 dias (Analytics)' : `Tendência de Views — últimos ${videos.length} vídeos`}
          </p>
          <Sparkline points={sparkPoints} />
        </div>
        {token && trafficSrc.length > 0 && <TrafficSources sources={trafficSrc} />}
      </div>

      {/* Controles */}
      <div className={styles.header}>
        <div className={styles.tabs}>
          {['todos', 'longos', 'shorts'].map(t => (
            <button key={t} className={activeTab === t ? styles.activeTab : ''} onClick={() => filterBy(videos, t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={`${styles.viewBtn} ${view === 'list' ? styles.viewActive : ''}`} onClick={() => setView('list')}>Lista</button>
          <button className={`${styles.viewBtn} ${view === 'compare' ? styles.viewActive : ''}`} onClick={() => setView('compare')}>
            <BarChart2 size={14} /> Comparar
          </button>
          <button onClick={refresh} className={styles.refreshBtn}><RefreshCw size={14} /></button>
        </div>
      </div>

      {/* Lista ou Comparação */}
      {view === 'compare' ? (
        <ComparePanel videos={filtered} />
      ) : (
        <div className={styles.videoTable}>
          <div className={styles.tableHeader}>
            <span>Vídeo</span><span>Score</span><span>Views</span><span>Likes</span><span>Engaj.</span><span>Views/dia</span>
          </div>
          {filtered.map(video => {
            const score = calcScore(video, videos)
            return (
              <div key={video.id} className={styles.tableRow} onClick={() => setSelected(video)}>
                <div className={styles.thumbCell}>
                  <div className={styles.thumbImgWrap}>
                    <img src={video.thumbnail} alt="" />
                    <span className={styles.duration}>{video.durationFormatted}</span>
                  </div>
                  <div className={styles.thumbInfo}>
                    <p className={styles.rowTitle}>{video.title}</p>
                    <p className={styles.rowDate}>{formatDate(video.publishedAt)}</p>
                  </div>
                </div>
                <div className={styles.scoreCell}>
                  <div className={styles.scoreBadge} style={{ background: scoreColor(score) + '18', color: scoreColor(score), borderColor: scoreColor(score) + '44' }}>
                    {score}<span style={{ fontSize: 9 }}>{scoreLabel(score)}</span>
                  </div>
                </div>
                <div className={styles.metricCell}><MiniBar value={video.views} max={maxViews} /></div>
                <div className={styles.metricCell} style={{ fontSize: 13, textAlign: 'center' }}>{formatViews(video.likes)}</div>
                <div className={styles.engCell} style={{ color: parseFloat(video.engagement) > 5 ? '#4ade80' : '#ccc' }}>{video.engagement}%</div>
                <div className={styles.metricCell} style={{ fontSize: 12, textAlign: 'center', color: '#888' }}>{formatViews(viewsPerDay(video))}/d</div>
              </div>
            )
          })}
        </div>
      )}

      {/* Ask Canal */}
      {videos.length > 0 && <ChannelChat stats={stats} videos={videos} niche={channelNiche} />}
    </div>
  )
}
