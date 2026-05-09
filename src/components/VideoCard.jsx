// src/components/VideoCard.jsx
import { useState } from 'react'
import { Eye, Clock, ShieldAlert, ChevronDown, ChevronUp, Zap, Copy, Check } from 'lucide-react'
import { formatViews, formatDate, isBrainrot, isShort } from '../services/youtube'
import { analyzeCompetitorVideo } from '../services/gemini'
import styles from './VideoCard.module.css'

// ── Score "vale replicar?" ─────────────────────────────────────────────────
function calcReplicateScore(video) {
  const views  = parseInt(video.views) || 0
  const likes  = parseInt(video.likes) || 0
  const dur    = video.durationSeconds || 0

  // views: até 50pts
  let score = 0
  if (views >= 1_000_000) score += 50
  else if (views >= 500_000) score += 40
  else if (views >= 200_000) score += 30
  else if (views >= 100_000) score += 20
  else if (views >= 50_000)  score += 10

  // engajamento (likes/views): até 30pts
  const eng = views > 0 ? likes / views : 0
  if (eng >= 0.05) score += 30
  else if (eng >= 0.03) score += 20
  else if (eng >= 0.01) score += 10

  // duração ideal (4–20 min): até 20pts
  if (dur >= 240 && dur <= 1200) score += 20
  else if (dur > 60 && dur < 240) score += 10

  return Math.min(score, 100)
}

function scoreLabel(s) {
  if (s >= 75) return { text: 'Vale replicar!', color: '#15803d', bg: '#f0fdf4' }
  if (s >= 45) return { text: 'Potencial médio', color: '#b45309', bg: '#fffbeb' }
  return { text: 'Baixo potencial', color: '#dc2626', bg: '#fef2f2' }
}

// ── Breakdown inline ───────────────────────────────────────────────────────
function Breakdown({ video, onClose }) {
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading]   = useState(false)
  const [copied, setCopied]     = useState(null)

  const load = async () => {
    if (analysis || loading) return
    setLoading(true)
    try {
      const raw   = await analyzeCompetitorVideo(video)
      const clean = raw.replace(/```json|```/g, '').trim()
      const match = clean.match(/\{[\s\S]*\}/)
      setAnalysis(JSON.parse(match ? match[0] : clean))
    } catch {
      setAnalysis({ error: true })
    } finally {
      setLoading(false)
    }
  }

  // Carrega ao montar
  useState(() => { load() }, [])

  const copy = (text, key) => {
    navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(null), 1800)
  }

  return (
    <div className={styles.breakdown} onClick={e => e.stopPropagation()}>
      {loading && <p className={styles.bdLoading}>Analisando com IA...</p>}

      {analysis?.error && (
        <p className={styles.bdError}>Erro ao analisar. Tente novamente.</p>
      )}

      {analysis && !analysis.error && (
        <>
          {/* Por que viralizou */}
          {analysis.whyViral && (
            <div className={styles.bdSection}>
              <span className={styles.bdLabel}>⚡ Por que viralizou</span>
              <p>{analysis.whyViral}</p>
            </div>
          )}

          {/* Gatilhos emocionais */}
          {analysis.triggers?.length > 0 && (
            <div className={styles.bdSection}>
              <span className={styles.bdLabel}>🎯 Gatilhos usados</span>
              <div className={styles.bdTags}>
                {analysis.triggers.map(t => (
                  <span key={t} className={styles.bdTag}>{t}</span>
                ))}
              </div>
            </div>
          )}

          {/* Título sugerido para replicar */}
          {analysis.replicateTitle && (
            <div className={styles.bdSection}>
              <span className={styles.bdLabel}>✏️ Título para replicar</span>
              <div className={styles.bdTitleRow}>
                <p>{analysis.replicateTitle}</p>
                <button className={styles.bdCopy} onClick={() => copy(analysis.replicateTitle, 'title')}>
                  {copied === 'title' ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </div>
          )}

          {/* Tags de ouro */}
          {analysis.goldTags?.length > 0 && (
            <div className={styles.bdSection}>
              <span className={styles.bdLabel}>🏷️ Tags de ouro</span>
              <div className={styles.bdTags}>
                {analysis.goldTags.map(t => (
                  <span key={t} className={`${styles.bdTag} ${styles.bdTagGreen}`}>#{t}</span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Card principal ─────────────────────────────────────────────────────────
export function VideoCard({ video, selected, onSelect }) {
  const [expanded, setExpanded] = useState(false)

  const brainrot = isBrainrot(video)
  const short    = isShort(video)
  const blocked  = brainrot

  const score = calcReplicateScore(video)
  const label = scoreLabel(score)

  const toggleBreakdown = (e) => {
    e.stopPropagation()
    setExpanded(v => !v)
  }

  return (
    <div
      className={`${styles.card} ${selected ? styles.selected : ''} ${blocked ? styles.blocked : ''}`}
      onClick={() => !blocked && onSelect(video)}
    >
      {blocked && (
        <div className={styles.blockedBadge}>
          <ShieldAlert size={11} /> Brainrot
        </div>
      )}

      {/* Thumbnail */}
      <div className={styles.thumb}>
        <img src={video.thumbnail} alt={video.title} loading="lazy" />
        <span className={styles.duration}>{video.durationFormatted}</span>

        {/* Score badge sobre a thumb */}
        <div className={styles.scoreBadge} style={{ background: label.bg, color: label.color }}>
          <Zap size={9} />
          {score}
        </div>
      </div>

      {/* Body */}
      <div className={styles.body}>
        <p className={styles.channel}>{video.channel}</p>
        <h3 className={styles.title}>{video.title}</h3>

        <div className={styles.meta}>
          <span><Eye size={11} /> {formatViews(video.views)}</span>
          <span><Clock size={11} /> {formatDate(video.publishedAt)}</span>
        </div>

        {/* Score bar */}
        <div className={styles.scoreBar}>
          <div className={styles.scoreBarFill} style={{ width: `${score}%`, background: label.color }} />
        </div>
        <div className={styles.scoreLabel} style={{ color: label.color }}>{label.text}</div>

        {/* Tags */}
        {video.tags?.length > 0 && (
          <div className={styles.tags}>
            {video.tags.slice(0, 3).map(tag => (
              <span key={tag} className={styles.tag}>#{tag}</span>
            ))}
          </div>
        )}

        {/* Botão de breakdown */}
        {!blocked && (
          <button className={styles.breakdownBtn} onClick={toggleBreakdown}>
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {expanded ? 'Fechar análise' : 'Ver análise rápida'}
          </button>
        )}
      </div>

      {/* Breakdown inline */}
      {expanded && <Breakdown video={video} />}
    </div>
  )
}