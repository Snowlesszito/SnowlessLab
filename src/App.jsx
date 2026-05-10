// src/App.jsx
import { useState, useEffect, useMemo } from 'react'
import { Search, LayoutGrid, Tags, Sparkles, Shield, Youtube, MessageSquare, LineChart, Flame, AlertCircle, Film, Clock, BookmarkPlus, GitCompare } from 'lucide-react'
import { useYouTube, GAMES } from './hooks/useYouTube'
import { VideoCard } from './components/VideoCard'
import { KeywordsPanel } from './components/KeywordsPanel'
import { ContentGenerator } from './components/ContentGenerator'
import { GeminiChat } from './components/GeminiChat'
import { AnalyticsDashboard } from './components/AnalyticsDashboard'
import { ComparePanel } from './components/ComparePanel'
import { COUNTRIES } from './services/youtube'
import styles from './App.module.css'

export default function App() {
  const [tab,           setTab]          = useState('videos')
  const [durFilter,     setDurFilter]    = useState('all')
  const [query,         setQuery]        = useState('')
  const [channelHandle, setChannelHandle] = useState('@Snowlessweasel')
  const [lastVideoLink, setLastVideoLink] = useState('')
  const [selectedVideo, setSelectedVideo] = useState(null)
  const [savedSearch,   setSavedSearch]  = useState(null) // { label, categories, keywords }

  const { categories, keywords, loading, error, demoMode, filters, search, updateFilter, toggleFilter, loadDemo } = useYouTube()

  useEffect(() => {
    if (!channelHandle) return
    import('./services/youtube')
      .then(m => m.getMyLatestVideo(channelHandle))
      .then(setLastVideoLink)
  }, [channelHandle])

  const handleSearch = () => { const q = query.trim(); if (q) search(q) }
  const handleTrending = () => { setQuery(''); search('viral') }

  const handleSaveSearch = () => {
    const label = `${filters.game} · ${query.trim() || 'Em Alta'}`
    setSavedSearch({ label, categories, keywords })
  }

  const handleSelectVideo = (video) => {
    setSelectedVideo(video)
    setTab('generate')
  }

  // "Todos" = médios + longos ordenados por views. Shorts só quando selecionado explicitamente.
  const visibleVideos = useMemo(() => {
    if (durFilter === 'shorts') return categories.shorts || []
    if (durFilter === 'medium') return categories.medium || []
    if (durFilter === 'long')   return categories.long   || []
    const medLong = [...(categories.medium || []), ...(categories.long || [])]
    return medLong.sort((a, b) => b.views - a.views)
  }, [categories, durFilter])

  const counts = {
    all:    categories.all?.length    || 0,
    shorts: categories.shorts?.length || 0,
    medium: categories.medium?.length || 0,
    long:   categories.long?.length   || 0,
  }

  return (
    <div className={styles.root}>
      {/* ── SIDEBAR ─────────────────────────────────────────── */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <Youtube size={24} color="#66a4db" />
          <div>
            <p className={styles.logoTitle}>Snowless Lab</p>
            <p className={styles.logoSub}>v2.1</p>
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
          <p className={styles.sideLabel}>PESQUISA</p>

          <select className={styles.sideSelect} value={filters.game} onChange={e => updateFilter('game', e.target.value)}>
            {GAMES.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>

          <select className={styles.sideSelect} value={filters.regionCode} onChange={e => updateFilter('regionCode', e.target.value)}>
            {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>

          <select className={styles.sideSelect} value={filters.periodDays} onChange={e => updateFilter('periodDays', parseInt(e.target.value))}>
            <option value={3}>Últimos 3 dias</option>
            <option value={7}>Última semana</option>
            <option value={14}>Últimos 14 dias</option>
            <option value={30}>Último mês</option>
          </select>

          <div className={styles.sideRow}>
            <label className={styles.sideMini}>Views mínimas</label>
            <input
              type="number"
              className={styles.sideInput}
              value={filters.minViews}
              onChange={e => updateFilter('minViews', parseInt(e.target.value) || 0)}
            />
          </div>

          <button className={`${styles.filterBtn} ${filters.blockBrainrot ? styles.filterDanger : ''}`} onClick={() => toggleFilter('blockBrainrot')}>
            <Shield size={13} /> Bloquear Brainrot
          </button>

          <button className={`${styles.filterBtn} ${filters.includeShorts ? styles.filterActive : ''}`} onClick={() => toggleFilter('includeShorts')}>
            <Flame size={13} /> {filters.includeShorts ? 'Shorts: ativado' : 'Incluir Shorts'}
          </button>

          <button
            className={styles.filterBtn}
            onClick={loadDemo}
            style={demoMode ? { borderColor: '#f59e0b', color: '#f59e0b', background: 'rgba(245,158,11,0.06)' } : {}}
          >
            🎭 {demoMode ? 'Demo ativo — clique para sair' : 'Carregar Demo'}
          </button>
        </div>
      </aside>

      {/* ── MAIN ────────────────────────────────────────────── */}
      <main className={styles.main}>

        {/* Barra de busca */}
        <header className={styles.searchBar}>
          <Search size={18} color="#888" />
          <input
            className={styles.searchInput}
            placeholder={`Buscar em ${filters.game} (ex: horror, obby, 100 dias...)`}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
          />
          <button onClick={handleTrending} className={styles.trendingBtn} disabled={loading} title="Vídeos mais vistos do período">
            <Flame size={15} /> {loading ? 'Buscando…' : 'Em Alta'}
          </button>
          <button onClick={handleSearch} className={styles.searchBtn} disabled={loading || !query.trim()}>
            {loading ? 'Buscando…' : 'Analisar'}
          </button>
          {categories.all?.length > 0 && !loading && (
            <button onClick={handleSaveSearch} className={styles.saveBtn} title={savedSearch ? 'Substituir busca salva' : 'Salvar para comparar'}>
              <BookmarkPlus size={15} />
              {savedSearch ? 'Salvar nova' : 'Salvar'}
            </button>
          )}
        </header>

        {/* Tabs principais */}
        <div className={styles.tabs}>
          <TabBtn icon={LayoutGrid}    label="Vídeos"         active={tab === 'videos'}    onClick={() => setTab('videos')} />
          <TabBtn icon={LineChart}     label="Analytics"      active={tab === 'analytics'} onClick={() => setTab('analytics')} />
          <TabBtn icon={Tags}          label="Keywords"       active={tab === 'keywords'}  onClick={() => setTab('keywords')} badge={keywords.length} />
          <TabBtn icon={MessageSquare} label="Chat IA"        active={tab === 'chat'}      onClick={() => setTab('chat')} />
          <TabBtn icon={Sparkles}      label="Gerar Conteúdo" active={tab === 'generate'}  onClick={() => setTab('generate')} highlight={!!selectedVideo} />
          {savedSearch && (
            <button className={styles.resetCompareBtn} onClick={() => { setSavedSearch(null); if (tab === 'compare') setTab('videos') }} title="Limpar comparação">
              ✕
            </button>
          )}
          {savedSearch && categories.all?.length > 0 && (
            <TabBtn icon={GitCompare} label="Comparar" active={tab === 'compare'} onClick={() => setTab('compare')} highlight />
          )}
        </div>

        {/* ── ABA VÍDEOS ── */}
        {tab === 'videos' && (
          <>
            {/* Sub-filtro por duração — só aparece quando há resultados */}
            {counts.all > 0 && (
              <div className={styles.durTabs}>
                <DurBtn label="Todos"  count={(categories.medium?.length||0)+(categories.long?.length||0)} active={durFilter === 'all'}    onClick={() => setDurFilter('all')} />
                {filters.includeShorts && <DurBtn label="Shorts" count={counts.shorts} active={durFilter === 'shorts'} onClick={() => setDurFilter('shorts')} icon={<Flame size={11} />} />}
                <DurBtn label="Médios" count={counts.medium} active={durFilter === 'medium'} onClick={() => setDurFilter('medium')} icon={<Film size={11} />} />
                <DurBtn label="Longos" count={counts.long}   active={durFilter === 'long'}   onClick={() => setDurFilter('long')} icon={<Clock size={11} />} />
              </div>
            )}

            <div className={styles.videoGrid}>
              {loading ? (
                <div className={styles.emptyState}>
                  <div className={styles.spinner} />
                  <p>Buscando vídeos…</p>
                </div>
              ) : error ? (
                <div className={styles.emptyState}>
                  <AlertCircle size={32} color="#dc2626" />
                  <p style={{ color: '#dc2626' }}>{error}</p>
                </div>
              ) : visibleVideos.length > 0 ? (
                visibleVideos.map(v => (
                  <VideoCard key={v.id} video={v} onSelect={handleSelectVideo} />
                ))
              ) : (
                <div className={styles.emptyState}>
                  <Flame size={36} color="#dde8f4" />
                  <p>
                    {counts.all > 0
                      ? `Nenhum vídeo nesta categoria. Tente outro filtro de duração.`
                      : <>Clique em <strong style={{ color: '#66a4db' }}>Em Alta</strong> ou use a busca para encontrar concorrentes.</>
                    }
                  </p>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'analytics' && (
          <div className={styles.tabPane}>
            <AnalyticsDashboard channelHandle={channelHandle} channelNiche={filters.game} />
          </div>
        )}

        {tab === 'keywords' && <KeywordsPanel keywords={keywords} />}
        {tab === 'chat'     && <GeminiChat videos={categories.all} keywords={keywords} game={filters.game} regionCode={filters.regionCode} />}

        {tab === 'generate' && (
          <ContentGenerator
            selectedVideo={selectedVideo}
            channelName={channelHandle}
            channelNiche={filters.game}
            lastVideoLink={lastVideoLink}
          />
        )}

        {tab === 'compare' && savedSearch && (
          <div className={styles.tabPane}>
            <ComparePanel
              searchA={savedSearch}
              searchB={{ label: `${filters.game} · ${query.trim() || 'Em Alta'}`, categories, keywords }}
            />
          </div>
        )}
      </main>
    </div>
  )
}

function TabBtn({ icon: Icon, label, active, onClick, badge, highlight }) {
  return (
    <button className={`${styles.tabBtn} ${active ? styles.tabActive : ''} ${highlight ? styles.tabHighlight : ''}`} onClick={onClick}>
      <Icon size={15} />
      {label}
      {badge > 0 && <span className={styles.badge}>{badge}</span>}
    </button>
  )
}

function DurBtn({ label, count, active, onClick, icon }) {
  return (
    <button className={`${styles.durBtn} ${active ? styles.durActive : ''}`} onClick={onClick}>
      {icon} {label} <span className={styles.durCount}>{count}</span>
    </button>
  )
}
