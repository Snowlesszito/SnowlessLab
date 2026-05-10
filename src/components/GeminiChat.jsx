// src/components/GeminiChat.jsx
import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader, Trash2 } from 'lucide-react'
import { chatWithGemini } from '../services/gemini' // Agora o export existe!
import styles from './GeminiChat.module.css'

const INITIAL_MSG = { role: 'model', parts: [{ text: 'E aí! Sou o Gemini. Como posso ajudar com seu canal Snowless hoje?' }] }
const STORAGE_KEY = 'gemini_chat_history'

export function GeminiChat({ videos = [], keywords = [], game = 'Roblox', regionCode = 'BR' }) {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? JSON.parse(saved) : [INITIAL_MSG]
    } catch { return [INITIAL_MSG] }
  })
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef(null)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages)) } catch {}
  }, [messages])

  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight)
  }, [messages])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    const userMsg = { role: 'user', parts: [{ text: input }] }
    const history = [...messages, userMsg]

    setMessages(history)
    setInput('')
    setLoading(true)

    try {
      const response = await chatWithGemini(history, { videos, keywords, game, regionCode })
      setMessages([...history, { role: 'model', parts: [{ text: response }] }])
    } catch (e) {
      setMessages([...history, { role: 'model', parts: [{ text: 'Erro na conexão: ' + e.message }] }])
    }
    setLoading(false)
  }

  return (
    <div className={styles.chatContainer}>
      <div className={styles.messages} ref={scrollRef}>
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? styles.userRow : styles.botRow}>
            <div className={styles.icon}>{m.role === 'user' ? <User size={14} /> : <Bot size={14} />}</div>
            <div className={styles.bubble}>{m.parts[0].text}</div>
          </div>
        ))}
        {loading && <div className={styles.botRow}><Loader className={styles.spin} size={14} /></div>}
      </div>
      {videos.length > 0 && (
        <div className={styles.contextBadge}>
          <Bot size={11} /> Gemini enxerga {videos.length} vídeos de {game} ({regionCode}) da pesquisa atual
        </div>
      )}
      <form className={styles.inputArea} onSubmit={handleSend}>
        <button type="button" className={styles.clearBtn} onClick={() => setMessages([INITIAL_MSG])} title="Limpar conversa">
          <Trash2 size={14} />
        </button>
        <input
          placeholder={videos.length > 0 ? `Pergunte sobre os ${videos.length} vídeos encontrados...` : 'Tire dúvidas sobre títulos, tags ou ideias...'}
          value={input}
          onChange={e => setInput(e.target.value)}
        />
        <button type="submit" disabled={loading}><Send size={16} /></button>
      </form>
    </div>
  )
}