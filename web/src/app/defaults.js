// Default app config: the single source for pages and (via set_hotkeys) for Rust.
// Hotkey accelerators use the Tauri global-shortcut format ("Ctrl+Alt+F", "F13", "Shift+Numpad1").
export const ACTIONS = [
  { id: 'play:flush', name: 'Descarga (vomitar água)' },
  { id: 'play:paper', name: 'Papel higiênico' },
  { id: 'play:jump', name: 'Pulo' },
  { id: 'play:backflip', name: 'Mortal' },
  { id: 'play:no', name: 'Não (balança a cabeça)' },
  { id: 'play:gargle', name: 'Gargarejo' },
  { id: 'play:blink', name: 'Piscar' },
  { id: 'play:danca', name: 'Dança do gato' },
  { id: 'play:jamal', name: 'Passinho do Jamal' },
  { id: 'toggle:clickthrough', name: 'Liga/desliga clicar através' },
  { id: 'toggle:follow', name: 'Liga/desliga seguir o mouse' },
  { id: 'toggle:mic', name: 'Liga/desliga microfone' },
  { id: 'open:control', name: 'Abrir painel' },
  { id: 'sala:editar', name: 'Abrir/fechar editor do cenário 3D' },
  { id: 'pausa:', name: 'Pausa "Volto já" (liga/desliga)' },
  { id: 'tv:proximo', name: 'TV: próximo canal' },
  { id: 'tv:verde', name: 'TV: tela verde (liga/desliga)' },
  { id: 'tv:jornal', name: 'TV: Jornal do Vaso' }, { id: 'tv:futebol', name: 'TV: Futebol' }, { id: 'tv:novela', name: 'TV: Novela' },
  { id: 'evento:aleatorio', name: 'Evento: qualquer um do cenário' },
  { id: 'evento:lampada', name: 'Evento (sala): lâmpada pisca' }, { id: 'evento:garrafa', name: 'Evento (sala): garrafa cai da escada' },
  { id: 'evento:bandeira', name: 'Evento (sala): rajada na bandeira' }, { id: 'evento:quadro', name: 'Evento (sala): quadro fica torto' },
  { id: 'evento:coco', name: 'Evento (ilha): coco cai na cabeça' }, { id: 'evento:gaivota', name: 'Evento (ilha): gaivota passa' },
  { id: 'evento:onda', name: 'Evento (ilha): onda grande' }, { id: 'evento:vento', name: 'Evento (ilha): ventania' },
  { id: 'evento:fluorescente', name: 'Evento (banheiro): lâmpada fluorescente pisca' }, { id: 'evento:descarga', name: 'Evento (banheiro): descarga na cabine' },
  { id: 'evento:barata', name: 'Evento (banheiro): barata passa' }, { id: 'evento:porta', name: 'Evento (banheiro): porta da cabine bate' },
  { id: 'evento:sirene', name: 'Evento (prisão): sirene' }, { id: 'evento:grade', name: 'Evento (prisão): guarda bate na grade' },
  { id: 'evento:rato', name: 'Evento (prisão): rato passa' }, { id: 'evento:holofote', name: 'Evento (prisão): holofote pela janela' },
  { id: 'evento:gol', name: 'Evento (bar): GOL na TV' }, { id: 'evento:copo', name: 'Evento (bar): copo cai e quebra' },
  { id: 'evento:neon', name: 'Evento (bar): neon pisca' }, { id: 'evento:ventilador', name: 'Evento (bar): ventilador dispara' },
];

/** random animations with no command (config.settings.idle): every = average seconds between them, off = excluded ids */
export const IDLE_DEFAULTS = { enabled: true, every: 120, off: [] };
export const IDLE_ANIMS = {
  privada: ['danca', 'jamal', 'flush', 'paper', 'jump', 'backflip', 'no', 'gargle'],
  chratos: ['flush', 'paper', 'jump', 'backflip', 'no', 'gargle', 'laugh', 'nod', 'surprise', 'wink'],
};

export const DEFAULT_CONFIG = {
  migr044: true, migr045: true, migr050: true,   // configs novas já nascem no formato atual (ver config.rs::migrate)
  version: 1,
  character: 'privada',   // 'privada' (toilet) | 'chratos' (human avatar)
  activeOutfit: 'base',
  outfits: {},
  activeScene: 0,
  // Default = the character lives in its own normal window (taskbar/alt-tab, OBS "Captura de janela").
  // The desktop overlay is optional (mode 'overlay').
  scenes: [
    { name: 'Janela (OBS chroma)', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'color', bgColor: '#00ff00', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false },
    { name: 'Janela transparente', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'transparent', bgColor: '#00ff00', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false },
    { name: 'Sala 3D (cenário completo)', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'sala', bgColor: '#000000', winSize: '1920x1080', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false },
    { name: 'Ilha tropical 3D', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'ilha', bgColor: '#000000', winSize: '1920x1080', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false },
    { name: 'Banheiro da rodoviária 3D', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'banheiro', bgColor: '#000000', winSize: '1920x1080', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false, transicao: 'agua' },
    { name: 'Cela da prisão 3D', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'prisao', bgColor: '#000000', winSize: '1920x1080', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false, transicao: 'papel' },
    { name: 'Bar do Vaso 3D', mode: 'window', outfit: null, x: 0.5, y: 0.86, scale: 1.25, background: 'bar', bgColor: '#000000', winSize: '1920x1080', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false, transicao: 'arroto' },
    { name: 'Gameplay (vaso no canto)', mode: 'window', outfit: null, x: 0.91, y: 0.975, scale: 1.05, background: 'transparent', bgColor: '#00ff00', winSize: '1920x1080', follow: true, mic: true, clickThrough: 'off', alwaysOnTop: false, transicao: 'descarga' },
    { name: 'Desktop (overlay, opcional)', mode: 'overlay', outfit: null, x: 0.84, y: 0.8, scale: 1.0, background: 'transparent', bgColor: '#00ff00', follow: true, mic: true, clickThrough: 'on', alwaysOnTop: true },
  ],
  hotkeys: {
    'Ctrl+Alt+F': { action: 'play', arg: 'flush' },
    'Ctrl+Alt+P': { action: 'play', arg: 'paper' },
    'Ctrl+Alt+J': { action: 'play', arg: 'jump' },
    'Ctrl+Alt+K': { action: 'play', arg: 'backflip' },
    'Ctrl+Alt+N': { action: 'play', arg: 'no' },
    'Ctrl+Alt+G': { action: 'play', arg: 'gargle' },
    'Ctrl+Alt+T': { action: 'toggle', arg: 'clickthrough' },
    'Ctrl+Alt+M': { action: 'toggle', arg: 'mic' },
    'Ctrl+Alt+O': { action: 'open', arg: 'control' },
    'Ctrl+Alt+1': { action: 'scene', arg: '0' },
    'Ctrl+Alt+2': { action: 'scene', arg: '1' },
    'Ctrl+Alt+3': { action: 'scene', arg: '2' },
    'Ctrl+Alt+4': { action: 'scene', arg: '3' },
    'Ctrl+Alt+5': { action: 'scene', arg: '4' },
    'Ctrl+Alt+6': { action: 'scene', arg: '5' },
    'Ctrl+Alt+Z': { action: 'pausa', arg: '' },
    'Ctrl+Alt+V': { action: 'tv', arg: 'proximo' },
    'Ctrl+Alt+B': { action: 'tv', arg: 'verde' },
    'Ctrl+Alt+E': { action: 'evento', arg: 'aleatorio' },
    'Ctrl+Shift+1': { action: 'outfit', arg: 'base' },
    'Ctrl+Shift+2': { action: 'outfit', arg: 'soviet' },
    'Ctrl+Shift+3': { action: 'outfit', arg: 'golden' },
  },
  audio: { enabled: true, device: null, gateDb: -50, rangeDb: 28, hold: 0.14, gainDb: 0, autoLevel: true },
  render: { fps: 60, pixelRatio: 1.5, ao: false },
  // look: how far he turns toward the mouse (whole virtual desktop, all monitors)
  look: { range: 1.0, reachPx: 1400, maxYawDeg: 80, maxPitchDeg: 35 },
  settings: { openPanelOnStart: true },
};
