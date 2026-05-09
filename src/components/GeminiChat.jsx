// src/components/GeminiChat.jsx
import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader } from 'lucide-react'
import { chatWithGemini } from '../services/gemini' // Agora o export existe!
import styles from './GeminiChat.module.css'

export function GeminiChat() {
  const [messages, setMessages] = useState([
    { role: 'model', parts: [{ text: 'E aí! Sou o Gemini. Como posso ajudar com seu canal Snowless hoje?' }] }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef(null)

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
      const response = await chatWithGemini(history)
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
      <form className={styles.inputArea} onSubmit={handleSend}>
        <input 
          placeholder="Tire dúvidas sobre títulos, tags ou ideias..." 
          value={input} 
          onChange={e => setInput(e.target.value)} 
        />
        <button type="submit" disabled={loading}><Send size={16} /></button>
      </form>
    </div>
  )
}