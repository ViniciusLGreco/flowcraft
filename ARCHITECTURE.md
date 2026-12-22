# Arquitetura do Flowcraft

Aplicação estática em Vue e TypeScript, empacotada pelo Vite.

- `src/journey` contém documento, operações puras de edição, análise de alcance e máquina de estados. O simulador usa a mesma inspeção estrutural do editor.
- `src/studio` coordena a interface Atlas. Vue Flow recebe uma projeção do documento. A posição de arraste é transitória até a operação de edição.
- `src/storage` valida o JSON v1 antes de substituir a revisão, mantém um rascunho local com debounce de 400 ms e compara a última versão persistida antes de salvar. Web Locks serializa a gravação entre abas quando disponível. O fallback por comparação não é atômico.
- `src/i18n` contém os catálogos pt-BR e en. O texto autoral é preservado.

O contrato v1 limita o arquivo a 1 MiB, 100 nós e 250 conexões. Erros de integridade impedem abrir o arquivo, enquanto erros de jornada permitem editar e bloquear apenas a simulação. Uma sessão percorre até 200 transições.

O build estático pode ser servido em um subdiretório. A demonstração e a execução local têm armazenamentos independentes, por origem.
