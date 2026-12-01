# Wolf Tech — CRM Comercial

CRM de vendas da **Wolf Tech**, adaptado para o processo comercial de tecnologia B2B: prospecção por base CNAE, demo, piloto pago, proposta, contrato e recorrência (MRR).

## O que o sistema faz

- **Funil comercial Wolf** — Prospecção → Demo/Piloto → Proposta → Negociação → Implantação/Ativos
- **Base de leads CNAE** — 339 mil empresas ativas de MG por segmento (a "isca dos 30 CNPJs")
- **Assinaturas / MRR** — controle de planos (Start/Pro/Scale/Bot/Arena), mensalidades, inadimplência e churn
- **Implantações** — onboarding pós-venda com checklist padrão (kickoff → go-live em 2–4 semanas)
- **Propostas de serviço** — setup + mensalidade, catálogo Wolf (CRM, automação, IA, audiovisual, Academy)
- **WhatsApp integrado + bot** — conversas, templates do playbook, cadências e follow-up automático
- **Academia de vendas** — roleplay por IA com os roteiros do playbook (passar secretária, demo 20 min, 10 objeções, ancoragem ROI)
- **Qualificação ICP** — nº de vendedores, ERP usado, canal de origem no card do cliente

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 18, TypeScript, Vite, TailwindCSS |
| Backend | Node.js, Express, TypeScript |
| Bot WhatsApp | @whiskeysockets/baileys |
| Banco | Supabase (PostgreSQL + Auth + RLS) |
| Deploy | Netlify (frontend), Railway/Render (backend) |

## Quick start

```bash
cd frontend && npm install && npm run dev    # http://localhost:5173
cd backend && npm install && npm run dev     # bot + API
```

Credenciais em `frontend/.env` e `backend/.env` (não versionadas).

## Documentos comerciais

Playbook do vendedor, plano comercial e apresentação em `arenawolf/docs/`.
