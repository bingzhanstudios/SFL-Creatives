// splash.js — a tela de abertura (a arte é assets/abertura.webp): escreve a versão.
import * as C from './config.js';
import { setLang } from './i18n.js';

setLang(C.get().lang);
const VER = { pt: 'Versão', en: 'Version', es: 'Versión' };
window.effectsApp?.info().then((i) => { document.getElementById('ver').textContent = `${VER[C.get().lang] || VER.pt} ${i.version}`; }).catch(() => {});
