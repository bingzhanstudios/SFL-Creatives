// iniciar.js — abre o app no desenvolvimento (npm start).
// Tira a variável ELECTRON_RUN_AS_NODE antes: terminais e tarefas abertos de dentro de editores feitos em
// Electron (como o VS Code) às vezes a herdam, e com ela o Electron roda como Node puro, sem janela.
const { spawn } = require('node:child_process');
const electron = require('electron');   /* no Node, o pacote "electron" devolve o caminho do executável */

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(electron, ['.', ...process.argv.slice(2)], { cwd: `${__dirname}/..`, env, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
