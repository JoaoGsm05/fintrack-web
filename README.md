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

Variável disponível:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
```

## Desenvolvimento

```powershell
npm install
npm run dev
```

## Build

```powershell
npm run build
```

## O que já está implementado

- login e cadastro
- persistência local de sessão
- refresh automático de token
- roteamento separado entre `/` e `/dashboard`
- dashboard conectado ao backend
- CRUD básico de contas
- CRUD básico de categorias
- CRUD básico de transações
- leitura de budgets e relatório por categoria

## Estrutura principal

- `app/` rotas e layout
- `components/` telas e UI
- `hooks/` estado de sessão
- `lib/` cliente HTTP, tipos e utilitários

Mais contexto em [../docs/PROJECT-STATUS.md](../docs/PROJECT-STATUS.md).
