# FinTrack Web

Frontend em Next.js para o ecossistema FinTrack.

## Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS

## Ambiente

Crie `.env.local` a partir do exemplo:

```powershell
copy .env.example .env.local
```

Variavel disponivel:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

## Deploy na Vercel

Variavel necessaria:

```env
NEXT_PUBLIC_API_URL=https://<sua-url>.up.railway.app
```

O projeto ja possui vinculacao local com a Vercel em `.vercel/repo.json`.

## Desenvolvimento

```powershell
npm install
npm run dev
```

## Build

```powershell
npm run build
```

## O que ja esta implementado

- login e cadastro
- persistencia local de sessao
- refresh automatico de token
- roteamento separado entre `/` e `/dashboard`
- dashboard conectado ao backend
- CRUD basico de contas
- CRUD basico de categorias
- CRUD basico de transacoes
- CRUD basico de budgets
- relatorio por categoria

## Estrutura principal

- `app/` rotas e layout
- `components/` telas e UI
- `hooks/` estado de sessao
- `lib/` cliente HTTP, tipos e utilitarios

Mais contexto em [../docs/PROJECT-STATUS.md](../docs/PROJECT-STATUS.md).
