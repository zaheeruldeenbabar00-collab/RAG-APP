# QuickChat UI

A polished, responsive chat interface built with Next.js, Tailwind CSS, and OpenAI streaming.

## Features

- Streaming AI responses via Server-Sent Events (token-by-token rendering)
- Local message history (`{ role, content }[]`) in client state
- Markdown rendering for assistant output (including tables and code blocks)
- Automatic scroll-to-bottom while new tokens arrive
- Personality switcher using configurable system prompts
- Document-first chat flow: upload PDF/DOCX/TXT/MD/CSV, then ask questions about it

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create local environment file:

```bash
cp .env.example .env.local
```

3. Add your OpenAI key to `.env.local`:

```bash
OPENAI_API_KEY=your_openai_api_key_here
```

## Run

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

## How to use

1. Upload a supported document in the upload section.
2. Wait for it to show as loaded.
3. Ask questions in chat; responses are grounded in uploaded content.

## Core Files

- `app/page.tsx` - Chat UI composition and streaming client logic
- `app/api/chat/route.ts` - OpenAI streaming endpoint that emits SSE chunks
- `app/api/document/route.ts` - Document parser endpoint (PDF/DOCX/text)
- `app/components/ChatWindow.tsx` - Message rendering and auto-scroll
- `app/components/SettingsPanel.tsx` - Personality toggle UI
- `app/types/chat.ts` - Shared chat-related types
