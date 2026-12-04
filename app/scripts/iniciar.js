// iniciar.js: abre o app no desenvolvimento (npm start).
// Tira a variável ELECTRON_RUN_AS_NODE antes: terminais e tarefas abertos de dentro de editores feitos em
// Electron (como o VS Code) às vezes a herdam, e com ela o Electron roda como Node puro, sem janela.
const { spawn } = require('node:child_process');
const electron = require('electron');   /* no Node, o pacote "electron" devolve o caminho do executável */

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
/* Linux com Wayland: o sistema não deixa o app escolher onde a janela aparece, e ela abria no canto da tela. Pelo
   XWayland a centralização funciona. Tem de vir no comando que abre o app: de dentro do main.js não pega
   (o instalado recebe o mesmo pelo executableArgs do package.json). EFFECTS_WAYLAND=1 fica no Wayland */
const x11 = process.platform === 'linux' && env.WAYLAND_DISPLAY && env.DISPLAY && !env.EFFECTS_WAYLAND ? ['--ozone-platform=x11'] : [];
const child = spawn(electron, ['.', ...x11, ...process.argv.slice(2)], { cwd: `${__dirname}/..`, env, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
