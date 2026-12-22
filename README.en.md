# Flowcraft — Visual Journey Studio
[Português](README.md) · [Live demo](https://viniciuslgreco.github.io/flowcraft/) · MVP 1.0.0

A visual workspace for authoring, reviewing, and simulating digital journeys before mockups. Available in English and Brazilian Portuguese, with light and dark themes.

![Atlas editor showing the graph and properties](docs/media/editor.png)

## Run locally

Use Node.js 26 LTS and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Import the [appointment example](examples/remarcacao.json), inspect its diagnostics, and simulate both outcomes.

![Building and simulating a journey](docs/media/demo.gif)

## Verify

```sh
npm run typecheck
npm test
npm exec -- playwright install chromium firefox webkit
npm run test:e2e
npm run build
```

The full editor suite uses installed Google Chrome. Core journeys run on the three Playwright browsers.

## Case study

Static diagrams leave reviewers to trace branches and dead ends by hand. Flowcraft combines authoring, targeted diagnostics, and manual simulation on one document. Atlas keeps the index, map, and properties in context. Keeping the graph independent of the canvas makes loops and outcomes testable without the UI.

Drafts live in the browser, and JSON v1 supports backup and handoff. Validation checks graph structure; simulation follows the choices made in the current session.

[Architecture](ARCHITECTURE.md) · [Atlas design system](DESIGN.md) · [Diagnostics](docs/media/diagnostico.png) · [Mobile simulator](docs/media/simulador-mobile.png)

## License

Distributed under the [MIT License](LICENSE).
