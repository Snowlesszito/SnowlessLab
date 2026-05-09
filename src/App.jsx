// src/App.jsx
import { useState, useEffect } from 'react'
import { Search, LayoutGrid, Tags, Sparkles, Shield, TrendingUp, Youtube, MessageSquare, LineChart, Flame } from 'lucide-react'
import { useYouTube } from './hooks/useYouTube'
import { VideoCard } from './components/VideoCard'
import { KeywordsPanel } from './components/KeywordsPanel'
import { ContentGenerator } from './components/ContentGenerator'
import { GeminiChat } from './components/GeminiChat'
import { AnalyticsDashboard } from './components/AnalyticsDashboard'
import { COUNTRIES } from './services/youtube'
import { GAMES } from './hooks/useYouTube'
import styles from './App.module.css'


export default function App() {
  const [tab, setTab] = useState('videos')
  const [query, setQuery] = useState('')
  const [channelHandle, setChannelHandle] = useState('@Snowlessweasel')
  const [lastVideoLink, setLastVideoLink] = useState('')
  const [selectedVideo, setSelectedVideo] = useState(null)

  const { categories, keywords, loading, demoMode, filters, search, updateFilter, toggleFilter, loadDemo } = useYouTube()

  useEffect(() => {
    if (channelHandle) {
      import('./services/youtube')
        .then(({ getMyLatestVideo }) => getMyLatestVideo(channelHandle))
        .then(setLastVideoLink)
    }
  }, [channelHandle])

  const handleSearch = (e) => {
    e?.preventDefault()
    const q = query.trim()
    if (q) search(q)
  }

  const handleTrending = () => {
    setQuery('')
    search('gameplay trending')
  }

  const handleSelectVideo = (video) => {
    setSelectedVideo(video)
    setTab('generate')
  }

  const currentVideos = categories.medium.length > 0
    ? categories.medium
    : categories.long

  return (
    <div className={styles.root}>
      {/* SIDEBAR */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <Youtube size={24} color="#66a4db" />
          <div>
            <p className={styles.logoTitle}>Snowless Lab</p>
            <p className={styles.logoSub}>v2.0</p>
          </div>
        </div>

        <div className={styles.sideSection}>
          <p className={styles.sideLabel}>MEU CANAL</p>
          <input
            className={styles.sideInput}
            value={channelHandle}
            onChange={e => setChannelHandle(e.target.value)}
            placeholder="@seucanal"
          />
        </div>

        <div className={styles.sideSection}>
          <p className={styles.sideLabel}>PESQUISA DE CONCORRÊNCIA</p>

          <select
            className={styles.sideSelect}
            value={filters.game}
            onChange={e => updateFilter('game', e.target.value)}
          >
            {GAMES.map(g => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>

          <select
            className={styles.sideSelect}
            value={filters.regionCode}
            onChange={e => updateFilter('regionCode', e.target.value)}
          >
            {COUNTRIES.map(c => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>

          <div style={{ margin: '12px 0 8px' }}>
            <label style={{ fontSize: '11px', color: '#666', display: 'block', marginBottom: '4px' }}>
              Views mínimas
            </label>
            <input
              type="number"
              className={styles.sideInput}
              value={filters.minViews}
              onChange={e => updateFilter('minViews', parseInt(e.target.value) || 0)}
            />
          </div>

          <select
            className={styles.sideSelect}
            value={filters.periodDays}
            onChange={e => updateFilter('periodDays', parseInt(e.target.value))}
          >
            <option value={3}>Últimos 3 dias</option>
            <option value={7}>Última semana</option>
            <option value={14}>Últimos 14 dias</option>
            <option value={30}>Último mês</option>
          </select>

          <button
            className={`${styles.filterBtn} ${filters.blockBrainrot ? styles.filterDanger : ''}`}
            onClick={() => toggleFilter('blockBrainrot')}
          >
            <Shield size={13} /> Bloquear Brainrot
          </button>

          <button
            className={styles.filterBtn}
            onClick={loadDemo}
            style={demoMode ? { borderColor: '#f59e0b', color: '#f59e0b', background: 'rgba(245,158,11,0.06)' } : {}}
            title="Carrega dados falsos para testar o layout sem gastar cota da API"
          >
            🎭 {demoMode ? 'Modo Demo ativo' : 'Carregar Demo'}
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className={styles.main}>
        <header className={styles.searchBar}>
          <Search size={18} color="#555" />
          <input
            className={styles.searchInput}
            placeholder={`Buscar tendências em ${filters.game} (ex: horror, 100 dias, desafio...)`}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
          />
          {/* Botão Em Alta — busca pelo nicho sem precisar de query */}
          <button
            onClick={handleTrending}
            className={styles.trendingBtn}
            disabled={loading}
            title={`Buscar vídeos em alta de ${filters.game}`}
          >
            <Flame size={15} />
            {loading ? 'Buscando...' : 'Em Alta'}
          </button>
          <button
            onClick={handleSearch}
            className={styles.searchBtn}
            disabled={loading || !query.trim()}
          >
            {loading ? 'Buscando...' : 'Analisar'}
          </button>
        </header>

        <div className={styles.tabs}>
          <TabBtn icon={LayoutGrid}    label="Vídeos"        active={tab === 'videos'}    onClick={() => setTab('videos')} />
          <TabBtn icon={LineChart}     label="Analytics"     active={tab === 'analytics'} onClick={() => setTab('analytics')} />
          <TabBtn icon={Tags}          label="Keywords"      active={tab === 'keywords'}  onClick={() => setTab('keywords')} badge={keywords.length} />
          <TabBtn icon={MessageSquare} label="Chat IA"       active={tab === 'chat'}      onClick={() => setTab('chat')} />
          <TabBtn icon={Sparkles}      label="Gerar Conteúdo" active={tab === 'generate'} onClick={() => setTab('generate')} highlight={!!selectedVideo} />
        </div>

        {tab === 'videos' && (
          <div className={styles.videoGrid}>
            {loading ? (
              <div className={styles.emptyState}>
                <p>Buscando vídeos...</p>
              </div>
            ) : currentVideos.length > 0 ? (
              currentVideos.map(v => (
                <VideoCard key={v.id} video={v} onSelect={handleSelectVideo} />
              ))
            ) : (
              <div className={styles.emptyState}>
                <Flame size={32} color="#bbb" />
                <p>Clique em <strong style={{ color: '#66a4db' }}>Em Alta</strong> para ver os vídeos mais populares do seu nicho, ou use a busca para algo específico.</p>
              </div>
            )}
          </div>
        )}

        {tab === 'analytics' && (
          <div className={styles.tabPane}>
            <AnalyticsDashboard channelHandle={channelHandle} channelNiche={filters.game} />
          </div>
        )}

        {tab === 'keywords' && <KeywordsPanel keywords={keywords} />}

        {tab === 'chat' && <GeminiChat />}

        {tab === 'generate' && (
          <ContentGenerator
            selectedVideo={selectedVideo}
            channelName={channelHandle}
            channelNiche={filters.game}
            lastVideoLink={lastVideoLink}
          />
        )}
      </main>
    </div>
  )
}

function TabBtn({ icon: Icon, label, active, onClick, badge, highlight }) {
  return (
    <button
      className={`${styles.tabBtn} ${active ? styles.tabActive : ''} ${highlight ? styles.tabHighlight : ''}`}
      onClick={onClick}
    >
      <Icon size={15} />
      {label}
      {badge > 0 && <span className={styles.badge}>{badge}</span>}
    </button>
  )
}