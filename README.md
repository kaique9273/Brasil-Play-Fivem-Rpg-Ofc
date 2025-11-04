Loja de Coins SAMP - Projeto (Frontend + Backend)

Arquivos principais:
- frontend/index.html  (cliente)
- backend/server.js    (Express)
- backend/db.js        (SQLite wrapper)
- backend/.env.example (variáveis de ambiente)

Funcionalidades:
- Cria pedido e inicia pagamento com Stripe Checkout, PicPay (QR/link) ou PagBank(PagSeguro) payment link.
- Armazena pedidos em SQLite (data/orders.db).
- Webhook de exemplo para Stripe (verifique assinatura em produção).

Docs úteis (referências):
- Stripe Checkout sessions: https://docs.stripe.com/api/checkout/sessions/create
- PicPay API (charges / QR): https://developers-business.picpay.com/checkout/docs/api/charge-pix
- PagBank / PagSeguro: https://developer.pagbank.com.br/v1/reference/checkout-transparente

Instalação:
1. Backend:
   cd backend
   npm install
   cp .env.example .env   # e edite com suas chaves
   npm start

2. Frontend:
   Abra http://localhost:3000

Avisos:
- Este é um exemplo didático. Em produção: valide webhooks, use HTTPS, proteja chaves, trate erros, e faça logs adequados.
