// src/services/gemini.js
import { GoogleGenerativeAI } from '@google/generative-ai'

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY
const MODEL_NAME = 'gemini-2.5-flash'

function getModel() {
  if (!API_KEY) throw new Error('VITE_GEMINI_API_KEY não configurada no .env')
  const genAI = new GoogleGenerativeAI(API_KEY)
  return genAI.getGenerativeModel({ model: MODEL_NAME })
}

async function callGemini(systemPrompt, userPrompt) {
  const model = getModel()
  const result = await model.generateContent(`SISTEMA: ${systemPrompt}\n\nUSUÁRIO: ${userPrompt}`)
  return result.response.text()
}

// ── Análise de vídeo do próprio canal ─────────────────────────────────────
export async function analyzeSingleVideo(video, niche) {
  const system = `Você é um analista profissional de YouTube Roblox no Brasil.
Analisa dados reais de vídeos e dá sugestões acionáveis e específicas.
Sempre responda em JSON válido, em português brasileiro.`

  const user = `Analise em profundidade este vídeo do meu canal:

Título: ${video.title}
Views: ${video.views}
Likes: ${video.likes}
Comentários: ${video.comments}
Duração: ${video.durationFormatted || 'não disponível'}
Engajamento: ${video.engagement}%
Nicho: ${niche}

Responda EXATAMENTE neste JSON (sem texto fora dele):

{
  "performance": "Avaliação honesta do desempenho: pontos fortes e o que está falhando",
  "titles": [
    "Título opção 1 — estratégia curiosidade",
    "Título opção 2 — estratégia desafio/competição",
    "Título opção 3 — estratégia número/lista"
  ],
  "tagsToAdd": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "tagsToRemove": ["tag ruim 1"],
  "descriptionTips": "2-3 dicas específicas para melhorar a descrição e o SEO",
  "improvements": [
    "Melhoria específica e acionável 1",
    "Melhoria específica e acionável 2",
    "Melhoria específica e acionável 3",
    "Melhoria específica e acionável 4"
  ]
}`

  return callGemini(system, user)
}

// ── Análise de vídeo de concorrente ───────────────────────────────────────
export async function analyzeCompetitorVideo(video) {
  const system = `Você é um estrategista de conteúdo especialista em YouTube Roblox no Brasil.
Analise vídeos virais de concorrentes e extraia o que pode ser replicado.
Sempre responda em JSON válido, em português brasileiro.`

  const user = `Analise este vídeo de concorrente que performou bem:

Título: ${video.title}
Canal: ${video.channel}
Views: ${video.views}
Likes: ${video.likes}
Duração: ${video.durationFormatted}
Tags: ${video.tags?.slice(0, 15).join(', ') || 'não disponíveis'}
Descrição (início): ${video.description?.slice(0, 300) || 'não disponível'}

Responda EXATAMENTE neste JSON (sem texto fora dele):

{
  "whyViral": "Em 1-2 frases diretas: por que esse vídeo viralizou",
  "triggers": ["gatilho emocional 1", "gatilho emocional 2", "gatilho emocional 3"],
  "replicateTitle": "Um título adaptado que eu posso usar no meu canal mantendo a essência viral",
  "goldTags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "replicateTip": "Uma dica prática de como replicar o formato no meu canal"
}`

  return callGemini(system, user)
}

// ── Geração de pacote de conteúdo ─────────────────────────────────────────
export async function generateContentPack(video, channelName, channelNiche, lastVideoLink = '') {
  const system = `Você é o melhor estrategista de conteúdo do YouTube para canais de Roblox no Brasil.
Cria títulos que explodem em cliques, ganchos irresistíveis e descrições otimizadas para SEO.
Você conhece profundamente o algoritmo do YouTube e o público brasileiro de Roblox (maioria jovem, 10-18 anos).
Responda SEMPRE em português brasileiro. Seja criativo, direto e evite clichês.`

  const user = `Baseado neste vídeo de referência que viralizou:

TÍTULO DE REFERÊNCIA: ${video.title}
VIEWS: ${video.views}
TAGS DO VIRAL: ${video.tags?.slice(0, 15).join(', ') || 'não disponíveis'}

Crie um PACOTE COMPLETO de conteúdo para o canal "${channelName}" (nicho: ${channelNiche}).
${lastVideoLink ? `Último vídeo do canal: ${lastVideoLink}` : ''}

Formato da resposta (use exatamente estas seções com ##):

## ANÁLISE DO VIRAL
Por que esse vídeo bombou (2-3 linhas diretas)

## 5 OPÇÕES DE TÍTULO
- T1 (curiosidade): ...
- T2 (desafio/competição): ...
- T3 (número/lista): ...
- T4 (história/narrativa): ...
- T5 (choque/surpresa): ...

## 5 GANCHOS DE ABERTURA (primeiros 30 segundos)
Scripts curtos de 2-3 frases para abrir o vídeo e prender o espectador

## DESCRIÇÃO OTIMIZADA
- Parágrafo 1: hook com palavras-chave naturais
- Parágrafo 2: sobre o vídeo
- Timestamps sugeridos
- CTA para inscrição e shorts
- Hashtags (mínimo 15, máximo 30)

## TAGS RECOMENDADAS
Lista de 30 tags separadas por vírgula

## THUMBNAIL — CONCEITO
Descreva o visual ideal da thumbnail (elementos, texto, cores, expressão facial)

## ESTRATÉGIA DE PUBLICAÇÃO
- Melhor dia/horário para publicar
- Como usar o Short de divulgação (roteiro de 15s)
- Primeiras 24h: o que fazer após publicar`

  return callGemini(system, user)
}

// ── Roteiro de Short ───────────────────────────────────────────────────────
export async function generateShortScript(videoTitle, niche) {
  const system = `Especialista em YouTube Shorts virais para Roblox BR. Crie scripts curtos, energéticos e com gancho imediato.`

  const user = `Crie um script de SHORT de divulgação de 15-30 segundos para divulgar um vídeo longo baseado em:

TÍTULO DO VÍDEO LONGO: ${videoTitle}
NICHO: ${niche}

O short deve:
- Ter gancho nos primeiros 2 segundos
- Mostrar o momento mais épico/curioso do vídeo
- Terminar com CTA para ver o vídeo completo
- Ser energético e usar linguagem jovem brasileira

Forneça:
1. ROTEIRO completo (fala + ação/visual)
2. TEXTO NA TELA (overlays)
3. HASHTAGS para o short`

  return callGemini(system, user)
}

// ── Chat livre com Gemini ──────────────────────────────────────────────────
export async function chatWithGemini(history) {
  if (!API_KEY) throw new Error('VITE_GEMINI_API_KEY não configurada no .env')
  const genAI = new GoogleGenerativeAI(API_KEY)
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction: 'Você é um assistente especialista em YouTube Roblox no Brasil. Ajude criadores a crescer no YouTube com dicas práticas sobre títulos, tags, algoritmo e estratégia de conteúdo. Responda sempre em português brasileiro de forma direta e útil.'
  })

  const chat = model.startChat({
    history: history.slice(0, -1).map(m => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: m.parts
    })),
    generationConfig: { temperature: 0.8, maxOutputTokens: 1500, topP: 0.95 }
  })

  const last = history[history.length - 1]
  const result = await chat.sendMessage(last.parts)
  return result.response.text()
}
