# APEX: versão 1

Aplicativo pessoal de treino, em português do Brasil, para um único usuário. O objetivo é desenvolver força, resistência, mobilidade e preparo para a vida real, não só estética.

Este arquivo é a fonte da verdade do projeto. Leia-o inteiro antes de programar. Se algo estiver ambíguo, pergunte antes de decidir.

## 1. Princípios

1. O modo treino é o coração do app. Registrar uma série leva no máximo dois toques quando os valores sugeridos estão certos.
2. Tudo funciona sem internet. A sincronização acontece depois e nunca trava a tela.
3. Regras fixas e visíveis decidem a carga. A versão 1 não tem IA.
4. Nada simulado: sem dados falsos, botões sem função ou integrações de fachada. O que não existe não aparece na tela.
5. Toda sugestão mostra o motivo em uma frase, e o usuário sempre pode alterar.

## 2. Escopo

**Entra na versão 1**

- Login e sincronização
- Perfil e triagem de saúde
- Biblioteca com cerca de 40 exercícios
- Criação e edição de fichas
- Modo treino offline
- Progressão por regras
- Prontidão em três perguntas
- Histórico, recordes e gráficos básicos
- Exportação e restauração dos dados

**Não entra agora** (não criar telas, menus nem tabelas para isto)

- Versão 2: testes físicos, Functional Score, calendário, medidas e fotos corporais, relatório em PDF
- Versão 3: assistente de IA, relógio, Apple Health, Health Connect, Garmin, Strava, nutrição, conquistas
- Só se o app for vendido: painel administrativo, vários usuários, pagamento, publicação nas lojas

## 3. Tecnologia

- PWA (site instalável na tela inicial) com React, TypeScript e Vite
- Banco local: IndexedDB, com Dexie
- Nuvem: Supabase (login, Postgres), em projeto separado de qualquer outro sistema
- Testes: Vitest para as regras e Playwright para os fluxos
- Regras de progressão em módulo próprio, com funções puras, sem depender de tela nem de banco

**Limites conhecidos da PWA**

- Não acessa Apple Health nem Health Connect. Isso exigirá app nativo ou híbrido no futuro; por isso as regras ficam separadas da interface.
- O aviso de fim de descanso pode não tocar com a tela bloqueada. O cronômetro deve calcular o tempo pelo horário de início, para estar certo ao voltar ao app.
- Manter a tela acesa durante o treino quando o aparelho permitir. Vibração é um extra, não uma dependência.

**Segurança**

- Row Level Security em todas as tabelas: cada registro só é acessível pelo próprio dono
- Cadastro público desativado depois de criada a conta do usuário
- Nenhuma chave secreta no código do navegador nem no repositório

## 4. Dados

| Tabela | Conteúdo principal |
|---|---|
| perfil | nascimento, altura, experiência, dias por semana, minutos por treino, equipamentos, limitações |
| peso_corporal | data, peso |
| exercicios | nome pt/en, padrão de movimento, músculos, equipamento, nível, instruções, erros, cuidados, incremento de carga, tipo de registro |
| fichas / ficha_exercicios | ordem, séries, faixa de repetições, RIR alvo, descanso |
| treinos | início, fim, ficha, prontidão, observações |
| series | treino, exercício, tipo (aquecimento ou válida), carga, repetições, segundos, metros, RIR, técnica, dor |

- IDs são UUID gerados no aparelho
- Todo registro tem `criado_em`, `atualizado_em` e `excluido_em` (exclusão lógica para sincronizar)
- Conflito entre aparelhos: vale a alteração mais recente por registro; séries de um treino nunca são descartadas em bloco
- Tipos de registro: carga e repetições, só repetições, tempo, carga e distância
- Datas exibidas no fuso America/Sao_Paulo

## 5. Telas

1. **Hoje:** treino do dia, botão "Começar", treinos feitos na semana, última evolução relevante
2. **Modo treino** (seção 6)
3. **Fichas:** criar, duplicar, editar, reordenar
4. **Exercícios:** busca, filtros por músculo e equipamento, página individual, cadastro próprio
5. **Progresso:** carga e repetição máxima estimada por exercício, recordes, frequência, séries por grupo muscular, peso corporal; visão de semana, mês e ano
6. **Perfil:** dados, limitações, equipamentos, tema, exportar, restaurar, excluir tudo

### Triagem de saúde

Antes do primeiro treino, perguntar em linguagem simples sobre: problema cardíaco conhecido; dor no peito em repouso ou em esforço; tontura ou desmaio; pressão alta ou outra doença crônica; remédio de uso contínuo; lesão que piora com exercício; orientação médica para só treinar com supervisão.

Qualquer "sim" mostra a recomendação de falar com um médico antes de começar. O app não diagnostica nem libera ninguém. Refazer a cada 12 meses ou quando a saúde mudar.

## 6. Modo treino

- Mostra: exercício atual, série atual, carga e repetições sugeridas, resultado da última vez e motivo da sugestão
- Campos já preenchidos com a sugestão; um toque conclui a série e inicia o descanso
- Carga e repetições ajustáveis com botões grandes de mais e menos, e também pelo teclado
- RIR em um toque (0, 1, 2, 3, 4+); se não informado, fica vazio, nunca inventado
- Técnica (boa, regular, ruim) e dor (sim, não) perguntadas uma vez ao fim de cada exercício
- Trocar exercício: sugere os de mesmo padrão de movimento, com equipamento disponível, respeitando as limitações
- Desfazer a última série, pular, adicionar série, mudar a ordem, observação livre
- Progresso do treino e previsão de tempo restante
- Salvamento a cada toque: fechar o app no meio não perde nada, e ao abrir ele oferece continuar
- Áreas de toque de no mínimo 48 px, números grandes, uso com uma mão

### Prontidão

Três notas de 1 a 5 antes do treino, com opção de pular: sono, disposição e corpo descansado (5 = ótimo nas três).

- Soma de 3 a 6: baixa
- Soma de 7 a 11: normal
- Soma de 12 a 15: alta
- Pulou: tratar como normal

É um registro pessoal, não uma medida médica. Prontidão alta não aumenta a carga sozinha.

## 7. Regras de progressão

Os números abaixo são pontos de partida e ficam em um único arquivo de configuração. Aplicar na ordem; a primeira regra que servir decide.

1. **Dor:** se houve dor no exercício na última sessão, não subir. Sugerir uma alternativa e avisar: dor forte, que persiste ou que piora pede avaliação profissional. Dor no peito, falta de ar anormal, tontura ou desmaio: parar o treino e procurar atendimento de urgência.
2. **Volta de pausa** (dias desde a última sessão do exercício): 14 a 27 dias, reduzir 10%; 28 dias ou mais, reduzir 20%.
3. **Semana leve:** manter a carga e fazer cerca de metade das séries.
4. **Prontidão baixa:** manter a carga e tirar uma série de cada exercício (mínimo de uma). O treino não conta como queda de desempenho.
5. **Primeira vez no exercício:** sem sugestão de carga. Orientar a começar leve e subir até sobrar cerca de 3 repetições.
6. **Reduzir 5%:** ficou abaixo do mínimo da faixa em duas ou mais séries válidas, em duas sessões seguidas.
7. **Subir:** todas as séries válidas chegaram ao topo da faixa, RIR informado e médio igual ou maior que o alvo, técnica boa e sem dor. Em exercícios por tempo ou distância, o RIR não se aplica e não é pedido.
8. **Manter:** qualquer outro caso, buscando mais uma repetição.

**Depois de uma pausa:** só contam as sessões feitas desde a volta.

**Incrementos padrão:** 2,5 kg para membros superiores, 5 kg para agachamento e terra, menor carga disponível para isolados. Se o aumento passar de 10% da carga atual, primeiro ampliar a faixa em 2 repetições. Arredondar para a carga que existe no equipamento.

**Exercícios sem carga ou por tempo:** progredir repetições ou segundos até o topo da faixa e depois sugerir uma variação mais difícil.

**Semana leve:** sugerir após 5 semanas seguidas de treino, ou quando três ou mais exercícios caírem na regra 6 na mesma semana. O usuário aceita ou recusa, e ela termina sozinha em 7 dias.

**Repetição máxima estimada:** fórmula de Epley, `carga x (1 + repetições / 30)`, só para séries de 1 a 10 repetições. Mostrar sempre como estimativa.

## 8. Exercícios iniciais

- **Agachar:** agachamento livre, agachamento goblet, leg press, agachamento búlgaro, avanço, subida no banco
- **Levantar do chão e quadril:** levantamento terra, terra romeno, terra com barra hexagonal, elevação de quadril, mesa flexora, balanço com kettlebell
- **Empurrar:** supino reto, supino inclinado com halteres, flexão, desenvolvimento com halteres, desenvolvimento em pé, paralelas, elevação lateral
- **Puxar:** barra fixa, puxada na frente, remada curvada, remada baixa, remada unilateral, face pull
- **Carregar:** farmer's walk, caminhada com carga de um lado, caminhada com peso abraçado, empurrar trenó
- **Tronco:** prancha, prancha lateral, dead bug, Pallof press, elevação de pernas
- **Braços e panturrilha:** rosca direta, tríceps na polia, panturrilha em pé
- **Mobilidade e equilíbrio:** mobilidade de tornozelo, alongamento de flexor do quadril, rotação torácica, equilíbrio em uma perna

Cada página traz: posição inicial e final, passo a passo, respiração, amplitude, ajuste do equipamento, músculos, erros comuns, cuidados e substituições.

**Imagens:** usar só fontes com licença verificada e registrar origem e licença de cada uma. Candidato a verificar: `free-exercise-db`, no GitHub. Sem imagem adequada, mostrar apenas o texto; nunca usar imagem de outro exercício nem gerada por IA para ensinar postura.

## 9. Modelo inicial de ficha

Três dias por semana, corpo inteiro, editável. Repetições em faixa e RIR alvo 2.

| Dia A | Dia B | Dia C |
|---|---|---|
| Agachamento goblet 3x8-12 | Terra romeno 3x8-10 | Leg press 3x10-12 |
| Supino reto 3x6-10 | Desenvolvimento com halteres 3x8-12 | Flexão 3x8-15 |
| Remada baixa 3x8-12 | Puxada na frente 3x8-12 | Remada unilateral 3x8-12 |
| Farmer's walk 3x30 m | Avanço 2x8-12 por perna | Caminhada com carga de um lado 3x20 m por lado |
| Prancha 3x30-45 s | Pallof press 2x10-12 por lado | Dead bug 2x8-12 por lado |

Ao criar a ficha, respeitar os equipamentos e as limitações do perfil e apontar o que foi trocado.

## 10. Visual

- Fundo preto e grafite, verde militar como cor de ação, branco no texto, bronze envelhecido só para recordes e marcos
- Tema escuro como padrão e tema claro disponível
- Aparência de equipamento de treino: números fortes, poucas caixas, sem gradientes nem brilhos
- Contraste mínimo AA (4,5:1 no texto), inclusive do verde e do bronze
- Usar as skills `design-taste-frontend` e `web-design-guidelines` se estiverem instaladas

## 11. Etapas

Fazer uma por vez. Ao fim de cada uma: testes passando, resumo do que funciona e do que falta, e parar para aprovação.

1. **Base:** projeto, navegação, tema, banco local, instalação no celular.
   Pronto quando: abre instalado e em modo avião.
2. **Exercícios e fichas:** biblioteca, busca, modelo inicial, edição.
   Pronto quando: dá para montar uma ficha do zero e ela continua lá após fechar o app.
3. **Modo treino:** seção 6 completa.
   Pronto quando: um treino inteiro é feito em modo avião, o app é fechado no meio e nada se perde.
4. **Progressão:** seção 7 completa.
   Pronto quando: cada regra, cada limite numérico e a ordem entre elas têm teste.
5. **Nuvem:** login, sincronização, RLS.
   Pronto quando: treino feito offline em um aparelho aparece no outro, e outro usuário não lê os dados.
6. **Progresso e dados:** gráficos, recordes, triagem, exportar, restaurar, excluir.
   Pronto quando: exportar, apagar tudo e restaurar devolve exatamente os mesmos dados.

Usar o app de verdade por duas semanas a partir da etapa 3, antes de seguir para a versão 2. Até a etapa 5, os dados ficam só no aparelho: incluir já na etapa 3 um botão simples de exportar cópia em JSON.

> Situação em 31/12/2026: etapas 1 a 4 prontas, com triagem e restauração de cópia adiantadas. O app passou a se chamar APEX ("Ad summa per disciplinam"), com visual novo, aba Logos (um versículo por dia) e cuidado por músculo. Esta nota vale sobre a seção 10 onde houver diferença: dourado é a cor de ação, verde marca o que foi feito, e há fotos de ambiente. A etapa 5 (login e sincronização) também está pronta, além de "Colar treino". Próxima: gráficos de evolução (etapa 6). APEX Score e IA continuam nas versões 2 e 3.

## 12. Primeiro comando

> Leia o PROJETO.md inteiro. Aponte dúvidas ou contradições, proponha a estrutura de pastas e espere minha aprovação. Depois faça somente a etapa 1.
