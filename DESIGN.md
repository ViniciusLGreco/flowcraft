# Flowcraft · Atlas

**Design System · Etapa 07**

Atlas é a identidade do Flowcraft. A jornada funciona como um mapa de decisões, com o índice à esquerda, o diagrama no centro e a inspeção à direita nas telas amplas. A marca usa três pontos e uma conexão dobrada. O símbolo ocupa 32–36 px, com 8 px livres ao redor e junto ao nome.

## Cor e contraste

A proporção 60–30–10 orienta o peso visual. O mapa e o fundo ocupam a maior área. Superfícies de inspeção e índice sustentam a leitura. O verde fica nas ações primárias, no foco e no percurso ativo. Erro e aviso usam cor semântica, ícone, texto e posição.

| Papel | Claro | Escuro |
|---|---|---|
| Fundo | #F1EEE7 | #151E19 |
| Superfície | #FBF9F3 | #1E2A23 |
| Superfície secundária | #EEEAE0 | #26342B |
| Mapa | #F3F0E8 | #18241D |
| Texto | #222D26 | #ECF3E5 |
| Texto secundário | #505C51 | #B7C6B8 |
| Divisor | #D8D7CA | #3B4B40 |
| Contorno de campo | #848C7F | #728577 |
| Ação e foco | #245D43 | #C5E69F |
| Texto sobre ação | #FFFFFF | #14281C |
| Seleção | #E4EBDD | #304636 |
| Sucesso | #276347 | #A9D6A9 |
| Aviso | #825000 | #F3C97D |
| Erro | #9B352A | #FFB2A6 |

A grade do diagrama mistura o token de grade com o fundo do mapa em intervalos de 19 px. Índice e aba ativa recebem uma variação discreta da superfície. Foco externo de 2 px com deslocamento de 3 px. Em listas roláveis, o contorno entra 2 px no item para permanecer visível. A etapa atual no mapa tem contorno adicional tracejado e marcador próprio. Nós visitados mantêm uma marca de confirmação.

## Tipografia e composição

- Segoe UI com fallback de sistema. Título da jornada fluido até 42 px em desktop. Em telas estreitas, a escala parte de 26 px. Consolas fica reservada a metadados, tipos de nó e medições.
- Títulos do índice e destinos de conexão usam 13–14 px. Campos de propriedades usam 14 px; rótulos, metadados e detalhes de percurso ficam em 12–13 px.
- Base de espaçamento de 4 px. Usar 8–12 px dentro dos controles e 13–18 px entre blocos do painel. Controles essenciais têm área interativa de pelo menos 44 px.
- Os comandos da jornada, o estado do rascunho e os arquivos formam uma barra sob a descrição. Em mobile, as ações da jornada ocupam a primeira linha e as ações de arquivo dividem a segunda linha com o estado do rascunho.
- A partir de 1171 px, a área de trabalho tem três colunas. Abaixo disso, a lista embutida substitui o índice. Abaixo de 760 px, mapa e inspeção são empilhados. A lista abre primeiro no celular. Durante a simulação, o painel vem antes do mapa.

## Componentes e estados

| Componente | Padrão |
|---|---|
| Nó | Início em cápsula, Etapa em cartão, Decisão com diamante e Fim com traço inferior duplo. Título e tipo aparecem no próprio nó. Uma borda descontínua indica nó isolado. |
| Conexão | Seta indica direção. Retorno usa tracejado. Rótulos ficam acima do traço. Durante a simulação, o caminho já percorrido ganha espessura e o segmento mais recente recebe um traçado breve. |
| Edição | Criar um nó leva às propriedades. No desktop, o título recebe foco. No celular, o painel fica em vista sem abrir o teclado automaticamente. O diagrama vazio tem ação para adicionar o primeiro nó. |
| Diagnóstico | A aba usa um indicador de erro bloqueante quando fechada. Cada ocorrência com alvo permite localizar no mapa ou abrir as propriedades. O atalho para uma conexão leva ao campo de rótulo no desktop. |
| Simulador | O painel distingue etapa atual, alternativas, desfecho e trilha cronológica. O contador informa passos consumidos do limite da sessão. Reiniciar, encerrar e localizar mantêm posições previsíveis. |
| Rascunho | O estado de salvamento permanece junto aos controles de arquivo. Falhas mostram a ação de recuperação disponível. Confirmações usam diálogo nativo, foco inicial em Cancelar e devolução de foco após fechar. |

## Movimento

| Evento | Duração | Tratamento |
|---|---:|---|
| Pressão e mudança de superfície | 120 ms | Fundo e contorno respondem sem deslocar o controle. |
| Seleção de nó | 140 ms | Preenchimento, borda e elevação. O estado anterior perde o destaque ao trocar a seleção. |
| Painel, confirmação e escolhas | 180 ms | Opacidade e pequeno deslocamento de entrada. Nas escolhas, só a opacidade muda. |
| Salvamento confirmado | 180 ms | Entrada do ícone após confirmação da gravação. |
| Conexão recém-percorrida | 260 ms | Traçado breve da origem ao destino. O realce estático já está aplicado quando o movimento começa. |

O mapa fica estático em repouso. A próxima ação substitui a anterior. Com `prefers-reduced-motion: reduce`, o traçado não é exibido e o foco, a navegação e os estados finais permanecem disponíveis.

## Linguagem

Usar ações específicas como **Adicionar nó**, **Localizar no mapa**, **Editar**, **Reiniciar** e **Encerrar**. Mensagens de falha explicam o estado do rascunho e mostram o próximo passo. A interface alterna entre português e inglês. Textos do autor preservam o idioma em que foram escritos.
