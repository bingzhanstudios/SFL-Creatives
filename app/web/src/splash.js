// splash.js — a tela de abertura: desenha a arte e escreve a versão.
import { drawSplash } from './arte.js';
import * as C from './config.js';
import { setLang } from './i18n.js';

drawSplash(document.getElementById('art'));
setLang(C.get().lang);
const VER = { pt: 'Versão', en: 'Version', es: 'Versión' };
window.effectsApp?.info().then((i) => { document.getElementById('ver').textContent = `${VER[C.get().lang] || VER.pt} ${i.version}`; }).catch(() => {});
