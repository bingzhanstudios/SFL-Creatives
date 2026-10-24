# safelayer editor (repositório effects-dae)

**safelayer editor** (marca da Safelayer Inc.): editor de imagens, vídeos e motion feito de efeitos, com três softwares: safelayer imagem, safelayer vídeo e safelayer motion. Por baixo o identificador continua `effects` (appId, repositório de atualizações, chaves de dados, pasta de dados "effects dae"): não trocar, senão quem tem o app instalado perde a atualização e os dados. Software da **Bingzhan Studios**, pela equipe **Aurea Sub Studio**, que faz softwares para melhorar as edições e criar features de software para dentro dos games da Bingzhan; dono: Renato Sousa. O primeiro é o threshold. **Leia o `PRD.md` antes de mudar qualquer coisa**: lá estão o estado atual, como o efeito funciona, o sistema visual e os próximos passos.

**Não existe mais versão web: o safelayer editor é só o software baixado (`app/`).** O editor fica em `app/web/` (index.html, src/, assets/). O site antigo da raiz foi removido em 24/10/2026 (está no histórico do Git, se precisar).

- Rodar o app: `cd app`, `npm install` (uma vez), `npm start`; gerar os .exe: `npm run dist` (ver `app/README.md`).
- Stack: HTML, CSS e JS puro (módulos ES, Canvas 2D e WebGL2). Sem framework, sem build, sem dependências.
- App de computador em `app/` (Electron) com o editor em `app/web`. As dependências ficam só em `app/` (ver `app/README.md`).
- Efeitos são funções puras em `app/web/src/` (sem DOM); `app/web/src/main.js` liga a interface.
- Visual do app: ferramenta profissional escura — superfícies grafite em camadas (`--bg` #0b0b0c, `--panel`, `--card`, `--well`, `--raise`), cantos de 10 a 14 px, segmentados com o item escolhido preenchido, sliders de bolinha branca, réguas para ângulo, fonte Inter com números alinhados. Verde-limão `#c6ff00` é o destaque (escolhido, ligado, principal); violeta `#8b5cf6` é o tempo (motion). Space Grotesk só na marca. **Nunca usar sombras.** **Nada de visual nativo do Windows:** barra de título, rolagem, listas suspensas, dicas e caixas de diálogo são sempre desenhadas pelo app.
- Textos e comentários em português. Textos da interface com a primeira letra maiúscula, siglas e teclas em maiúsculas (MP4, PNG, Ctrl+Z, Esc); só a marca em minúsculas ("safelayer editor", "safelayer vídeo"). Texto novo da interface entra também no dicionário de `app/web/src/i18n.js` (inglês e espanhol).
- Commits: `git -c user.name="Renato Sousa" -c user.email="170044799+myangdae@users.noreply.github.com" commit …`, frase curta no presente.
- **Trava: coautoria do Claude nunca aparece em nada** — nem em commit (nenhuma linha de coautoria ou assinatura de IA na mensagem), nem em PR, nem em arquivo do código. O autor é sempre só Renato Sousa. O repositório recusa sozinho: hooks em `.githooks/` (ativar num clone novo com `git config core.hooksPath .githooks`).
- Decisões novas: registrar em README.md → "Decisões", com data.
- Patch do app: subir `version` em `app/package.json`, escrever o que mudou no topo de `app/web/src/patches.js`, `npm run dist` e `npm run publicar` (cria a release em github.com/myangdae/effects-dae-atualizacoes; o app instalado baixa sozinho). Passo a passo em `app/README.md` → Patches.
