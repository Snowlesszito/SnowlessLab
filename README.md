# 🎮 YouTube Roblox Lab

Ferramenta de análise e geração de conteúdo para crescer no YouTube com vídeos de Roblox.

## O que faz

- 🔍 **Busca vídeos em alta** de Roblox usando a YouTube Data API v3 real
- 🛡️ **Filtra brainrot e conteúdo nocivo** automaticamente (Skibidi, Ohio memes, etc.)
- 🏷️ **Extrai palavras-chave e tags** dos vídeos mais vistos
- 🤖 **Gera com Claude AI:**
  - 5 opções de título com estratégias diferentes
  - 5 ganchos de abertura (script dos primeiros 30s)
  - Descrição completa otimizada para SEO
  - 30 tags recomendadas
  - Conceito de thumbnail
  - Script de Short de divulgação (15-30s)
  - Estratégia de publicação

---

## Setup em 3 passos

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar chaves de API

```bash
cp .env.example .env
```

Edite o `.env` com suas chaves:

```
VITE_YOUTUBE_API_KEY=sua_chave_aqui
VITE_ANTHROPIC_API_KEY=sua_chave_aqui
```

#### Onde obter as chaves:

**YouTube Data API v3 (gratuita):**
1. Acesse https://console.cloud.google.com/
2. Crie um projeto
3. Vá em "APIs e Serviços" → "Ativar APIs"
4. Ative "YouTube Data API v3"
5. Vá em "Credenciais" → "Criar credencial" → "Chave de API"
6. Copie a chave para o `.env`
> A API gratuita dá 10.000 unidades/dia — suficiente para uso pessoal

**Claude API (Anthropic):**
1. Acesse https://console.anthropic.com/
2. Faça login / crie conta
3. Vá em "API Keys" → "Create Key"
4. Copie para o `.env`

### 3. Rodar

```bash
npm run dev
```

Acesse: http://localhost:5173

---

## Como usar

1. **Configure seu canal** na barra lateral (nome + nicho)
2. **Busque vídeos** — ex: "Roblox obby", "Roblox horror Brasil"
3. **Filtre** — brainrot e shorts são bloqueados por padrão
4. **Selecione um vídeo** que você quer se basear
5. **Gere o conteúdo** — Claude analisa e cria títulos, ganchos, descrição, tags e muito mais
6. **Copie e use** no seu canal!

---

## Stack

- React 18 + Vite
- YouTube Data API v3
- Claude Sonnet 4 (Anthropic)
- CSS Modules
- Lucide React (ícones)

---

## ⚠️ Segurança

- **NUNCA** commite o arquivo `.env` no git
- O `.gitignore` já está configurado para ignorá-lo
- As chaves ficam apenas no seu ambiente local
- Para produção, use um backend para proteger as chaves da API
