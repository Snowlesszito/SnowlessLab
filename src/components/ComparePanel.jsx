// src/components/ComparePanel.jsx
import { Trophy, TrendingUp, Eye, Film } from 'lucide-react'
import { formatViews } from '../services/youtube'
import styles from './ComparePanel.module.css'

function calcStats(videos) {
  if (!videos?.length) return { total: 0, avgViews: 0, avgEngagement: 0, avgDuration: 0 }
  const total = videos.length
  const avgViews = Math.round(videos.reduce((s, v) => s + (v.views || 0), 0) / total)
  const avgEngagement = (videos.reduce((s, v) => s + (parseFloat(v.engagement) || 0), 0) / total).toFixed(2)
  const avgDuration = Math.round(videos.reduce((s, v) => s + (v.durationSeconds || 0), 0) / total)
  return { total, avgViews, avgEngagement, avgDuration }
}

function fmtDuration(s) {
  const m = Math.floor(s / 60)
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}min`
  return `${m} min`
}

function Winner({ isA }) {
  return <span className={isA ? styles.winA : styles.winB}>{isA ? 'A' : 'B'}</span>
}

function StatRow({ label, icon: Icon, valA, valB, higherWins = true }) {
  const aNum = parseFloat(String(valA).replace(/[^0-9.]/g, ''))
  const bNum = parseFloat(String(valB).replace(/[^0-9.]/g, ''))
  const aWins = higherWins ? aNum >= bNum : aNum <= bNum
  const tie = aNum === bNum

  return (
    <div className={styles.statRow}>
      <div className={styles.statLabel}><Icon size={13} /> {label}</div>
      <div className={`${styles.statVal} ${!tie && aWins ? styles.winner : ''}`}>{valA}</div>
      <div className={styles.statMid}>{!tie && <Winner isA={aWins} />}</div>
      <div className={`${styles.statVal} ${!tie && !aWins ? styles.winner : ''}`}>{valB}</div>
    </div>
  )
}

function VideoList({ videos }) {
  const top = (videos || []).slice(0, 8)
  return (
    <div className={styles.videoList}>
      {top.map((v, i) => (
        <a key={v.id} href={v.url} target="_blank" rel="noopener noreferrer" className={styles.videoRow}>
          <span className={styles.rank}>{i + 1}</span>
          <img src={v.thumbnail} alt="" className={styles.thumb} />
          <div className={styles.videoInfo}>
            <p className={styles.videoTitle}>{v.title}</p>
            <span className={styles.videoMeta}>
              <Eye size={10} /> {formatViews(v.views)} · {v.engagement}% eng · {v.durationFormatted}
            </span>
          </div>
        </a>
      ))}
    </div>
  )
}

function KeywordCloud({ keywords, otherKeywords }) {
  const otherWords = new Set((otherKeywords || []).map(k => k.word))
  return (
    <div className={styles.kwCloud}>
      {(keywords || []).slice(0, 20).map(k => (
        <span key={k.word} className={`${styles.kw} ${otherWords.has(k.word) ? styles.kwShared : styles.kwUnique}`}>
          {k.word} <em>{k.count}</em>
        </span>
      ))}
    </div>
  )
}

export function ComparePanel({ searchA, searchB }) {
  const statsA = calcStats(searchA.categories?.all)
  const statsB = calcStats(searchB.categories?.all)

  return (
    <div className={styles.panel}>
      {/* Cabeçalho */}
      <div className={styles.header}>
        <div className={styles.labelA}>📌 {searchA.label}</div>
        <div className={styles.vs}>VS</div>
        <div className={styles.labelB}>🔍 {searchB.label}</div>
      </div>

      {/* Stats */}
      <div className={styles.section}>
        <h4 className={styles.sectionTitle}><Trophy size={14} /> Métricas gerais</h4>
        <StatRow label="Total de vídeos" icon={Film}      valA={statsA.total}          valB={statsB.total} />
        <StatRow label="Views médias"    icon={Eye}       valA={formatViews(statsA.avgViews)} valB={formatViews(statsB.avgViews)} />
        <StatRow label="Engajamento"     icon={TrendingUp} valA={`${statsA.avgEngagement}%`} valB={`${statsB.avgEngagement}%`} />
        <StatRow label="Duração média"   icon={Film}      valA={fmtDuration(statsA.avgDuration)} valB={fmtDuration(statsB.avgDuration)} />
      </div>

      {/* Top vídeos */}
      <div className={styles.columns}>
        <div className={styles.col}>
          <h4 className={styles.colTitle}>Top vídeos — A</h4>
          <VideoList videos={searchA.categories?.all} />
        </div>
        <div className={styles.divider} />
        <div className={styles.col}>
          <h4 className={styles.colTitle}>Top vídeos — B</h4>
          <VideoList videos={searchB.categories?.all} />
        </div>
      </div>

      {/* Keywords */}
      <div className={styles.columns}>
        <div className={styles.col}>
          <h4 className={styles.colTitle}>Keywords — A <span className={styles.legend}><span className={styles.kwUnique}>único</span> <span className={styles.kwShared}>comum</span></span></h4>
          <KeywordCloud keywords={searchA.keywords} otherKeywords={searchB.keywords} />
        </div>
        <div className={styles.divider} />
        <div className={styles.col}>
          <h4 className={styles.colTitle}>Keywords — B <span className={styles.legend}><span className={styles.kwUnique}>único</span> <span className={styles.kwShared}>comum</span></span></h4>
          <KeywordCloud keywords={searchB.keywords} otherKeywords={searchA.keywords} />
        </div>
      </div>
    </div>
  )
}
