// i18n.js — idiomas do safelayer editor (português, inglês, espanhol).
// O app é escrito em português; o tradutor troca, pelo dicionário abaixo, os textos da página, as dicas
// (data-title, data-tip), os rótulos de leitor de tela (aria-label) e os placeholders — também o que a página
// escreve depois (um observador acompanha). Texto que não está no dicionário fica em português.
// Dicionário: [português, inglês, espanhol].
const D = [
  // launcher, abertura
  ['início', 'home', 'inicio'], ['procurando…', 'checking…', 'buscando…'], ['atualizar', 'update', 'actualizar'], ['atualizado', 'up to date', 'actualizado'],
  ['o que vamos criar hoje?', 'what are we making today?', '¿qué vamos a crear hoy?'],
  ['três softwares, o mesmo motor de efeitos e packs de presets prontos · grátis', 'three apps, one effects engine and ready-made preset packs · free', 'tres programas, el mismo motor de efectos y packs de presets listos · gratis'],
  ['foto e texto', 'photo and text', 'foto y texto'],
  ['retícula, threshold, bitmap, neon, glifos e mais; exporta PNG e SVG na medida certa para impressão', 'halftone, threshold, bitmap, neon, glyphs and more; exports PNG and SVG at the right size for print', 'trama, threshold, bitmap, neón, glifos y más; exporta PNG y SVG a la medida justa para impresión'],
  ['10 efeitos', '10 effects', '10 efectos'], ['abrir', 'open', 'abrir'], ['vídeo', 'video', 'vídeo'],
  ['linha do tempo de verdade: corte, apare, monte faixas de vídeo, foto e áudio, com efeitos, looks e transições em cada clipe; legenda automática e MP4 com som', 'a real timeline: cut, trim, build video, photo and audio tracks, with effects, looks and transitions on every clip; automatic captions and MP4 with sound', 'línea de tiempo de verdad: corta, recorta, monta pistas de vídeo, foto y audio, con efectos, looks y transiciones en cada clip; subtítulos automáticos y MP4 con sonido'],
  ['linha do tempo', 'timeline', 'línea de tiempo'], ['7 efeitos · 23 looks', '7 effects · 23 looks', '7 efectos · 23 looks'], ['animação', 'animation', 'animación'],
  ['marque o início e o fim e o efeito anima sozinho; linha do tempo, curvas e exportação em vídeo', 'mark the start and the end and the effect animates itself; timeline, curves and video export', 'marca el inicio y el final y el efecto se anima solo; línea de tiempo, curvas y exportación en vídeo'],
  ['quadros-chave', 'keyframes', 'fotogramas clave'], ['24 · 30 · 60 q/s', '24 · 30 · 60 fps', '24 · 30 · 60 fps'], ['novidades da', "what's new in", 'novedades de la'],
  ['procurar atualização', 'check for updates', 'buscar actualización'],
  ['· equipe Aurea Sub Studio · softwares para melhorar as edições e criar features para dentro dos games da Bingzhan', '· Aurea Sub Studio team · software to improve editing and build features for Bingzhan games', '· equipo Aurea Sub Studio · programas para mejorar las ediciones y crear funciones para los juegos de Bingzhan'],
  ['imagem, vídeo', 'image, video', 'imagen, vídeo'], ['e motion', 'and motion', 'y motion'], ['efeitos, packs de presets e animação, do nosso jeito', 'effects, preset packs and animation, our way', 'efectos, packs de presets y animación, a nuestra manera'],
  ['abrindo…', 'opening…', 'abriendo…'], ['· equipe Aurea Sub Studio', '· Aurea Sub Studio team', '· equipo Aurea Sub Studio'],
  ['sem atualizações · clique para procurar de novo', 'no updates · click to check again', 'sin actualizaciones · haz clic para buscar de nuevo'],
  ['reinicia e já abre na versão nova', 'restarts straight into the new version', 'reinicia y abre ya en la versión nueva'], ['baixar a versão nova', 'download the new version', 'descargar la versión nueva'],
  ['atualizações desligadas', 'updates off', 'actualizaciones desactivadas'], ['sem conexão · tentar de novo', 'offline · try again', 'sin conexión · reintentar'],
  // vídeo: topo, projetos, biblioteca
  ['pular para o inspetor', 'skip to the inspector', 'saltar al inspector'], ['voltar ao início', 'back to home', 'volver al inicio'], ['projetos', 'projects', 'proyectos'], ['projetos · Ctrl+O', 'projects · Ctrl+O', 'proyectos · Ctrl+O'],
  ['renomear o projeto', 'rename the project', 'renombrar el proyecto'], ['nome do projeto', 'project name', 'nombre del proyecto'], ['Histórico', 'History', 'Historial'],
  ['desfazer', 'undo', 'deshacer'], ['desfazer · Ctrl+Z', 'undo · Ctrl+Z', 'deshacer · Ctrl+Z'], ['refazer', 'redo', 'rehacer'], ['refazer · Ctrl+Shift+Z', 'redo · Ctrl+Shift+Z', 'rehacer · Ctrl+Shift+Z'],
  ['formato do projeto', 'project format', 'formato del proyecto'], ['importar vídeos, fotos e músicas · Ctrl+I', 'import videos, photos and music · Ctrl+I', 'importar vídeos, fotos y música · Ctrl+I'],
  ['importar mídia', 'import media', 'importar medios'], ['exportar a montagem · Ctrl+E', 'export the edit · Ctrl+E', 'exportar el montaje · Ctrl+E'], ['exportar vídeo', 'export video', 'exportar vídeo'],
  ['Projetos', 'Projects', 'Proyectos'], ['tudo fica salvo dentro do app, sozinho, a cada mudança', 'everything is saved inside the app, automatically, on every change', 'todo se guarda dentro de la app, solo, con cada cambio'],
  ['novo projeto', 'new project', 'nuevo proyecto'], ['nome do novo projeto', 'new project name', 'nombre del nuevo proyecto'], ['Formato', 'Format', 'Formato'], ['criar e abrir', 'create and open', 'crear y abrir'],
  ['nenhum projeto ainda: dê um nome e crie o primeiro', 'no projects yet: name one and create it', 'aún no hay proyectos: ponle nombre y crea el primero'],
  ['duplicar', 'duplicate', 'duplicar'], ['excluir', 'delete', 'eliminar'], ['salvo', 'saved', 'guardado'], ['salvando…', 'saving…', 'guardando…'], ['agora', 'now', 'ahora'],
  ['Biblioteca', 'Library', 'Biblioteca'], ['mídia', 'media', 'medios'], ['efeitos', 'effects', 'efectos'], ['transições', 'transitions', 'transiciones'], ['+ importar', '+ import', '+ importar'],
  ['vídeos, fotos e músicas · ou arraste para cá', 'videos, photos and music · or drag here', 'vídeos, fotos y música · o arrastra aquí'], ['Importar por tipo', 'Import by type', 'Importar por tipo'],
  ['+ vídeo', '+ video', '+ vídeo'], ['+ foto', '+ photo', '+ foto'], ['+ áudio', '+ audio', '+ audio'],
  ['os efeitos do safelayer, com todos os ajustes, em cada clipe: clique para pôr no clipe escolhido ou arraste até um clipe', 'the effects from safelayer, with every setting, on each clip: click to add to the selected clip or drag onto a clip', 'los efectos de safelayer, con todos los ajustes, en cada clip: haz clic para ponerlo en el clip elegido o arrástralo a un clip'],
  ['clique para aplicar no clipe escolhido, ou arraste até um clipe da linha do tempo', 'click to apply to the selected clip, or drag onto a timeline clip', 'haz clic para aplicarlo al clip elegido, o arrástralo a un clip de la línea de tiempo'],
  ['vale para o clipe escolhido: a entrada (o começo dele) ou a saída', 'applies to the selected clip: the in (its start) or the out', 'vale para el clip elegido: la entrada (su comienzo) o la salida'],
  ['dissolver', 'dissolve', 'disolver'], ['o clipe anterior se mistura com este', 'the previous clip blends into this one', 'el clip anterior se mezcla con este'], ['mergulho no preto', 'dip to black', 'fundido a negro'],
  ['entra vindo do preto', 'comes in from black', 'entra desde el negro'], ['fade de saída', 'fade out', 'fundido de salida'], ['termina indo para o preto', 'ends going to black', 'termina yendo a negro'],
  ['sem transição', 'no transition', 'sin transición'], ['corte seco', 'hard cut', 'corte seco'], ['arraste para a linha do tempo · duplo clique põe no fim', 'drag to the timeline · double-click adds to the end', 'arrastra a la línea de tiempo · doble clic lo pone al final'],
  // visualizador e transporte
  ['Visualizador', 'Viewer', 'Visor'], ['Prévia da montagem', 'Edit preview', 'Vista previa del montaje'], ['monte o seu vídeo', 'build your video', 'monta tu vídeo'],
  ['importe vídeos, fotos e músicas e arraste para a linha do tempo', 'import videos, photos and music and drag them to the timeline', 'importa vídeos, fotos y música y arrástralos a la línea de tiempo'],
  ['ir para o início · Home', 'go to start · Home', 'ir al inicio · Home'], ['início · Home', 'start · Home', 'inicio · Home'], ['quadro anterior · seta esquerda', 'previous frame · left arrow', 'fotograma anterior · flecha izquierda'],
  ['quadro anterior · ←', 'previous frame · ←', 'fotograma anterior · ←'], ['tocar / pausar · espaço', 'play / pause · space', 'reproducir / pausar · espacio'], ['tocar', 'play', 'reproducir'], ['pausar', 'pause', 'pausar'],
  ['próximo quadro · seta direita', 'next frame · right arrow', 'fotograma siguiente · flecha derecha'], ['próximo quadro · →', 'next frame · →', 'fotograma siguiente · →'], ['ir para o fim · End', 'go to end · End', 'ir al final · End'], ['fim · End', 'end · End', 'final · End'],
  // inspetor
  ['Inspetor', 'Inspector', 'Inspector'], ['Painel', 'Panel', 'Panel'], ['inspetor', 'inspector', 'inspector'], ['mixer de áudio · Ctrl+M', 'audio mixer · Ctrl+M', 'mezclador de audio · Ctrl+M'], ['mixer', 'mixer', 'mezclador'],
  ['nenhum clipe', 'no clip', 'ningún clip'], ['escolha um clipe na linha do tempo para ajustar escala, cor, look, velocidade e transições', 'pick a clip on the timeline to adjust scale, color, look, speed and transitions', 'elige un clip en la línea de tiempo para ajustar escala, color, look, velocidad y transiciones'],
  ['clipe', 'clip', 'clip'], ['velocidade', 'speed', 'velocidad'], ['volume', 'volume', 'volumen'], ['duração', 'duration', 'duración'], ['duração da foto', 'photo duration', 'duración de la foto'],
  ['cortar no cursor · S', 'cut at playhead · S', 'cortar en el cursor · S'], ['cortar no cursor', 'cut at playhead', 'cortar en el cursor'], ['duplicar · Ctrl+D', 'duplicate · Ctrl+D', 'duplicar · Ctrl+D'],
  ['excluir · Delete (Shift: fecha o buraco)', 'delete · Delete (Shift: closes the gap)', 'eliminar · Delete (Shift: cierra el hueco)'],
  ['o som do vídeo vira um clipe de áudio, numa faixa de áudio', 'the video sound becomes an audio clip, on an audio track', 'el sonido del vídeo se vuelve un clip de audio, en una pista de audio'], ['separar o áudio', 'detach audio', 'separar el audio'],
  ['transformar', 'transform', 'transformar'], ['zerar', 'reset', 'restablecer'], ['Encaixe no quadro', 'Fit in frame', 'Encaje en el cuadro'], ['cabe inteiro no quadro', 'fits entirely in the frame', 'cabe entero en el cuadro'], ['encaixar', 'fit', 'encajar'],
  ['cobre o quadro todo (corta as sobras)', 'covers the whole frame (crops the rest)', 'cubre todo el cuadro (recorta lo que sobra)'], ['preencher', 'fill', 'rellenar'], ['estica até as bordas', 'stretches to the edges', 'estira hasta los bordes'], ['esticar', 'stretch', 'estirar'],
  ['Movimento', 'Motion', 'Movimiento'], ['parada', 'still', 'quieta'], ['zoom lento para dentro', 'slow zoom in', 'zoom lento hacia dentro'], ['aproximar', 'zoom in', 'acercar'], ['zoom lento para fora', 'slow zoom out', 'zoom lento hacia fuera'], ['afastar', 'zoom out', 'alejar'],
  ['passeia de um lado ao outro', 'pans from one side to the other', 'recorre de un lado al otro'], ['panorâmica', 'pan', 'panorámica'],
  ['escala', 'scale', 'escala'], ['posição x', 'position x', 'posición x'], ['posição horizontal', 'horizontal position', 'posición horizontal'], ['posição y', 'position y', 'posición y'], ['posição vertical', 'vertical position', 'posición vertical'],
  ['rotação', 'rotation', 'rotación'], ['opacidade', 'opacity', 'opacidad'], ['cor', 'color', 'color'], ['brilho', 'glow', 'brillo'], ['contraste', 'contrast', 'contraste'], ['saturação', 'saturation', 'saturación'], ['matiz', 'hue', 'tono'],
  ['efeito', 'effect', 'efecto'], ['sem efeito', 'no effect', 'sin efecto'], ['Efeito do clipe', 'Clip effect', 'Efecto del clip'], ['nenhum', 'none', 'ninguno'], ['padrão', 'default', 'predeterminado'], ['acabamento', 'finish', 'acabado'],
  ['brilho que vaza das luzes', 'glow bleeding from the lights', 'brillo que sale de las luces'], ['grão', 'grain', 'grano'], ['cromático', 'chromatic', 'cromático'], ['aberração cromática', 'chromatic aberration', 'aberración cromática'], ['vinheta', 'vignette', 'viñeta'],
  ['transição', 'transition', 'transición'], ['Entrada', 'In', 'Entrada'], ['corte', 'cut', 'corte'], ['do preto', 'from black', 'desde negro'], ['entrada', 'in', 'entrada'], ['duração da entrada', 'in duration', 'duración de la entrada'], ['saída', 'out', 'salida'],
  ['ligado', 'on', 'activado'], ['desligado', 'off', 'desactivado'],
  // linha do tempo
  ['Linha do tempo', 'Timeline', 'Línea de tiempo'], ['Ferramenta', 'Tool', 'Herramienta'], ['seleção: mover e aparar · V', 'selection: move and trim · V', 'selección: mover y recortar · V'], ['seleção', 'selection', 'selección'],
  ['lâmina: clique para cortar · B', 'blade: click to cut · B', 'cuchilla: haz clic para cortar · B'], ['lâmina', 'blade', 'cuchilla'], ['ímã: gruda nas bordas e no cursor · N', 'snap: sticks to edges and the playhead · N', 'imán: se pega a los bordes y al cursor · N'], ['ímã', 'snap', 'imán'],
  ['Faixas', 'Tracks', 'Pistas'], ['nova faixa de vídeo, por cima', 'new video track, on top', 'nueva pista de vídeo, encima'], ['+ faixa de vídeo', '+ video track', '+ pista de vídeo'], ['nova faixa de áudio', 'new audio track', 'nueva pista de audio'], ['+ faixa de áudio', '+ audio track', '+ pista de audio'],
  ['s corta no cursor · Delete exclui', 's cuts at the playhead · Delete removes', 's corta en el cursor · Delete elimina'], ['zoom', 'zoom', 'zoom'], ['zoom da linha do tempo', 'timeline zoom', 'zoom de la línea de tiempo'],
  ['esconder a imagem', 'hide the picture', 'ocultar la imagen'], ['mudo', 'mute', 'silencio'], ['solo: só esta faixa toca', 'solo: only this track plays', 'solo: solo suena esta pista'], ['remover a faixa (vazia)', 'remove the track (empty)', 'quitar la pista (vacía)'],
  ['gravando o vídeo…', 'recording the video…', 'grabando el vídeo…'], ['cancelar', 'cancel', 'cancelar'],
  ['som do vídeo', 'video sound', 'sonido del vídeo'], ['áudio', 'audio', 'audio'], ['pan: esquerda ↔ direita · duplo clique centraliza', 'pan: left ↔ right · double-click centers', 'pan: izquierda ↔ derecha · doble clic centra'],
  // editor de imagem e motion
  ['pular para os ajustes', 'skip to the settings', 'saltar a los ajustes'], ['safelayer editor, início', 'safelayer editor, home', 'safelayer editor, inicio'], ['projeto', 'project', 'proyecto'], ['sem arquivo', 'no file', 'sin archivo'], ['Modo de edição', 'Editing mode', 'Modo de edición'],
  ['imagem · Ctrl+1', 'image · Ctrl+1', 'imagen · Ctrl+1'], ['imagem', 'image', 'imagen'], ['vídeo · Ctrl+2', 'video · Ctrl+2', 'vídeo · Ctrl+2'], ['motion · Ctrl+3', 'motion · Ctrl+3', 'motion · Ctrl+3'], ['Efeitos', 'Effects', 'Efectos'],
  ['reiniciar para atualizar', 'restart to update', 'reiniciar para actualizar'], ['arranjo das janelas', 'window layout', 'disposición de ventanas'], ['painel à direita', 'panel on the right', 'panel a la derecha'], ['painel à esquerda', 'panel on the left', 'panel a la izquierda'], ['janelas soltas', 'floating windows', 'ventanas sueltas'],
  ['mostrar ou esconder os ajustes', 'show or hide the settings', 'mostrar u ocultar los ajustes'], ['ajustes · \\', 'settings · \\', 'ajustes · \\'], ['abrir imagem', 'open image', 'abrir imagen'], ['exportar PNG', 'export PNG', 'exportar PNG'], ['Ferramentas', 'Tools', 'Herramientas'],
  ['mover · V', 'move · V', 'mover · V'], ['pincel de desmanchar · P', 'smudge brush · P', 'pincel de deshacer · P'], ['desmanchar · P', 'smudge · P', 'deshacer · P'], ['conta-gotas: retirar uma cor · I', 'eyedropper: remove a color · I', 'cuentagotas: quitar un color · I'], ['conta-gotas · I', 'eyedropper · I', 'cuentagotas · I'],
  ['usar um texto como origem · T', 'use text as the source · T', 'usar un texto como origen · T'], ['texto · T', 'text · T', 'texto · T'], ['réguas', 'rulers', 'reglas'], ['atualizações e novidades', "updates and what's new", 'actualizaciones y novedades'], ['atualizações', 'updates', 'actualizaciones'], ['atalhos · ?', 'shortcuts · ?', 'atajos · ?'],
  ['trocar a unidade da régua', 'change the ruler unit', 'cambiar la unidad de la regla'], ['solte uma imagem aqui', 'drop an image here', 'suelta una imagen aquí'], ['ou clique para escolher · também dá para colar (Ctrl+V)', 'or click to choose · you can also paste (Ctrl+V)', 'o haz clic para elegir · también puedes pegar (Ctrl+V)'],
  ['escolher arquivo', 'choose file', 'elegir archivo'], ['usar um exemplo', 'use a sample', 'usar un ejemplo'], ['segure para ver o antes', 'hold to see the before', 'mantén para ver el antes'], ['segure para ver o', 'hold to see the', 'mantén para ver el'], ['antes', 'before', 'antes'],
  ['arraste para ir a um ponto', 'drag to go to a point', 'arrastra para ir a un punto'], ['marcar o início com os ajustes de agora', 'mark the start with the current settings', 'marcar el inicio con los ajustes actuales'], ['clique para marcar', 'click to mark', 'haz clic para marcar'],
  ['marcar o fim com os ajustes de agora', 'mark the end with the current settings', 'marcar el final con los ajustes actuales'], ['fim', 'end', 'final'], ['limpar', 'clear', 'limpiar'], ['som desligado', 'sound off', 'sonido apagado'], ['ajustes ·', 'settings ·', 'ajustes ·'],
  ['recolher tudo', 'collapse all', 'contraer todo'], ['abrir tudo', 'expand all', 'expandir todo'], ['abra uma imagem ou um vídeo (ou use o exemplo) para ver o efeito. Dá para ajustar antes: fica guardado', 'open an image or a video (or use the sample) to see the effect. You can adjust first: it is kept', 'abre una imagen o un vídeo (o usa el ejemplo) para ver el efecto. Puedes ajustar antes: se guarda'],
  ['pack de looks', 'looks pack', 'pack de looks'], ['Looks do pack', 'Pack looks', 'Looks del pack'], ['um clique aplica o efeito já ajustado; os detalhes ficam nos blocos de baixo', 'one click applies the tuned effect; the details are in the blocks below', 'un clic aplica el efecto ya ajustado; los detalles están en los bloques de abajo'],
  ['predefinição', 'preset', 'preajuste'], ['ponto de partida; depois ajuste à vontade', 'a starting point; then adjust freely', 'punto de partida; después ajusta a tu gusto'], ['inverter', 'invert', 'invertir'], ['original', 'original', 'original'], ['cor do fósforo', 'phosphor color', 'color del fósforo'],
  ['gráfico', 'graphic', 'gráfico'], ['grade', 'grid', 'rejilla'], ['sombra', 'shadow', 'sombra'], ['fenda', 'slot', 'ranura'], ['só linhas', 'lines only', 'solo líneas'], ['tubo', 'tube', 'tubo'], ['linhas', 'lines', 'líneas'], ['curva', 'curve', 'curva'], ['halo', 'halo', 'halo'], ['reação', 'response', 'reacción'], ['ruído', 'noise', 'ruido'],
  ['fita', 'tape', 'cinta'], ['locadora', 'rental store', 'videoclub'], ['gravada da TV', 'taped off TV', 'grabada de la TV'], ['quase limpa', 'almost clean', 'casi limpia'], ['distorção', 'distortion', 'distorsión'], ['vazar', 'bleed', 'sangrado'], ['desalinho', 'tracking', 'desalineado'],
  ['símbolos', 'symbols', 'símbolos'], ['quadrados', 'squares', 'cuadrados'], ['cor do fundo', 'background color', 'color de fondo'], ['fundo', 'background', 'fondo'], ['quadrado', 'square', 'cuadrado'], ['símbolo', 'symbol', 'símbolo'], ['cor da imagem', 'image color', 'color de la imagen'],
  ['célula', 'cell', 'celda'], ['cheios', 'filled', 'llenos'], ['soltos', 'loose', 'sueltos'], ['canto', 'corner', 'esquina'], ['troca', 'swap', 'cambio'], ['aparece no', 'shows in', 'aparece en'], ['escuro', 'dark', 'oscuro'], ['claro', 'light', 'claro'], ['escolha', 'choice', 'elección'],
  ['sorteio', 'random', 'sorteo'], ['pelo tom', 'by tone', 'por tono'], ['paleta', 'palette', 'paleta'], ['quente no', 'hot in', 'caliente en'], ['difusão', 'diffusion', 'difusión'], ['faixas', 'bands', 'franjas'], ['suave', 'smooth', 'suave'], ['exposição', 'exposure', 'exposición'],
  ['rastro', 'trail', 'rastro'], ['tamanho', 'size', 'tamaño'], ['ângulo', 'angle', 'ángulo'], ['some', 'fades', 'se desvanece'], ['abre', 'spreads', 'abre'], ['tela', 'screen', 'pantalla'], ['matriz de pontos', 'dot matrix', 'matriz de puntos'], ['TV antiga', 'old TV', 'TV antigua'], ['neon de linhas', 'line neon', 'neón de líneas'],
  ['pixel', 'pixel', 'píxel'], ['pontos', 'dots', 'puntos'], ['pixels', 'pixels', 'píxeles'], ['onda', 'wave', 'onda'], ['falha', 'glitch', 'falla'], ['cores da paleta', 'palette colors', 'colores de la paleta'], ['luz na borda', 'edge light', 'luz en el borde'], ['acende no', 'lights up in', 'se enciende en'],
  ['pontilhado', 'dithering', 'punteado'], ['grade fixa', 'fixed grid', 'rejilla fija'], ['ruído vivo', 'live noise', 'ruido vivo'], ['tamanho do pixel', 'pixel size', 'tamaño del píxel'], ['método', 'method', 'método'], ['ordenado', 'ordered', 'ordenado'],
  ['retícula', 'halftone', 'trama'], ['jornal', 'newspaper', 'periódico'], ['pop art', 'pop art', 'pop art'], ['gotas', 'drops', 'gotas'], ['gravura', 'engraving', 'grabado'], ['forma', 'shape', 'forma'], ['círculo', 'circle', 'círculo'], ['losango', 'diamond', 'rombo'], ['linha', 'line', 'línea'],
  ['separação CMYK', 'CMYK separation', 'separación CMYK'], ['irregular', 'irregular', 'irregular'], ['fundir', 'merge', 'fundir'], ['relevo', 'relief', 'relieve'], ['altura', 'height', 'altura'], ['traço', 'stroke', 'trazo'], ['sobe no', 'rises on', 'sube en'], ['linhas de trás', 'back lines', 'líneas de atrás'],
  ['escondidas', 'hidden', 'ocultas'], ['aparecendo', 'showing', 'visibles'], ['ajustes da imagem', 'image settings', 'ajustes de la imagen'], ['tons', 'tones', 'tonos'], ['auto', 'auto', 'auto'], ['cores', 'colors', 'colores'], ['tinta', 'ink', 'tinta'], ['suavizar', 'smooth', 'suavizar'],
  ['origem e fundo', 'source and background', 'origen y fondo'], ['origem', 'source', 'origen'], ['texto', 'text', 'texto'], ['degradê', 'gradient', 'degradado'], ['manter', 'keep', 'mantener'], ['transparente', 'transparent', 'transparente'], ['retirar uma cor da imagem', 'remove a color from the image', 'quitar un color de la imagen'],
  ['conta-gotas', 'eyedropper', 'cuentagotas'], ['tolerância', 'tolerance', 'tolerancia'], ['reprodução', 'playback', 'reproducción'], ['PNG deste quadro', 'PNG of this frame', 'PNG de este fotograma'], ['trecho', 'section', 'tramo'], ['movimento', 'motion', 'movimiento'], ['linear', 'linear', 'lineal'],
  ['vai e volta', 'back and forth', 'ida y vuelta'], ['só ida', 'one way', 'solo ida'], ['camadas', 'layers', 'capas'], ['giro', 'spin', 'giro'], ['foco', 'focus', 'foco'], ['usar com o halftone', 'use with the halftone', 'usar con la trama'], ['desmanchar', 'smudge', 'deshacer'], ['pincel', 'brush', 'pincel'],
  ['puxar', 'pull', 'tirar'], ['girar', 'twirl', 'girar'], ['voltar', 'restore', 'volver'], ['força', 'strength', 'fuerza'], ['derreter', 'melt', 'derretir'], ['arquivo', 'file', 'archivo'], ['tamanho do arquivo', 'file size', 'tamaño del archivo'], ['largura', 'width', 'ancho'],
  ['manter a proporção', 'keep proportions', 'mantener la proporción'], ['resolução', 'resolution', 'resolución'], ['fechar · Esc', 'close · Esc', 'cerrar · Esc'], ['procurar agora', 'check now', 'buscar ahora'], ['reiniciar e atualizar', 'restart and update', 'reiniciar y actualizar'],
  ['novidades das versões', 'release notes', 'novedades de las versiones'], ['atalhos', 'shortcuts', 'atajos'], ['desfazer · refazer', 'undo · redo', 'deshacer · rehacer'], ['modo imagem · vídeo · motion', 'image · video · motion mode', 'modo imagen · vídeo · motion'], ['exportar', 'export', 'exportar'],
  ['b (segurar)', 'b (hold)', 'b (mantener)'], ['ver o antes', 'see the before', 'ver el antes'], ['espaço', 'space', 'espacio'], ['tocar / pausar (vídeo e motion)', 'play / pause (video and motion)', 'reproducir / pausar (vídeo y motion)'], ['mostrar / esconder os ajustes', 'show / hide the settings', 'mostrar / ocultar los ajustes'],
  ['mover · pincel · conta-gotas · texto', 'move · brush · eyedropper · text', 'mover · pincel · cuentagotas · texto'], ['clique no número', 'click the number', 'clic en el número'], ['digitar o valor exato de um ajuste', 'type the exact value of a setting', 'escribir el valor exacto de un ajuste'],
  ['fecha menu, pincel e esta janela', 'closes menu, brush and this window', 'cierra menú, pincel y esta ventana'], ['esta lista', 'this list', 'esta lista'],
  // menu (esc) e configurações
  ['menu', 'menu', 'menú'], ['continuar', 'continue', 'continuar'], ['configurações', 'settings', 'configuración'], ['mapa de teclas', 'key map', 'mapa de teclas'], ['novidades', "what's new", 'novedades'], ['sair do safelayer editor', 'quit safelayer editor', 'salir de safelayer editor'],
  ['Esc abre e fecha este menu', 'Esc opens and closes this menu', 'Esc abre y cierra este menú'], ['geral', 'general', 'general'], ['idioma', 'language', 'idioma'], ['tamanho da interface', 'interface size', 'tamaño de la interfaz'], ['animações', 'animations', 'animaciones'],
  ['normais', 'normal', 'normales'], ['reduzidas', 'reduced', 'reducidas'], ['ao abrir o app', 'when the app opens', 'al abrir la app'], ['tela de abertura', 'splash screen', 'pantalla de inicio'], ['mostrar', 'show', 'mostrar'], ['pular', 'skip', 'omitir'],
  ['procurar sozinho', 'check automatically', 'buscar solo'], ['ao abrir e a cada 6 h', 'on open and every 6 h', 'al abrir y cada 6 h'], ['versão instalada', 'installed version', 'versión instalada'], ['padrões do vídeo', 'video defaults', 'valores del vídeo'],
  ['formato do projeto novo', 'new project format', 'formato del proyecto nuevo'], ['quadros por segundo', 'frames per second', 'fotogramas por segundo'], ['duração da foto nova', 'new photo duration', 'duración de la foto nueva'], ['ímã ao abrir', 'snap on open', 'imán al abrir'],
  ['qualidade da exportação', 'export quality', 'calidad de exportación'], ['alta', 'high', 'alta'], ['média', 'medium', 'media'], ['leve', 'light', 'ligera'], ['arquivo exportado', 'exported file', 'archivo exportado'], ['imagem e motion', 'image and motion', 'imagen y motion'],
  ['lembrar os últimos ajustes', 'remember the last settings', 'recordar los últimos ajustes'], ['apagar os ajustes guardados', 'clear the saved settings', 'borrar los ajustes guardados'], ['arranjo padrão das janelas', 'default window layout', 'disposición predeterminada de ventanas'],
  ['restaurar os padrões', 'restore defaults', 'restablecer valores'], ['restaurar todas as configurações', 'restore all settings', 'restablecer toda la configuración'], ['sobre', 'about', 'acerca de'], ['clique numa ação e aperte a tecla nova', 'click an action and press the new key', 'haz clic en una acción y pulsa la tecla nueva'],
  ['aperte a tecla…', 'press a key…', 'pulsa una tecla…'], ['restaurar os atalhos', 'restore shortcuts', 'restablecer atajos'], ['teclas com atalho ficam acesas; passe o mouse para ver o que fazem', 'keys with a shortcut are lit; hover to see what they do', 'las teclas con atajo están encendidas; pasa el ratón para ver qué hacen'],
  ['edição', 'editing', 'edición'], ['ferramentas', 'tools', 'herramientas'], ['tocar / pausar', 'play / pause', 'reproducir / pausar'], ['parar', 'stop', 'detener'], ['voltar 1 s', 'back 1 s', 'atrás 1 s'], ['quadro anterior', 'previous frame', 'fotograma anterior'], ['próximo quadro', 'next frame', 'fotograma siguiente'],
  ['voltar 1 s (passo)', 'back 1 s (step)', 'atrás 1 s (paso)'], ['avançar 1 s', 'forward 1 s', 'adelante 1 s'], ['excluir e fechar o buraco', 'delete and close the gap', 'eliminar y cerrar el hueco'], ['tirar a seleção', 'deselect', 'quitar la selección'],
  ['ferramenta seleção', 'selection tool', 'herramienta selección'], ['ferramenta lâmina', 'blade tool', 'herramienta cuchilla'], ['aproximar a linha do tempo', 'zoom the timeline in', 'acercar la línea de tiempo'], ['afastar a linha do tempo', 'zoom the timeline out', 'alejar la línea de tiempo'],
  ['salvar', 'save', 'guardar'], ['mixer de áudio', 'audio mixer', 'mezclador de audio'], ['abrir arquivo', 'open file', 'abrir archivo'], ['tocar / pausar (motion)', 'play / pause (motion)', 'reproducir / pausar (motion)'], ['ferramenta mover', 'move tool', 'herramienta mover'],
  ['pincel de desmanchar', 'smudge brush', 'pincel de deshacer'], ['lista de atalhos', 'shortcut list', 'lista de atajos'], ['também usada por', 'also used by', 'también la usa'],
  ['fechar', 'close', 'cerrar'],
  ['arquivo', 'file', 'archivo'], ['editar', 'edit', 'editar'], ['clipe', 'clip', 'clip'], ['marcar', 'mark', 'marcar'], ['ver', 'view', 'ver'], ['janela', 'window', 'ventana'], ['ajuda', 'help', 'ayuda'], ['novo projeto', 'new project', 'nuevo proyecto'], ['projetos…', 'projects…', 'proyectos…'], ['importar mídia…', 'import media…', 'importar medios…'], ['exportar vídeo…', 'export video…', 'exportar vídeo…'], ['exportar projeto (.effvideo)', 'export project (.effvideo)', 'exportar proyecto (.effvideo)'], ['sair do safelayer editor', 'quit safelayer editor', 'salir de safelayer editor'], ['escrever no texto', 'write in the text', 'escribir en el texto'], ['encaixar no quadro', 'fit in frame', 'encajar en el cuadro'], ['preencher o quadro', 'fill the frame', 'rellenar el cuadro'], ['esticar até as bordas', 'stretch to the edges', 'estirar hasta los bordes'], ['zerar transformar', 'reset transform', 'restablecer transformación'], ['zerar cor', 'reset color', 'restablecer color'], ['tirar o efeito', 'remove the effect', 'quitar el efecto'], ['seleção ligada (vínculo)', 'linked selection', 'selección vinculada'], ['modo inserir', 'insert mode', 'modo insertar'], ['faixas baixas', 'short tracks', 'pistas bajas'], ['faixas médias', 'medium tracks', 'pistas medias'], ['faixas altas', 'tall tracks', 'pistas altas'], ['ir para o início', 'go to start', 'ir al inicio'], ['ir para o fim', 'go to end', 'ir al final'], ['ferramenta mover (na tela)', 'move tool (on screen)', 'herramienta mover (en pantalla)'], ['ferramenta texto (na tela)', 'text tool (on screen)', 'herramienta texto (en pantalla)'], ['ferramenta texto na tela', 'text tool on screen', 'herramienta texto en pantalla'], ['biblioteca', 'library', 'biblioteca'], ['inspetor e mixer', 'inspector and mixer', 'inspector y mezclador'], ['trocar os lados', 'swap sides', 'intercambiar lados'], ['linha do tempo em cima', 'timeline on top', 'línea de tiempo arriba'], ['restaurar o layout', 'restore layout', 'restablecer el diseño'], ['layout restaurado', 'layout restored', 'diseño restablecido'], ['sobre e privacidade', 'about and privacy', 'acerca de y privacidad'], ['mover', 'move', 'mover'], ['estilo', 'style', 'estilo'], ['itálico', 'italic', 'cursiva'], ['tudo em maiúsculas', 'all caps', 'todo en mayúsculas'], ['espaçamento', 'spacing', 'espaciado'], ['espaçamento entre letras', 'letter spacing', 'espaciado entre letras'], ['entrelinha', 'line height', 'interlineado'], ['margem da caixa', 'box padding', 'margen de la caja'], ['cantos da caixa', 'box corners', 'esquinas de la caja'], ['arredondar os cantos da caixa', 'round the box corners', 'redondear las esquinas de la caja'], ['sombra', 'shadow', 'sombra'], ['desfoque da sombra', 'shadow blur', 'desenfoque de la sombra'], ['seu texto', 'your text', 'tu texto'], ['seu título aqui', 'your title here', 'tu título aquí'], ['ferramentas do visualizador', 'viewer tools', 'herramientas del visor'], ['dica: clique duas vezes no texto, na tela, para escrever direto nele; arraste para mudar de lugar.', 'tip: double-click the text on screen to type right into it; drag it to move.', 'consejo: haz doble clic en el texto, en la pantalla, para escribir directo en él; arrástralo para moverlo.'], ['mover, girar e mudar o tamanho direto na tela · V', 'move, rotate and resize right on screen · V', 'mover, girar y cambiar el tamaño en la pantalla · V'], ['texto: clique na tela para escrever ali · T', 'text: click on screen to type there · T', 'texto: haz clic en la pantalla para escribir ahí · T'], ['arraste para mudar a largura · duplo clique volta ao padrão', 'drag to change the width · double-click resets', 'arrastra para cambiar el ancho · doble clic restablece'], ['arraste para mudar a altura · duplo clique volta ao padrão', 'drag to change the height · double-click resets', 'arrastra para cambiar la altura · doble clic restablece'], ['menu principal', 'main menu', 'menú principal'], ['largura da biblioteca', 'library width', 'ancho de la biblioteca'], ['largura do inspetor', 'inspector width', 'ancho del inspector'], ['altura da linha do tempo', 'timeline height', 'altura de la línea de tiempo'], ['privacidade', 'privacy', 'privacidad'],
  ['Não coletamos nenhum dado seu. Não temos conta, nuvem, anúncios nem telemetria: o que você cria (projetos, mídias, presets e configurações) fica só no seu computador.', 'We do not collect any of your data. There is no account, cloud, ads or telemetry: what you create (projects, media, presets and settings) stays only on your computer.', 'No recopilamos ningún dato tuyo. No hay cuenta, nube, anuncios ni telemetría: lo que creas (proyectos, medios, presets y configuración) queda solo en tu computadora.'],
  ['O app só se conecta à internet em dois casos: na busca de atualizações, no GitHub, e na primeira legenda automática, para baixar o modelo de voz do Hugging Face (uma vez só). As duas usam conexão segura (HTTPS) e nenhuma envia nada sobre você ou seus projetos: a fala é ouvida no seu computador. A busca de atualizações pode ser desligada em Atualizações.', 'The app only connects to the internet in two cases: the update check, on GitHub, and the first automatic caption, to download the voice model from Hugging Face (just once). Both use a secure connection (HTTPS) and neither sends anything about you or your projects: speech is heard on your computer. The update check can be turned off in Updates.', 'La app solo se conecta a internet en dos casos: la búsqueda de actualizaciones, en GitHub, y el primer subtítulo automático, para descargar el modelo de voz de Hugging Face (una sola vez). Las dos usan conexión segura (HTTPS) y ninguna envía nada sobre ti o tus proyectos: el habla se escucha en tu computadora. La búsqueda de actualizaciones se puede desactivar en Actualizaciones.'],
  ['Se um dia tivermos login ou nuvem, vamos avisar antes e pedir a sua permissão.', 'If we ever add login or cloud, we will tell you first and ask for your permission.', 'Si algún día tenemos login o nube, avisaremos antes y pediremos tu permiso.'],
  ['A busca fala só com o GitHub, por HTTPS, e não envia nada sobre você. Mais em Sobre → Privacidade.', 'The check talks only to GitHub, over HTTPS, and sends nothing about you. More in About → Privacy.', 'La búsqueda solo habla con GitHub, por HTTPS, y no envía nada sobre ti. Más en Acerca de → Privacidad.'], ['títulos', 'titles', 'títulos'], ['título', 'title', 'título'], ['geradores', 'generators', 'generadores'], ['texto', 'text', 'texto'], ['fonte', 'font', 'fuente'], ['peso', 'weight', 'peso'],
  ['alinhar', 'align', 'alinear'], ['esquerda', 'left', 'izquierda'], ['centro', 'center', 'centro'], ['direita', 'right', 'derecha'], ['caixa', 'box', 'caja'], ['contorno', 'outline', 'contorno'], ['cor do contorno', 'outline color', 'color del contorno'],
  ['animação', 'animation', 'animación'], ['surgir', 'fade in', 'aparecer'], ['subir', 'rise', 'subir'], ['digitar', 'typewriter', 'escribir'], ['gerador', 'generator', 'generador'], ['segunda cor', 'second color', 'segundo color'], ['ângulo', 'angle', 'ángulo'],
  ['vínculo', 'link', 'vínculo'], ['vinculado', 'linked', 'vinculado'], ['inserir', 'insert', 'insertar'], ['marcador', 'marker', 'marcador'], ['laço', 'loop', 'bucle'], ['exportar', 'export', 'exportar'], ['nome do arquivo', 'file name', 'nombre del archivo'], ['trecho', 'range', 'tramo'],
  ['tudo', 'all', 'todo'], ['entrada → saída', 'in → out', 'entrada → salida'], ['conteúdo', 'content', 'contenido'], ['vídeo e áudio', 'video and audio', 'vídeo y audio'], ['só áudio', 'audio only', 'solo audio'], ['do projeto', 'project', 'del proyecto'],
  ['qualidade', 'quality', 'calidad'], ['formato', 'format', 'formato'], ['buscar projeto', 'search projects', 'buscar proyecto'], ['buscar mídia', 'search media', 'buscar medios'], ['recentes', 'recent', 'recientes'], ['nome', 'name', 'nombre'],
  ['grade', 'grid', 'cuadrícula'], ['lista', 'list', 'lista'], ['importar', 'import', 'importar'], ['foto', 'photo', 'foto'], ['marcas', 'marks', 'marcas'], ['marcador no cursor', 'marker at playhead', 'marcador en el cursor'],
  ['marcador anterior', 'previous marker', 'marcador anterior'], ['próximo marcador', 'next marker', 'marcador siguiente'], ['marcar entrada', 'mark in', 'marcar entrada'], ['marcar saída', 'mark out', 'marcar salida'], ['limpar entrada e saída', 'clear in and out', 'limpiar entrada y salida'],
  ['tocar em laço', 'loop playback', 'reproducir en bucle'], ['quadro-chave anterior', 'previous keyframe', 'fotograma clave anterior'], ['próximo quadro-chave', 'next keyframe', 'fotograma clave siguiente'], ['título no cursor', 'title at playhead', 'título en el cursor'], ['seleção ligada', 'linked selection', 'selección vinculada'],
  ['quadro-chave', 'keyframe', 'fotograma clave'], ['texto do título', 'title text', 'texto del título'], ['legenda', 'caption', 'subtítulo'], ['letreiro', 'lower third', 'rótulo'], ['digitado', 'typed', 'escrito'], ['título grande', 'big title', 'título grande'],
  ['cor sólida', 'solid color', 'color sólido'], ['degradê', 'gradient', 'degradado'], ['travar: nada nesta faixa mexe', 'lock: nothing on this track moves', 'bloquear: nada en esta pista se mueve'], ['duplo clique: renomear', 'double-click: rename', 'doble clic: renombrar'], ['configurações padrão restauradas', 'default settings restored', 'configuración restablecida'], ['vale para o launcher e os três softwares', 'applies to the launcher and the three apps', 'vale para el launcher y los tres programas'],
  // vídeo: menus do botão direito e fades nos cantos
  ['copiar', 'copy', 'copiar'], ['recortar', 'cut', 'cortar'], ['colar no cursor', 'paste at playhead', 'pegar en el cursor'],
  ['ativar o clipe', 'enable clip', 'activar el clip'], ['desativar o clipe', 'disable clip', 'desactivar el clip'],
  ['entrada com fade', 'fade in', 'entrada con fundido'], ['saída com fade', 'fade out', 'salida con fundido'],
  ['puxe para a direita: entrada com fade', 'drag right: fade in', 'arrastra a la derecha: entrada con fundido'],
  ['puxe para a esquerda: saída com fade', 'drag left: fade out', 'arrastra a la izquierda: salida con fundido'],
  ['escolher todos os clipes', 'select all clips', 'seleccionar todos los clips'], ['escolher todos os clipes da faixa', 'select all clips on track', 'seleccionar todos los clips de la pista'],
  ['escrever no texto', 'edit the text', 'escribir en el texto'], ['tirar o efeito', 'remove the effect', 'quitar el efecto'], ['separar o áudio', 'detach audio', 'separar el audio'],
  ['excluir e fechar o buraco', 'ripple delete', 'eliminar y cerrar el hueco'], ['esconder a imagem', 'hide video', 'ocultar la imagen'],
  ['renomear a faixa', 'rename track', 'renombrar la pista'], ['remover a faixa', 'remove track', 'quitar la pista'], ['travar', 'lock', 'bloquear'], ['solo', 'solo', 'solo'],
  ['nova faixa de vídeo', 'new video track', 'nueva pista de vídeo'], ['nova faixa de áudio', 'new audio track', 'nueva pista de audio'], ['título no cursor', 'title at playhead', 'título en el cursor'],
  ['depois', 'after', 'después'],
  // legenda automática, legendas em arquivo, marcadores, transições e atalhos novos (1.0.6)
  ['legenda automática', 'automatic captions', 'subtítulos automáticos'],
  ['legenda automática…', 'automatic captions…', 'subtítulos automáticos…'],
  ['ouve a fala e escreve as legendas, no seu computador', 'listens to speech and writes the captions, on your computer', 'escucha el habla y escribe los subtítulos, en tu computadora'],
  ['idioma da fala', 'spoken language', 'idioma del habla'],
  ['português', 'Portuguese', 'portugués'],
  ['inglês', 'English', 'inglés'],
  ['espanhol', 'Spanish', 'español'],
  ['detectar', 'detect', 'detectar'],
  ['precisão', 'accuracy', 'precisión'],
  ['normal', 'normal', 'normal'],
  ['com caixa', 'boxed', 'con caja'],
  ['destaque', 'highlight', 'destacado'],
  ['criar legendas', 'create captions', 'crear subtítulos'],
  ['o áudio é ouvido aqui no seu computador e nunca vai para a internet. Só o modelo de voz é baixado, uma vez, na primeira legenda.', 'The audio is heard here on your computer and never goes to the internet. Only the voice model is downloaded, once, with the first caption.', 'El audio se escucha aquí en tu computadora y nunca va a internet. Solo se descarga el modelo de voz, una vez, con el primer subtítulo.'],
  ['preparando o áudio…', 'preparing the audio…', 'preparando el audio…'],
  ['carregando o modelo de voz…', 'loading the voice model…', 'cargando el modelo de voz…'],
  ['baixando o modelo de voz…', 'downloading the voice model…', 'descargando el modelo de voz…'],
  ['ouvindo a fala…', 'listening to speech…', 'escuchando el habla…'],
  ['não deu para criar as legendas', 'couldn\'t create the captions', 'no se pudieron crear los subtítulos'],
  ['não ouvimos fala neste trecho', 'we didn\'t hear speech in this part', 'no escuchamos habla en este tramo'],
  ['sem fala para ouvir', 'no speech to listen to', 'no hay habla para escuchar'],
  ['legenda cancelada', 'captions canceled', 'subtítulos cancelados'],
  ['importar legendas (SRT, VTT)…', 'import captions (SRT, VTT)…', 'importar subtítulos (SRT, VTT)…'],
  ['exportar legendas em SRT', 'export captions as SRT', 'exportar subtítulos en SRT'],
  ['exportar legendas em WebVTT', 'export captions as WebVTT', 'exportar subtítulos en WebVTT'],
  ['nenhuma legenda para exportar', 'no captions to export', 'no hay subtítulos para exportar'],
  ['nenhuma legenda no arquivo', 'no captions in the file', 'no hay subtítulos en el archivo'],
  ['arquivo grande demais', 'file too large', 'archivo demasiado grande'],
  ['dar um nome…', 'name it…', 'ponerle nombre…'],
  ['excluir o marcador', 'delete marker', 'eliminar el marcador'],
  ['nome do marcador', 'marker name', 'nombre del marcador'],
  ['exportar marcadores (CSV)', 'export markers (CSV)', 'exportar marcadores (CSV)'],
  ['azul', 'blue', 'azul'],
  ['limão', 'lime', 'lima'],
  ['vermelho', 'red', 'rojo'],
  ['amarelo', 'yellow', 'amarillo'],
  ['violeta', 'violet', 'violeta'],
  ['verde', 'green', 'verde'],
  ['do branco', 'from white', 'desde blanco'],
  ['cortina', 'wipe', 'cortinilla'],
  ['empurrar', 'push', 'empujar'],
  ['deslizar', 'slide', 'deslizar'],
  ['íris', 'iris', 'iris'],
  ['mergulho no branco', 'dip to white', 'fundido a blanco'],
  ['um clarão que vira a imagem', 'a flash that becomes the picture', 'un destello que se vuelve imagen'],
  ['a imagem nova cobre a anterior, de um lado', 'the new picture covers the previous one, from one side', 'la imagen nueva cubre la anterior, desde un lado'],
  ['a nova entra e empurra a anterior para fora', 'the new one comes in and pushes the previous one out', 'la nueva entra y empuja la anterior hacia fuera'],
  ['a nova desliza por cima da anterior', 'the new one slides over the previous one', 'la nueva se desliza sobre la anterior'],
  ['a anterior cresce e some, a nova assenta', 'the previous one grows and fades, the new one settles', 'la anterior crece y desaparece, la nueva se asienta'],
  ['um círculo que abre do centro', 'a circle opening from the center', 'un círculo que se abre desde el centro'],
  ['da esquerda', 'from the left', 'desde la izquierda'],
  ['da direita', 'from the right', 'desde la derecha'],
  ['de cima', 'from the top', 'desde arriba'],
  ['de baixo', 'from the bottom', 'desde abajo'],
  ['tocar para trás (J de novo acelera)', 'play backwards (J again speeds up)', 'reproducir hacia atrás (J de nuevo acelera)'],
  ['tocar (L de novo acelera)', 'play (L again speeds up)', 'reproducir (L de nuevo acelera)'],
  ['cortar todas as faixas no cursor', 'cut all tracks at playhead', 'cortar todas las pistas en el cursor'],
  ['aparar o começo até o cursor (ripple)', 'ripple trim start to playhead', 'recortar el inicio hasta el cursor (ripple)'],
  ['aparar o fim até o cursor (ripple)', 'ripple trim end to playhead', 'recortar el final hasta el cursor (ripple)'],
  ['empurrar o clipe 1 quadro para trás', 'nudge clip 1 frame back', 'mover el clip 1 fotograma atrás'],
  ['empurrar o clipe 1 quadro para a frente', 'nudge clip 1 frame forward', 'mover el clip 1 fotograma adelante'],
  ['empurrar o clipe 5 quadros para trás', 'nudge clip 5 frames back', 'mover el clip 5 fotogramas atrás'],
  ['empurrar o clipe 5 quadros para a frente', 'nudge clip 5 frames forward', 'mover el clip 5 fotogramas adelante'],
  ['legendas', 'captions', 'subtítulos'],
  // caixa de progresso, aviso de exportado e linha de volume (1.0.9)
  ['mostrar na pasta', 'show in folder', 'mostrar en la carpeta'],
  ['vídeo exportado', 'video exported', 'vídeo exportado'],
  ['áudio exportado', 'audio exported', 'audio exportado'],
  ['imagem exportada', 'image exported', 'imagen exportada'],
  ['animação exportada', 'animation exported', 'animación exportada'],
  ['SVG exportado', 'SVG exported', 'SVG exportado'],
  ['quadro exportado', 'frame exported', 'fotograma exportado'],
  ['projeto exportado', 'project exported', 'proyecto exportado'],
  ['legendas exportadas', 'captions exported', 'subtítulos exportados'],
  ['marcadores exportados', 'markers exported', 'marcadores exportados'],
  ['abre em outro computador', 'opens on another computer', 'se abre en otra computadora'],
  ['exportando o vídeo…', 'exporting the video…', 'exportando el vídeo…'],
  ['exportando a imagem…', 'exporting the image…', 'exportando la imagen…'],
  ['exportando a animação…', 'exporting the animation…', 'exportando la animación…'],
  ['gravando', 'recording', 'grabando'],
  ['baixando', 'downloading', 'descargando'],
  ['ouvindo', 'listening', 'escuchando'],
  ['exportação cancelada', 'export canceled', 'exportación cancelada'],
  ['volume: arraste para cima ou para baixo · Ctrl+clique põe um quadro-chave', 'volume: drag up or down · Ctrl+click adds a keyframe', 'volumen: arrastra arriba o abajo · Ctrl+clic añade un fotograma clave'],
  // painéis que se movem, texto com largura e câmera lenta suave (1.0.10)
  ['arraste para mover ou soltar em janela · clique para as opções', 'drag to move or float · click for options', 'arrastra para mover o soltar en ventana · clic para las opciones'],
  ['esconder', 'hide', 'ocultar'],
  ['encaixar à esquerda', 'dock left', 'acoplar a la izquierda'],
  ['encaixar à direita', 'dock right', 'acoplar a la derecha'],
  ['encaixar em cima', 'dock top', 'acoplar arriba'],
  ['encaixar embaixo', 'dock bottom', 'acoplar abajo'],
  ['soltar em janela', 'float window', 'soltar en ventana'],
  ['biblioteca em janela solta', 'library in floating window', 'biblioteca en ventana suelta'],
  ['inspetor em janela solta', 'inspector in floating window', 'inspector en ventana suelta'],
  ['linha do tempo em janela solta', 'timeline in floating window', 'línea de tiempo en ventana suelta'],
  ['arraste para dividir a altura', 'drag to split the height', 'arrastra para dividir la altura'],
  ['largura do texto: o texto quebra em linhas', 'text width: the text wraps into lines', 'ancho del texto: el texto se divide en líneas'],
  ['câmera lenta', 'slow motion', 'cámara lenta'],
  ['suave · ligado', 'smooth · on', 'suave · activado'],
  ['mistura cada quadro com o próximo: o vídeo lento anda liso, sem tranco', 'blends each frame with the next: slow video moves smoothly, without stutter', 'mezcla cada fotograma con el siguiente: el vídeo lento se mueve suave, sin saltos'],
  ['suave liga na câmera lenta', 'smooth works in slow motion', 'suave funciona en cámara lenta'],
  ['baixe a velocidade do clipe (abaixo de 100%) para ver a diferença', 'lower the clip speed (below 100%) to see the difference', 'baja la velocidad del clip (menos de 100%) para ver la diferencia'],
  // menu Configurações, exportações e regra dos efeitos (1.0.11)
  ['salvar exportações em', 'save exports to', 'guardar exportaciones en'],
  ['vídeos', 'videos', 'vídeos'],
  ['imagens', 'pictures', 'imágenes'],
  ['área de trabalho', 'desktop', 'escritorio'],
  ['abrir a pasta depois de exportar', 'open the folder after exporting', 'abrir la carpeta después de exportar'],
  ['exportar em MP4', 'export as MP4', 'exportar en MP4'],
  ['exportar em WebM', 'export as WebM', 'exportar en WebM'],
  ['exportações…', 'exports…', 'exportaciones…'],
  ['padrões do vídeo…', 'video defaults…', 'valores del vídeo…'],
  ['atalhos…', 'shortcuts…', 'atajos…'],
  ['todas as configurações…', 'all settings…', 'toda la configuración…'],
  ['exportações', 'exports', 'exportaciones'],
  ['salvar em', 'save to', 'guardar en'],
  ['depois de exportar', 'after exporting', 'después de exportar'],
  ['só avisar', 'just notify', 'solo avisar'],
  ['abrir a pasta', 'open the folder', 'abrir la carpeta'],
  ['qualidade do vídeo', 'video quality', 'calidad del vídeo'],
  ['arquivo de vídeo', 'video file', 'archivo de vídeo'],
  ['vale para os três softwares', 'applies to the three apps', 'vale para los tres programas'],
  ['os arquivos vão direto para a pasta escolhida, sem perguntar. Nome repetido ganha (2), (3)…', 'files go straight to the chosen folder, without asking. A repeated name gets (2), (3)…', 'los archivos van directo a la carpeta elegida, sin preguntar. Un nombre repetido recibe (2), (3)…'],
  ['efeitos de vídeo não valem para texto', 'video effects do not apply to text', 'los efectos de vídeo no se aplican al texto'],
  ['no título, use as opções de texto do inspetor: cor, contorno, sombra, caixa e animação', 'on titles, use the inspector text options: color, outline, shadow, box and animation', 'en el título, usa las opciones de texto del inspector: color, contorno, sombra, caja y animación'],
  // transições em pastas, marcador com anotação e comandos do DaVinci (1.0.12)
  ['básico', 'basic', 'básico'],
  ['corte seco, sem transição', 'hard cut, no transition', 'corte seco, sin transición'],
  ['desfoque', 'blur', 'desenfoque'],
  ['mistura desfocando e voltando ao foco', 'blends while blurring and refocusing', 'mezcla desenfocando y volviendo al foco'],
  ['clarão', 'flash', 'destello'],
  ['um flash branco no meio da troca', 'a white flash in the middle of the cut', 'un destello blanco en medio del cambio'],
  ['mosaico', 'mosaic', 'mosaico'],
  ['vira quadradinhos e se reorganiza', 'turns into squares and rearranges', 'se vuelve cuadritos y se reordena'],
  ['a nova cobre a anterior, de um lado', 'the new one covers the previous, from one side', 'la nueva cubre la anterior, desde un lado'],
  ['diagonal', 'diagonal', 'diagonal'],
  ['uma cortina na diagonal', 'a diagonal wipe', 'una cortinilla en diagonal'],
  ['porta', 'barn door', 'puerta'],
  ['abre do meio para os lados', 'opens from the middle to the sides', 'se abre del centro hacia los lados'],
  ['faixas que entram dos dois lados', 'bands coming in from both sides', 'franjas que entran por los dos lados'],
  ['persiana', 'venetian blind', 'persiana'],
  ['lâminas que se abrem juntas', 'slats opening together', 'láminas que se abren juntas'],
  ['relógio', 'clock wipe', 'reloj'],
  ['um ponteiro que dá a volta', 'a hand that sweeps around', 'una aguja que da la vuelta'],
  ['a nova entra e empurra a anterior', 'the new one pushes the previous out', 'la nueva entra y empuja la anterior'],
  ['a nova desliza por cima', 'the new one slides over', 'la nueva se desliza encima'],
  ['a anterior cresce e some', 'the previous one grows and fades', 'la anterior crece y desaparece'],
  ['zoom rápido', 'crash zoom', 'zoom rápido'],
  ['um zoom forte, com desfoque', 'a strong zoom with blur', 'un zoom fuerte, con desenfoque'],
  ['a anterior gira e sai, a nova gira e entra', 'the previous spins out, the new spins in', 'la anterior gira y sale, la nueva gira y entra'],
  ['tremor', 'camera shake', 'temblor'],
  ['câmera tremendo na troca', 'camera shaking on the cut', 'cámara temblando en el cambio'],
  ['glitch', 'glitch', 'glitch'],
  ['falha digital: faixas deslocadas e cor separada', 'digital glitch: shifted bands and split color', 'falla digital: franjas desplazadas y color separado'],
  ['estrela', 'star', 'estrella'],
  ['coração', 'heart', 'corazón'],
  ['hexágono', 'hexagon', 'hexágono'],
  ['cruz', 'cross', 'cruz'],
  ['triângulo', 'triangle', 'triángulo'],
  ['arraste até um clipe, ou clique para pôr no clipe escolhido: vale para a entrada dele', 'drag onto a clip, or click to apply to the selected clip: it sets its entry', 'arrastra hasta un clip, o haz clic para ponerla en el clip elegido: vale para su entrada'],
  ['anotação', 'note', 'anotación'],
  ['anotação…', 'note…', 'anotación…'],
  ['ex.: entra a música', 'e.g.: music comes in', 'ej.: entra la música'],
  ['o que vai aqui, o que falta, o que trocar…', 'what goes here, what is missing, what to change…', 'qué va aquí, qué falta, qué cambiar…'],
  ['marcador salvo', 'marker saved', 'marcador guardado'],
  ['marcador excluído', 'marker deleted', 'marcador eliminado'],
  ['marcador com anotação', 'marker with note', 'marcador con anotación'],
  ['marcador com anotação…', 'marker with note…', 'marcador con anotación…'],
  ['excluir o marcador no cursor', 'delete marker at playhead', 'eliminar el marcador en el cursor'],
  ['excluir todos os marcadores', 'delete all markers', 'eliminar todos los marcadores'],
  ['salvar como…', 'save as…', 'guardar como…'],
  ['salvar como', 'save as', 'guardar como'],
  ['fechar o projeto', 'close project', 'cerrar el proyecto'],
  ['importar projeto (.effvideo)…', 'import project (.effvideo)…', 'importar proyecto (.effvideo)…'],
  ['recortar e fechar o buraco', 'ripple cut', 'cortar y cerrar el hueco'],
  ['colar os ajustes', 'paste attributes', 'pegar los ajustes'],
  ['colar os ajustes do clipe copiado', 'paste attributes of the copied clip', 'pegar los ajustes del clip copiado'],
  ['cor automática', 'auto color', 'color automático'],
  ['fade de entrada até o cursor', 'fade in to playhead', 'fundido de entrada hasta el cursor'],
  ['fade de saída até o cursor', 'fade out to playhead', 'fundido de salida hasta el cursor'],
  ['estender a ponta até o cursor', 'extend edit to playhead', 'extender el borde hasta el cursor'],
  ['estender a ponta do clipe até o cursor', 'extend the clip edge to the playhead', 'extender el borde del clip hasta el cursor'],
  ['marcar o clipe', 'mark clip', 'marcar el clip'],
  ['marcar o clipe (entrada e saída)', 'mark clip (in and out)', 'marcar el clip (entrada y salida)'],
  ['limpar a entrada', 'clear in', 'borrar la entrada'],
  ['limpar a saída', 'clear out', 'borrar la salida'],
  ['tocar para trás', 'play reverse', 'reproducir hacia atrás'],
  ['tocar para a frente', 'play forward', 'reproducir hacia adelante'],
  ['tocar de novo', 'play again', 'reproducir de nuevo'],
  ['tocar de novo de onde começou', 'play again from where it started', 'reproducir de nuevo desde donde empezó'],
  ['parar e voltar', 'stop and go back', 'parar y volver'],
  ['buscar comando…', 'search command…', 'buscar comando…'],
  ['buscar comando', 'search command', 'buscar comando'],
  ['nenhum comando com esse nome', 'no command with that name', 'ningún comando con ese nombre'],
  ['ponha o cursor dentro do clipe', 'put the playhead inside the clip', 'pon el cursor dentro del clip'],
  ['o fade vai da ponta do clipe até o cursor', 'the fade goes from the clip edge to the playhead', 'el fundido va del borde del clip hasta el cursor'],
  ['ponha o cursor em cima do clipe', 'put the playhead over the clip', 'pon el cursor sobre el clip'],
  ['a cor automática mede o quadro que está na tela', 'auto color measures the frame on screen', 'el color automático mide el fotograma en pantalla'],
  ['cor automática aplicada', 'auto color applied', 'color automático aplicado'],
  ['dois cliques para editar', 'double-click to edit', 'doble clic para editar'],
  ['encontrar o arquivo…', 'locate file…', 'buscar el archivo…'],
  ['arquivo encontrado ✦', 'file found ✦', 'archivo encontrado ✦'],
  ['esse arquivo é de outro tipo', 'that file is a different type', 'ese archivo es de otro tipo'],
  ['mídia não encontrada: o arquivo saiu do app · dois cliques para encontrar', 'media offline: the file left the app · double-click to locate', 'medio no encontrado: el archivo salió de la app · doble clic para buscar'],
  ['faltam mídias', 'missing media', 'faltan medios'],
  // edição pelo texto, correção de cor e limpar voz (1.0.12)
  ['transcrever', 'transcribe', 'transcribir'],
  ['transcrever o que falta', 'transcribe the rest', 'transcribir lo que falta'],
  ['transcrever de novo', 'transcribe again', 'transcribir de nuevo'],
  ['transcreve a fala dos clipes da linha do tempo, no seu computador', 'transcribes the speech of the timeline clips, on your computer', 'transcribe el habla de los clips de la línea de tiempo, en tu computadora'],
  ['cortar o trecho', 'cut selection', 'cortar el tramo'],
  ['virar legenda', 'make captions', 'convertir en subtítulo'],
  ['entrada e saída', 'in and out', 'entrada y salida'],
  ['tirar as pausas longas', 'remove long pauses', 'quitar las pausas largas'],
  ['legendar tudo', 'caption everything', 'subtitular todo'],
  ['edição pelo texto: apague palavras e o vídeo é cortado ali', 'text-based editing: delete words and the video is cut there', 'edición por texto: borra palabras y el vídeo se corta ahí'],
  ['tira o trecho de todas as faixas e fecha o buraco · Delete', 'removes the range from all tracks and closes the gap · Delete', 'quita el tramo de todas las pistas y cierra el hueco · Delete'],
  ['tira as pausas de mais de 0,8 s entre as falas, deixando um respiro', 'removes pauses longer than 0.8 s between lines, leaving a breath', 'quita las pausas de más de 0,8 s entre las frases, dejando un respiro'],
  ['texto da fala', 'speech text', 'texto del habla'],
  ['correção', 'correction', 'corrección'],
  ['temperatura', 'temperature', 'temperatura'],
  ['verde / magenta', 'green / magenta', 'verde / magenta'],
  ['realces', 'highlights', 'altas luces'],
  ['sombras', 'shadows', 'sombras'],
  ['vibração', 'vibrance', 'intensidad'],
  ['meios-tons', 'midtones', 'medios tonos'],
  ['forma de onda', 'waveform', 'forma de onda'],
  ['arraste o ponto para dar cor · dois cliques zeram', 'drag the dot to add color · double-click resets', 'arrastra el punto para dar color · doble clic restablece'],
  ['voz', 'voice', 'voz'],
  ['limpar voz: tira ronco, chiado e o fundo nas pausas, e deixa a voz mais clara', 'clean voice: removes rumble, hiss and background in pauses, and makes the voice clearer', 'limpiar voz: quita zumbido, siseo y el fondo en las pausas, y aclara la voz'],
];
const MAP = new Map(D.map(([pt, en, es]) => [pt, { en, es }]));
/* o dicionário é o mesmo para "texto" e "Texto": a tradução sai com a primeira letra igual à do original */
const up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function look(s) {
  const m = MAP.get(s); if (m) return m;
  const lo = s.charAt(0).toLowerCase() + s.slice(1);
  if (lo !== s) { const n = MAP.get(lo); if (n) return { en: up(n.en), es: up(n.es) }; }
  return null;
}
export const LANGS = [['pt', 'Português'], ['en', 'English'], ['es', 'Español']];   /* cada idioma no próprio idioma */
let lang = 'pt';
export const t = (s) => (lang === 'pt' ? s : look(s)?.[lang] ?? s);

/* ---------- tradutor da página ---------- */
const ATTRS = ['aria-label', 'data-title', 'data-tip', 'placeholder', 'title'];
const orig = new WeakMap(), wrote = new WeakMap();   /* texto original (pt) e o último que o tradutor escreveu */
function tText(n) {
  const cur = n.nodeValue;
  if (wrote.get(n) === cur) return;
  const src = cur; orig.set(n, src);
  const key = src.trim(); if (!key) return;
  const hit = look(key), out = lang === 'pt' ? src : (hit?.[lang] != null ? src.replace(key, hit[lang]) : src);
  if (out !== cur) { wrote.set(n, out); n.nodeValue = out; } else wrote.set(n, cur);
}
function tAttrs(el) {
  let o = orig.get(el); if (!o) { o = {}; orig.set(el, o); }
  let w = wrote.get(el); if (!w) { w = {}; wrote.set(el, w); }
  for (const a of ATTRS) {
    const cur = el.getAttribute(a); if (cur == null) continue;
    if (w[a] !== cur) o[a] = cur;
    const src = o[a], out = lang === 'pt' ? src : look(src.trim())?.[lang] ?? src;
    w[a] = out; if (out !== cur) el.setAttribute(a, out);
  }
}
const skip = (el) => !el || el.closest?.('script, style, textarea, [data-noi18n]');
function walk(root) {
  if (root.nodeType === 3) { if (!skip(root.parentElement)) tText(root); return; }
  if (root.nodeType !== 1 || skip(root)) return;
  tAttrs(root);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === 3) { if (!skip(n.parentElement)) tText(n); } else if (!skip(n)) tAttrs(n);
  }
}
/* o texto original de um nó de texto (para voltar ao português) */
function restore(root) {
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let n = root; n; n = tw.nextNode()) {
    if (n.nodeType === 3) { const o = orig.get(n); if (o != null && n.nodeValue === wrote.get(n)) { n.nodeValue = o; wrote.set(n, o); } }
    else if (n.nodeType === 1) { const o = orig.get(n), w = wrote.get(n); if (o && w) for (const a of ATTRS) if (o[a] != null && n.getAttribute(a) === w[a]) { n.setAttribute(a, o[a]); w[a] = o[a]; } }
  }
}
let obs = null;
export function setLang(l) {
  const prev = lang; lang = ['pt', 'en', 'es'].includes(l) ? l : 'pt';
  document.documentElement.lang = { pt: 'pt-BR', en: 'en', es: 'es' }[lang];
  if (prev !== 'pt' && prev !== lang) restore(document.body);
  if (lang !== 'pt') walk(document.body);
  if (lang !== 'pt' && !obs) {
    obs = new MutationObserver((list) => {
      if (lang === 'pt') return;
      for (const m of list) {
        if (m.type === 'characterData') { if (!skip(m.target.parentElement)) tText(m.target); }
        else if (m.type === 'attributes') { if (!skip(m.target)) tAttrs(m.target); }
        else for (const n of m.addedNodes) walk(n);
      }
    });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
}
