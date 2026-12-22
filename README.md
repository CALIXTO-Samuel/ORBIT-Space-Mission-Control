# ORBIT — Space Mission Control

ORBIT é uma central interativa de exploração espacial e gestão de operações, executada diretamente no navegador.

## Áreas da central

- **Espaço:** sistema solar em 3D, observação de planetas, eventos e registro de imagens.
- **Defesa planetária:** radar, alertas e sistemas fictícios de proteção.
- **Tráfego:** acompanhamento de dados ADS-B disponíveis e tráfego marítimo demonstrativo.
- **Operações:** expedições, ocorrências, histórico de decisões e acompanhamento de tarefas.
- **Hangar & Academia:** área secundária para criação de naves, lançamentos simulados, desafios, jogos e quiz.
- **Operações:** assistente de operações por texto, missões, loja de funcionários, contratação, delegação e investimentos.\n- **Configurações:** conexão com a IA Groq e estado da sincronização.

## Carreira, missões e equipe

A carreira possui níveis e trilhas de missões próprias, além das missões diárias, que continuam renovando separadamente. Novas funções e áreas são liberadas conforme o progresso.

A loja de funcionários começa pelo **Ajudante Geral**. Em níveis posteriores aparecem funções de controle, análise, tráfego, observação, apoio e operação de sistemas. Contratações usam créditos; funcionários contratados podem receber tarefas compatíveis com sua função.

O assistente possui dois modos: regras locais e integração preparada com a IA Groq por um Cloudflare Worker. A chave da Groq permanece como segredo no servidor. A IA ajuda a interpretar comandos e planejar operações fictícias; não controla equipamentos reais nem deve afirmar que executou ações que apenas recomendou. Consulte `SUPABASE_SETUP.md` para configurar o Worker.

## Conta e dados

O acesso é feito com nome de piloto e senha. Contas, progresso, créditos, funcionários, expedições, naves, fotos e resultados ficam armazenados localmente no navegador e no dispositivo em que o perfil foi criado. Não há sincronização automática entre aparelhos nem recuperação de senha por e-mail. Limpar os dados do navegador pode apagar essas informações.

## Progressão e economia

A carreira tem 50 níveis. Atividades e desafios concedem experiência; ao alcançar o nível máximo, as atividades passam a gerar créditos. Os créditos podem financiar melhorias da base e contratações.

## Sobre as simulações

ORBIT é um projeto educativo e demonstrativo. Eventos, câmeras, contatos fictícios, expedições, lançamentos, escudos e operações são simulações. O painel não controla satélites, aeronaves, navios ou sistemas reais.

Quando uma fonte externa de tráfego está disponível, seus dados são apresentados separadamente dos elementos demonstrativos. A ausência de identificação ADS-B, por si só, não comprova irregularidade.
