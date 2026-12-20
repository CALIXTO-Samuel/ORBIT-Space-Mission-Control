# Configuração de contas e salvamento do ORBIT

O site continua hospedado no GitHub Pages. O Supabase fornece autenticação e banco de dados para contas, progresso, naves, fotografias e ranking.

## 1. Criar o projeto

1. Acesse https://supabase.com/dashboard e crie um projeto gratuito.
2. Guarde a senha do banco em local seguro.
3. Aguarde o projeto terminar de inicializar.

## 2. Criar as tabelas

1. Abra **SQL Editor** no painel do Supabase.
2. Abra o arquivo `supabase-setup.sql` deste repositório.
3. Copie todo o conteúdo, cole no SQL Editor e clique em **Run**.
4. O script cria tabelas, políticas de acesso, perfil automático, armazenamento privado de fotos e a função de XP.

## 3. Configurar o endereço do site

No Supabase, abra **Authentication → URL Configuration**:
- Site URL: `https://calixto-samuel.github.io/ORBIT-Space-Mission-Control/`
- Adicione esse mesmo endereço em **Redirect URLs**.

Se a confirmação de e-mail estiver ativada, cada conta deverá confirmar o endereço antes do primeiro login.

## 4. Conectar o ORBIT

No site, no painel **PERFIL ORBIT**:
1. Em **Project URL**, copie a URL do projeto em **Project Settings → API**.
2. Em **Chave pública**, copie a chave **anon / publishable**.
3. Clique em **Conectar projeto**.
4. Escolha um nome público, informe e-mail e senha e clique em **Criar conta**.

A URL e a chave pública ficam salvas no navegador para não precisar digitá-las novamente. A chave pública é própria para uso no navegador; as políticas RLS limitam o acesso aos dados. **Nunca cole a chave `service_role` no site nem a publique no GitHub.**

## O que fica sincronizado

- Conta e nome público.
- XP, nível e histórico de XP.
- Naves salvas e configurações escolhidas.
- Fotografias da visão 3D, alinhamentos e naves, em galeria privada.
- Pontuações e ranking dos jogos.
- Histórico privado das decisões tomadas nos eventos simulados.

O ranking é público apenas com nome de usuário e pontuação. E-mail e fotografias não são públicos. As fotos ficam em armazenamento privado e só o dono da conta consegue abrir seus registros.

## Progressão

- Observação ativa do Sistema Solar: 1 XP por minuto.
- Análise ativa do módulo de tráfego: 1 XP por minuto.
- Fotografar uma cena: 3 XP.
- Salvar uma nave: 8 XP.
- Desafios e pontuações: XP adicional.
- Cada nível exige 250 XP. O banco limita o ganho a 180 XP por dia por conta.
- Peças e módulos avançados aparecem conforme o nível.

O tempo de observação só conta enquanto a página está visível e há interação recente. O XP só é sincronizado quando o usuário está conectado.

## Nota sobre o ranking

O ranking registra pontuações enviadas pelo navegador. É adequado para competição casual, mas não é um sistema antitrapaça de torneios oficiais.
