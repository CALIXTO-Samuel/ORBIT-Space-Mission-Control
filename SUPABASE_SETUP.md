# ORBIT — configuração da IA e sincronização

## Parte 1 — IA Groq (preparada)

O ORBIT agora tem um Cloudflare Worker separado para proteger a chave da Groq. O site público nunca deve receber essa chave.

### 1. Criar a chave Groq\n\nEntre em [Groq Console — API Keys](https://console.groq.com/keys), crie uma chave e copie-a. A Groq mostra a chave completa na criação; guarde-a em segredo. Não a envie por mensagem nem a coloque no GitHub.\n\n### 2. Preparar o ambiente

Na pasta do projeto, abra o Terminal e execute:

```bash
npm install --save-dev wrangler
npx wrangler login
cp .env.example .env
```

Abra o arquivo `.env` e substitua `cole_sua_chave_aqui` pela chave criada na sua conta Groq. Salve o arquivo. Ele está no `.gitignore` e não deve ser enviado ao GitHub. Não mantenha um arquivo `.dev.vars` na pasta: o Wrangler prioriza esse arquivo e deixa de carregar o `.env`.

### 3. Testar o serviço no computador

```bash
npx wrangler dev
```

O Wrangler mostrará um endereço local. A rota `/health` verifica o serviço.

### 3. Cadastrar a chave na produção

No Terminal, execute:

```bash
npx wrangler secret put GROQ_API_KEY
```

Quando aparecer a solicitação, cole a chave e pressione Enter. Depois publique:

```bash
npx wrangler deploy
```

O comando mostrará o endereço público do Worker, parecido com `https://orbit-ai.nome-da-conta.workers.dev`.

### 5. Ligar o ORBIT ao Worker

1. Abra o ORBIT publicado.
2. Entre no módulo **Configurações**.
3. Em **Endereço do Cloudflare Worker**, cole o endereço `workers.dev`.
4. Clique em **Salvar endereço e testar**.
5. Confira se o status informa que o Worker está conectado.

A chave fica somente no Cloudflare. No site, você informa apenas o endereço público do Worker.

### 6. Se a chave for exposta

Revogue a chave no painel da Groq, crie outra e execute novamente `npx wrangler secret put GROQ_API_KEY`. Nunca envie a chave por mensagem, GitHub ou captura de tela.

---

## Parte 2 — Sincronização entre dispositivos (próxima etapa)

A sincronização ainda não está ativada. O ORBIT continua usando os perfis locais atuais até concluirmos esta etapa.

A implementação planejada usa Supabase Auth para contas e PostgreSQL para salvar o perfil e o progresso. Depois da migração, será possível entrar em outro aparelho e recuperar os dados da conta. A cópia local ficará como cache.

**Não apague os dados do navegador atual** antes de migrarmos e verificarmos seus perfis, naves, fotos, pontuações e progresso.
