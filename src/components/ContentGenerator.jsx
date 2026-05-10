// src/components/ContentGenerator.jsx
import { useState } from 'react'
import { Sparkles, Copy, Loader, ExternalLink } from 'lucide-react'
import { generateContentPack, generateShortScript } from '../services/gemini'
import styles from './ContentGenerator.module.css'

export function ContentGenerator({ selectedVideo, channelName, channelNiche, lastVideoLink }) {
  const [content, setContent] = useState(null) // { titles: [], description: '', shortScript: '' }
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState('titles')

  const handleGenerate = async () => {
    if (!selectedVideo) return
    setLoading(true)

    try {
      const pack = await generateContentPack(selectedVideo, channelName, channelNiche, lastVideoLink)
      const short = await generateShortScript(selectedVideo.title, channelNiche)

      // Extrai títulos da resposta (melhorar se necessário)
      const titlesMatch = pack.match(/\d+\.\s*(.+?)(?=\n\d+\.|\n\n)/g) || []
      const titles = titlesMatch.map(t => t.replace(/^\d+\.\s*/, '').trim())

      setContent({
        titles: titles.length ? titles : ["Título 1", "Título 2", "Título 3"],
        description: pack.includes("**DESCRIÇÃO:**") ? pack.split("**DESCRIÇÃO:**")[1].trim() : pack,
        shortScript: short
      })
      setActiveTab('titles')
    } catch (e) {
      alert('Erro: ' + e.message)
    } finally {
      setLoading(false)
    }
  }

  const copy = (text) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!selectedVideo) {
    return <div className={styles.emptyState}>Selecione um vídeo na aba Vídeos</div>
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.videoRef}>
          <img src={selectedVideo.thumbnail} alt="" />
          <div>
            <h3>{selectedVideo.title}</h3>
            <p>{selectedVideo.channel} — {channelNiche}</p>
            <a href={selectedVideo.url} target="_blank" rel="noopener noreferrer" className={styles.ytLink}>
              <ExternalLink size={11} /> Ver no YouTube
            </a>
          </div>
        </div>
        <button onClick={handleGenerate} disabled={loading} className={styles.generateBtn}>
          {loading ? <Loader className={styles.spin} /> : <Sparkles />}
          {loading ? 'Gerando...' : 'Gerar Conteúdo'}
        </button>
      </header>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${activeTab === 'titles' ? styles.active : ''}`} onClick={() => setActiveTab('titles')}>Títulos</button>
        <button className={`${styles.tab} ${activeTab === 'description' ? styles.active : ''}`} onClick={() => setActiveTab('description')}>Descrição</button>
        <button className={`${styles.tab} ${activeTab === 'short' ? styles.active : ''}`} onClick={() => setActiveTab('short')}>Short</button>
      </div>

      <div className={styles.contentArea}>
        {activeTab === 'titles' && content?.titles && (
          <div className={styles.titlesList}>
            {content.titles.map((title, i) => (
              <div key={i} className={styles.titleCard}>
                <strong>Título {i+1}</strong>
                <p>{title}</p>
                <button onClick={() => copy(title)}>Copiar</button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'description' && content?.description && (
          <div className={styles.box}>
            <div className={styles.boxHeader}>
              <h4>Descrição Completa</h4>
              <button onClick={() => copy(content.description)}>Copiar</button>
            </div>
            <textarea value={content.description} readOnly />
          </div>
        )}

        {activeTab === 'short' && content?.shortScript && (
          <div className={styles.box}>
            <div className={styles.boxHeader}>
              <h4>Roteiro de Short</h4>
              <button onClick={() => copy(content.shortScript)}>Copiar</button>
            </div>
            <textarea value={content.shortScript} readOnly />
          </div>
        )}
      </div>
    </div>
  )
}