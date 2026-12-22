# Flowcraft — Visual Journey Studio
[English](README.en.md) · [Demonstração online](https://viniciuslgreco.github.io/flowcraft/) · MVP 1.0.0

Estúdio visual para desenhar, revisar e simular jornadas digitais antes dos mockups. Disponível em português e inglês, com temas claro e escuro.

![Editor Atlas com mapa e propriedades](docs/media/editor.png)

## Executar

Use Node.js 26 LTS e npm.

```sh
npm ci
npm run dev
```

Abra http://127.0.0.1:5173. Para experimentar, importe a [jornada de remarcação](examples/remarcacao.json), abra o Diagnóstico e simule as duas alternativas.

![Construção e simulação de uma jornada](docs/media/demo.gif)

## Verificar

```sh
npm run typecheck
npm test
npm exec -- playwright install chromium firefox webkit
npm run test:e2e
npm run build
```

A suíte completa do editor usa o Google Chrome instalado. Os testes essenciais usam os três navegadores do Playwright.

## Estudo de caso

Diagramas estáticos deixam a revisão de alternativas e becos sem saída a cargo de quem acompanha as setas. O Flowcraft reúne autoria, diagnóstico focalizado e simulação manual sobre o mesmo documento. O mapa Atlas mantém índice, percurso e propriedades em contexto. O modelo independente do canvas permite testar ciclos e finais sem depender da interface.

O rascunho fica no navegador e o JSON v1 permite backup e troca de arquivos. A validação cobre a estrutura, enquanto a simulação exercita as escolhas feitas na sessão.

[Arquitetura](ARCHITECTURE.md) · [Identidade Atlas](DESIGN.md) · [Diagnóstico](docs/media/diagnostico.png) · [Simulador mobile](docs/media/simulador-mobile.png)

## Licença

Distribuído sob a [Licença MIT](LICENSE).
