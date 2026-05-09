// src/services/claude.js
// Claude API integration para geração de conteúdo

const ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY

async function callClaude(systemPrompt, userPrompt) {
  if (!ANTHROPIC_KEY || ANTHROPIC_KEY === 'SUA_CHAVE_CLAUDE_AQUI') {
    throw new Error('ANTHROPIC_API_KEY não configurada. Edite o arquivo .env')
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err?.error?.message || 'Erro na Claude API')
  }

  const data = await res.json()
  return data.content[0].text
}

// ── Analisa o vídeo de referência e extrai o que o impulsionou ──────────────
export async function analyzeVideo(video, channelNiche) {
  const system = `Você é um especialista em crescimento de canais do YouTube de Roblox no Brasil.
Analise dados de vídeos virais e identifique exatamente o que os fez explodir em visualizações.
Responda sempre em português brasileiro, de forma direta e acionável.
Foque em padrões replicáveis, não em sorte ou fatores externos.`

  const user = `Analise este vídeo de Roblox que foi viral:

TÍTULO: ${video.title}
CANAL: ${video.channel}
VIEWS: ${video.views}
LIKES: ${video.likes}
DURAÇÃO: ${video.durationFormatted}
TAGS: ${video.tags?.slice(0, 20).join(', ') || 'não disponíveis'}
DESCRIÇÃO (início): ${video.description?.slice(0, 500) || 'não disponível'}

Nicho do meu canal: ${channelNiche}

Identifique:
1. **Por que esse vídeo viralizou** — o que no título/thumbnail/tags atraiu cliques
2. **Gatilhos emocionais** usados (curiosidade, medo de perder, desafio, humor, etc.)
3. **Padrões de título** — estrutura, números, palavras de impacto
4. **Palavras-chave de ouro** que geraram tráfego de busca
5. **Duração e ritmo** — por que a duração escolhida funciona
6. **O que eu posso replicar** no meu canal de Roblox

Seja específico e prático.`

  return callClaude(system, user)
}

// ── Gera pacote completo de conteúdo para o vídeo do usuário ────────────────
export async function generateContentPack(video, channelName, channelNiche, extraContext = '') {
  const system = `Você é o melhor estrategista de conteúdo do YouTube para canais de Roblox no Brasil.
Cria títulos que explodem em cliques, ganchos irresistíveis e descrições otimizadas para SEO.
Você conhece profundamente o algoritmo do YouTube e o público brasileiro de Roblox (maioria jovem, 10-18 anos).
Responda SEMPRE em português brasileiro. Seja criativo, direto e evite clichês.`

  const user = `Baseado neste vídeo de referência que viralizou:

TÍTULO DE REFERÊNCIA: ${video.title}
VIEWS: ${video.views}
TAGS DO VIRAL: ${video.tags?.slice(0, 15).join(', ') || 'não disponíveis'}

Crie um PACOTE COMPLETO de conteúdo para o canal "${channelName}" (nicho: ${channelNiche}).
${extraContext ? `Contexto adicional do criador: ${extraContext}` : ''}

Formato da resposta (use exatamente estas seções com ##):

## ANÁLISE DO VIRAL
Por que esse vídeo bombou (2-3 linhas diretas)

## 5 OPÇÕES DE TÍTULO
Liste 5 títulos diferentes, cada um com uma estratégia diferente:
- T1 (curiosidade): ...
- T2 (desafio/competição): ...
- T3 (número/lista): ...
- T4 (história/narrativa): ...
- T5 (choque/surpresa): ...

## 5 GANCHOS DE ABERTURA (primeiros 30 segundos)
Scripts curtos de 2-3 frases para abrir o vídeo e prender o espectador

## DESCRIÇÃO OTIMIZADA
Descrição completa com:
- Parágrafo 1: hook com palavras-chave naturais
- Parágrafo 2: sobre o vídeo
- Timestamps sugeridos
- CTA para inscrição e shorts
- Hashtags (mínimo 15, máximo 30)

## TAGS RECOMENDADAS
Lista de 30 tags separadas por vírgula, misturando termos amplos e específicos

## THUMBNAIL — CONCEITO
Descreva o visual ideal da thumbnail (elementos, texto, cores, expressão facial)

## ESTRATÉGIA DE PUBLICAÇÃO
- Melhor dia/horário para publicar
- Como usar o Short de divulgação (roteiro de 15s)
- Primeiras 24h: o que fazer após publicar`

  return callClaude(system, user)
}

// ── Gera roteiro de Short de divulgação ─────────────────────────────────────
export async function generateShortScript(video, channelName) {
  const system = `Especialista em YouTube Shorts virais para Roblox BR. Crie scripts curtos, energéticos e com gancho imediato.`

  const user = `Crie um script de SHORT de divulgação de 15-30 segundos para o canal "${channelName}" divulgar um vídeo longo baseado em:

TÍTULO DO VÍDEO LONGO: ${video.title}

O short deve:
- Ter gancho nos primeiros 2 segundos
- Mostrar o momento mais épico/curioso do vídeo
- Terminar com CTA para ver o vídeo completo
- Ser energético e usar linguagem jovem brasileira

Forneça:
1. ROTEIRO completo (fala + ação/visual)
2. TEXTO NA TELA (overlays)
3. HASHTAGS para o short`

  return callClaude(system, user)
}
