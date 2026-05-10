// src/components/VideoCard.jsx
import { useState } from 'react'
import { Eye, ShieldAlert, ChevronDown, ChevronUp, Zap, Copy, Check, TrendingUp, Calendar, ExternalLink } from 'lucide-react'
import { formatViews, formatDate, isBrainrot } from '../services/youtube'
import { analyzeCompetitorVideo } from '../services/gemini'
import styles from './VideoCard.module.css'

// ── Score "vale replicar?" ─────────────────────────────────────────────────
function calcScore(video) {
  const views = video.views || 0
  const likes = video.likes || 0
  const dur   = video.durationSeconds || 0
  let score = 0

  // Views: até 50 pts (calibrado para nicho Roblox BR)
  if (views >= 500_000) score += 50
  else if (views >= 200_000) score += 40
  else if (views >= 100_000) score += 30
  else if (views >= 50_000)  score += 20
  else if (views >= 20_000)  score += 12
  else if (views >= 10_000)  score += 5

  // Engajamento (likes/views): até 30 pts
  const eng = views > 0 ? likes / views : 0
  if (eng >= 0.05) score += 30
  else if (eng >= 0.03) score += 22
  else if (eng >= 0.015) score += 14
  else if (eng >= 0.005) score += 7

  // Duração ideal 4–20 min: até 20 pts
  if (dur >= 240 && dur <= 1200) score += 20
  else if (dur > 60)             score += 10

  return Math.min(score, 100)
}

function scoreStyle(s) {
  if (s >= 65) return { color: '#15803d', bg: '#f0fdf4', label: 'Vale replicar' }
  if (s >= 35) return { color: '#b45309', bg: '#fffbeb', label: 'Potencial médio' }
  return { color: '#dc2626', bg: '#fef2f2', label: 'Baixo potencial' }
}

function viewsPerDay(video) {
  const days = Math.max(1, (Date.now() - new Date(video.publishedAt)) / 86400000)
  return Math.round((video.views || 0) / days)
}

function engColor(eng) {
  const e = parseFloat(eng) || 0
  if (e >= 5) return '#15803d'
  if (e >= 2) return '#b45309'
  return '#94a3b8'
}

// ── Análise rápida (expansível) ───────────────────────────────────────────
function QuickAnalysis({ video }) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied,  setCopied]  = useState(null)

  useState(() => {
    analyzeCompetitorVideo(video)
      .then(raw => {
        const clean = raw.replace(/```json\n?|```/g, '').trim()
        const match = clean.match(/\{[\s\S]*\}/)
        setData(JSON.parse(match ? match[0] : clean))
      })
      .catch(() => setData({ error: true }))
      .finally(() => setLoading(false))
  }, [])

  const copy = (text, key) => {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1800)
  }

  return (
    <div className={styles.analysis} onClick={e => e.stopPropagation()}>
      {loading && <p className={styles.analysisMsg}>Analisando com IA…</p>}
      {data?.error && <p className={styles.analysisErr}>Erro ao analisar. Verifique a chave Gemini.</p>}
      {data && !data.error && (
        <>
          {data.whyViral && (
            <div className={styles.aSection}>
              <span className={styles.aLabel}>⚡ Por que viralizou</span>
              <p>{data.whyViral}</p>
            </div>
          )}
          {data.triggers?.length > 0 && (
            <div className={styles.aSection}>
              <span className={styles.aLabel}>🎯 Gatilhos</span>
              <div className={styles.aTags}>
                {data.triggers.map(t => <span key={t} className={styles.aTag}>{t}</span>)}
              </div>
            </div>
          )}
          {data.replicateTitle && (
            <div className={styles.aSection}>
              <span className={styles.aLabel}>✏️ Título para replicar</span>
              <div className={styles.aTitleRow}>
                <p>{data.replicateTitle}</p>
                <button className={styles.aCopy} onClick={() => copy(data.replicateTitle, 'title')}>
                  {copied === 'title' ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </div>
          )}
          {data.goldTags?.length > 0 && (
            <div className={styles.aSection}>
              <span className={styles.aLabel}>🏷️ Tags de ouro</span>
              <div className={styles.aTags}>
                {data.goldTags.map(t => <span key={t} className={`${styles.aTag} ${styles.aTagGreen}`}>#{t}</span>)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Card ──────────────────────────────────────────────────────────────────
export function VideoCard({ video, selected, onSelect }) {
  const [expanded, setExpanded] = useState(false)

  const blocked = isBrainrot(video)
  const score   = calcScore(video)
  const ss      = scoreStyle(score)
  const vpd     = viewsPerDay(video)

  return (
    <div
      className={`${styles.card} ${selected ? styles.selected : ''} ${blocked ? styles.blocked : ''}`}
      onClick={() => !blocked && onSelect(video)}
    >
      {blocked && (
        <div className={styles.blockedBadge}><ShieldAlert size={11} /> Brainrot</div>
      )}

      {/* Thumbnail */}
      <div className={styles.thumb}>
        <img src={video.thumbnail} alt={video.title} loading="lazy" />
        <span className={styles.duration}>{video.durationFormatted}</span>
        <div className={styles.scorePill} style={{ background: ss.bg, color: ss.color }}>
          <Zap size={9} /> {score}
        </div>
      </div>

      {/* Corpo */}
      <div className={styles.body}>
        <p className={styles.channel}>{video.channel}</p>
        <h3 className={styles.title}>{video.title}</h3>

        {/* Métricas */}
        <div className={styles.metrics}>
          <span className={styles.metricItem}>
            <Eye size={11} /> {formatViews(video.views)}
          </span>
          <span className={styles.metricItem} style={{ color: engColor(video.engagement) }}>
            <TrendingUp size={11} /> {video.engagement}%
          </span>
          <span className={styles.metricItem}>
            <Calendar size={11} /> {formatViews(vpd)}/dia
          </span>
        </div>

        {/* Barra de score */}
        <div className={styles.scoreTrack}>
          <div className={styles.scoreFill} style={{ width: `${score}%`, background: ss.color }} />
        </div>
        <div className={styles.scoreLabel} style={{ color: ss.color }}>{ss.label}</div>

        {/* Tags */}
        {video.tags?.length > 0 && (
          <div className={styles.tags}>
            {video.tags.slice(0, 3).map(t => <span key={t} className={styles.tag}>#{t}</span>)}
          </div>
        )}

        {/* Botões de ação */}
        <div className={styles.actionRow}>
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.ytBtn}
            onClick={e => e.stopPropagation()}
          >
            <ExternalLink size={11} /> YouTube
          </a>
          {!blocked && (
            <button className={styles.expandBtn} onClick={e => { e.stopPropagation(); setExpanded(v => !v) }}>
              {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              {expanded ? 'Fechar' : 'Análise IA'}
            </button>
          )}
        </div>
      </div>

      {expanded && <QuickAnalysis video={video} />}
    </div>
  )
}
