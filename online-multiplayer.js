(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const menu = $('menu');
  const app = $('app');
  const canvas = $('game');
  const context = canvas.getContext('2d');
  const defaultServerUrl = 'https://snake-evolution-x-multiplayer.vincent-ebersberger.workers.dev';
  const translations = {
    de: {
      button: '🌐 Online-Multiplayer',
      help: 'Spiele gleichzeitig auf zwei Geräten: ein gemeinsames Futter, zwei unabhängige Schlangen.',
      title: 'Online-Spiel verbinden',
      server: 'Cloudflare-Serveradresse',
      room: 'Raumcode',
      name: 'Spielername',
      create: 'Raum erstellen',
      join: 'Beitreten',
      close: 'Schließen',
      leave: 'Spiel verlassen',
      code: 'Raumcode',
      connecting: 'Verbinde …',
      waiting: 'Warte auf den zweiten Spieler …',
      playing: 'LIVE',
      ended: 'Runde beendet',
      winner: 'Gewinner',
      draw: 'Unentschieden',
      yourScore: 'Deine Punkte',
      error: 'Verbindung fehlgeschlagen',
      missingServer: 'Bitte trage zuerst die Serveradresse ein.',
      invalidRoom: 'Der Raumcode muss aus vier Zeichen bestehen.',
      invalidServer: 'Bitte gib eine gültige HTTPS-Serveradresse ein.',
      onlineHelp: 'Wer am Ende der Spieldauer mehr Punkte hat, gewinnt. Wer vorher in eine Wand oder sich selbst fährt, verliert sofort.',
      createTitle: 'Neuen Raum erstellen',
      createHelp: 'Du bekommst einen Raumcode für die andere Person.',
      joinTitle: 'Raum beitreten',
      duration: 'Maximale Spieldauer',
      minute: 'Minute',
      minutes: 'Minuten',
      arena: 'Spielfeld',
      square: 'Klassisch',
      hex: 'Hexagon · 6 Seiten',
      oct: 'Oktagon · 8 Seiten',
      pit: 'Quadrat mit Mittelloch',
      maze: 'Quadratisches Labyrinth',
      speed: 'Geschwindigkeit',
      timeLeft: 'Restzeit',
      timeUp: 'Zeit abgelaufen',
      crashed: 'Crash',
      disconnected: 'Verbindung verloren',
      canceled: 'Verbindung getrennt.',
      roomFull: 'Dieser Raum ist bereits voll.',
      roomFinished: 'Diese Runde ist bereits beendet. Bitte einen neuen Raum erstellen.',
      roomExpired: 'Der Raum ist abgelaufen. Bitte einen neuen Raum erstellen.',
      replaced: 'Du bist diesem Raum in einem anderen Fenster beigetreten.',
      roomNotFound: 'Diesen Raum gibt es nicht. Stimmt der Code?',
    },
    en: {
      button: '🌐 Online multiplayer',
      help: 'Play simultaneously on two devices: one shared food item and two independent snakes.',
      title: 'Join an online game',
      server: 'Cloudflare server address',
      room: 'Room code',
      name: 'Player name',
      create: 'Create room',
      join: 'Join',
      close: 'Close',
      leave: 'Leave game',
      code: 'Room code',
      connecting: 'Connecting …',
      waiting: 'Waiting for the second player …',
      playing: 'LIVE',
      ended: 'Round finished',
      winner: 'Winner',
      draw: 'Draw',
      yourScore: 'Your score',
      error: 'Connection failed',
      missingServer: 'Enter the server address first.',
      invalidRoom: 'The room code must be four characters.',
      invalidServer: 'Enter a valid HTTPS server address.',
      onlineHelp: 'Whoever has more points when time runs out wins. Hitting a wall or yourself before that loses immediately.',
      createTitle: 'Create a new room',
      createHelp: 'You get a room code for the other person.',
      joinTitle: 'Join a room',
      duration: 'Maximum playing time',
      minute: 'minute',
      minutes: 'minutes',
      arena: 'Playfield',
      square: 'Classic',
      hex: 'Hexagon · 6 sides',
      oct: 'Octagon · 8 sides',
      pit: 'Square with center hole',
      maze: 'Square maze',
      speed: 'Speed',
      timeLeft: 'Time left',
      timeUp: 'Time is up',
      crashed: 'Crash',
      disconnected: 'Connection lost',
      canceled: 'Connection closed.',
      roomFull: 'This room is already full.',
      roomFinished: 'This round has already finished. Please create a new room.',
      roomExpired: 'The room has expired. Please create a new room.',
      replaced: 'You joined this room in another window.',
      roomNotFound: 'This room does not exist. Is the code correct?',
    },
  };
  const t = (key) => translations[document.documentElement.lang === 'en' ? 'en' : 'de'][key];
  const setting = (key, fallback = '') => {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  };
  const store = (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      return;
    }
  };
  let playerId = (() => {
    let id = setting('snakeXOnlinePlayerId');
    if (!id) {
      id = crypto.randomUUID();
      store('snakeXOnlinePlayerId', id);
    }
    return id;
  })();

  // Tabs of one browser share the stored id, and the server treats equal ids as one player.
  // The first tab keeps the id for as long as it is open; every further tab plays under its own.
  navigator.locks?.request(`snakeXPlayer-${playerId}`, { ifAvailable: true }, (lock) => {
    if (lock) return new Promise(() => {});
    playerId = crypto.randomUUID();
    return undefined;
  }).catch(() => {});

  const maxReconnects = 6;
  const durations = [1, 2, 3, 5, 10, 15];
  const defaultMinutes = 5;
  const arenas = ['square', 'hex', 'oct', 'pit', 'maze'];
  const speeds = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const defaultSpeed = 5;
  let socket = null;
  let serverOrigin = null;
  let reconnects = 0;
  let active = false;
  let state = null;
  let room = null;
  let roomCode = '';
  let reconnectTimer = null;
  let reconnectDelay = 1000;
  let intentionallyClosed = false;
  let lastSavedMatch = '';

  function addUI() {
    const onlineButton = document.createElement('button');
    onlineButton.id = 'onlineMultiplayerBtn';
    onlineButton.type = 'button';
    onlineButton.className = 'extra-button';
    onlineButton.textContent = t('button');
    $('multiplayerContent').prepend(onlineButton);
    const help = document.createElement('small');
    help.className = 'setting-help';
    help.textContent = t('help');
    onlineButton.insertAdjacentElement('afterend', help);

    const toolbar = document.createElement('div');
    toolbar.id = 'onlineToolbar';
    toolbar.hidden = true;
    toolbar.innerHTML = '<span id="onlineStatus"></span><strong id="onlineTimer" role="timer" hidden></strong><button type="button" id="leaveOnline"></button>';
    canvas.parentElement.before(toolbar);

    const dialog = document.createElement('div');
    dialog.id = 'onlineDialog';
    dialog.className = 'setup-backdrop';
    dialog.hidden = true;
    dialog.innerHTML = `<section class="setup-dialog" role="dialog" aria-modal="true" aria-labelledby="onlineTitle"><h2 id="onlineTitle"></h2><p id="onlineInstructions"></p><label id="nameLabel" for="onlineName"></label><input id="onlineName" maxlength="18" autocomplete="nickname"><p id="onlineError" role="status"></p><fieldset><legend id="createTitle"></legend><small id="createHelp"></small><label id="durationLabel" for="onlineDuration"></label><select id="onlineDuration"></select><label id="arenaLabel" for="onlineArena"></label><select id="onlineArena"></select><label id="speedLabel" for="onlineSpeed"></label><select id="onlineSpeed"></select><button type="button" id="createOnline"></button></fieldset><fieldset><legend id="joinTitle"></legend><label id="roomLabel" for="onlineRoom"></label><input id="onlineRoom" maxlength="80" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false"><button type="button" id="joinOnline"></button></fieldset><details id="serverDetails"><summary id="serverLabel"></summary><input id="onlineServer" type="url" autocomplete="url" aria-labelledby="serverLabel"></details><div class="dialog-actions"><button type="button" id="closeOnline"></button></div></section>`;
    document.body.append(dialog);
    const fill = (id, values, selected) => $(id).append(
      ...values.map((value) => new Option(value, value, value === selected, value === selected)),
    );
    fill('onlineDuration', durations, defaultMinutes);
    fill('onlineArena', arenas, arenas[0]);
    fill('onlineSpeed', speeds, defaultSpeed);
    addStyles();
    updateLanguage();
  }

  function addStyles() {
    const style = document.createElement('style');
    style.textContent = `
      #onlineToolbar { display:flex; align-items:center; justify-content:space-between; gap:8px; margin:0 0 10px; padding:9px 11px; border-radius:10px; background:#172e36; color:#f3f6ec; }
      #onlineToolbar[hidden] { display:none; }
      #onlineStatus { min-width:0; }
      #onlineTimer { margin-left:auto; font-size:24px; line-height:1; font-variant-numeric:tabular-nums; }
      #onlineTimer[hidden] { display:none; }
      #onlineTimer.ending { color:#ff9c7d; }
      #onlineToolbar button { border:1px solid #a9c2bd; border-radius:8px; padding:7px 10px; background:#355761; color:#fff; font-weight:700; }
      #onlineDialog input { display:block; width:100%; margin-top:5px; padding:10px; border:1px solid #a9c2bd; border-radius:9px; background:#355761; color:#fff; }
      #onlineDialog label { display:block; margin:10px 0 0; }
      #onlineInstructions, #onlineError { font-size:13px; line-height:1.45; }
      #onlineError { color:#ffd2bd; }
      #onlineError:empty { display:none; }
      #onlineDialog fieldset { margin:12px 0; padding:4px 12px 12px; border:1px solid #8da7a4; border-radius:12px; }
      #onlineDialog legend { padding:0 6px; font-weight:800; }
      #onlineDialog small { color:#c6dbd5; }
      #onlineDialog fieldset button { width:100%; min-height:44px; margin-top:12px; border:0; border-radius:9px; background:#b6f8da; color:#143c34; font-weight:800; }
      #onlineRoom { text-transform:uppercase; }
      #serverDetails summary { cursor:pointer; font-size:13px; }
      #onlineDialog .dialog-actions button { background:#355761; color:#fff; }
    `;
    document.head.append(style);
  }

  function updateLanguage() {
    if (!$('onlineMultiplayerBtn')) return;
    $('onlineMultiplayerBtn').textContent = t('button');
    $('onlineMultiplayerBtn').nextElementSibling.textContent = t('help');
    $('onlineTitle').textContent = t('title');
    $('onlineInstructions').textContent = t('onlineHelp');
    $('serverLabel').textContent = t('server');
    $('nameLabel').textContent = t('name');
    $('roomLabel').textContent = t('room');
    $('closeOnline').textContent = t('close');
    $('joinOnline').textContent = t('join');
    $('createOnline').textContent = t('create');
    $('leaveOnline').textContent = t('leave');
    $('createTitle').textContent = t('createTitle');
    $('createHelp').textContent = t('createHelp');
    $('joinTitle').textContent = t('joinTitle');
    $('durationLabel').textContent = t('duration');
    $('arenaLabel').textContent = t('arena');
    $('speedLabel').textContent = t('speed');
    $('onlineTimer').setAttribute('aria-label', t('timeLeft'));
    for (const option of $('onlineDuration').options) option.textContent = minutesText(Number(option.value));
    for (const option of $('onlineArena').options) option.textContent = t(option.value);
    updateToolbar();
  }

  function minutesText(minutes) {
    return `${minutes} ${t(minutes === 1 ? 'minute' : 'minutes')}`;
  }

  function roomText() {
    return room ? `${minutesText(room.minutes)} · ${t(room.arena)} · ${t('speed')} ${room.speed}` : '';
  }

  function resultText() {
    const winner = state.players.find((player) => player.id === state.winnerId);
    const reason = { time: 'timeUp', crash: 'crashed', disconnect: 'disconnected' }[state.endReason];
    return `${reason ? `${t(reason)} · ` : ''}${state.winnerId ? `${t('winner')}: ${winner?.name || ''}` : t('draw')}`;
  }

  function updateTimer() {
    const seconds = Math.ceil((state?.remainingMs || 0) / 1000);
    $('onlineTimer').hidden = state?.status !== 'running';
    $('onlineTimer').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    $('onlineTimer').classList.toggle('ending', seconds <= 10);
  }

  function updateToolbar() {
    updateTimer();
    if (!state || !roomCode) return;
    const mine = state.players.find((player) => player.id === playerId);
    const scores = state.players.map((player) => `${player.name}: ${player.score}`).join(' · ');
    if (state.status === 'waiting') {
      $('onlineStatus').textContent = `${t('code')}: ${roomCode} · ${t('waiting')}`;
    } else if (state.status === 'running') {
      $('onlineStatus').textContent = `${t('playing')} · ${scores}`;
    } else {
      $('onlineStatus').textContent = `${t('ended')} · ${scores} · ${resultText()} · ${t('yourScore')}: ${mine?.score || 0}`;
      saveOnlineHighscore(mine);
    }
  }

  function saveOnlineHighscore(mine) {
    const resultId = `${roomCode}:${state?.tick}`;
    if (!mine || lastSavedMatch === resultId) return;
    let stored;
    try {
      stored = localStorage.getItem('snakeXScores') || '[]';
    } catch {
      $('onlineStatus').textContent = t('error');
      return;
    }
    let table;
    try {
      const parsed = JSON.parse(stored);
      table = Array.isArray(parsed)
        ? parsed.filter((entry) => entry && typeof entry.name === 'string' && Number.isFinite(Number(entry.score)))
        : [];
    } catch {
      table = [];
    }
    table.push({ name: mine.name, score: mine.score, date: Date.now() });
    table.sort((a, b) => Number(b.score) - Number(a.score));
    const best = Math.max(Number(setting('snakeXBest', '0')) || 0, mine.score);
    try {
      localStorage.setItem('snakeXScores', JSON.stringify(table.slice(0, 10)));
      localStorage.setItem('snakeXBest', String(best));
    } catch {
      $('onlineStatus').textContent = t('error');
      return;
    }
    lastSavedMatch = resultId;
    $('best').textContent = String(best);
    const rows = $('highscoreRows');
    if (rows) {
      rows.replaceChildren();
      table.slice(0, 10).forEach((entry, index) => {
        const row = rows.insertRow();
        row.insertCell().textContent = String(index + 1);
        row.insertCell().textContent = entry.name;
        row.insertCell().textContent = String(entry.score);
      });
    }
  }

  function showError(message) {
    $('onlineError').textContent = message;
    if (message) $('onlineError').scrollIntoView({ block: 'nearest' });
  }

  function serverUrl() {
    const raw = $('onlineServer').value.trim().replace(/\/+$/, '');
    let url;
    try {
      url = new URL(raw);
    } catch {
      $('serverDetails').open = true;
      showError(t('invalidServer'));
      return null;
    }
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      $('serverDetails').open = true;
      showError(t('invalidServer'));
      return null;
    }
    store('snakeXOnlineServer', url.origin);
    return url;
  }

  // Accepts a pasted message such as "Raumcode: AB23" as well as the bare code.
  function parseRoomCode(raw) {
    const text = raw.toUpperCase();
    const compact = text.replace(/[^A-Z0-9]/g, '');
    if (/^[A-HJ-NP-Z2-9]{4}$/.test(compact)) return compact;
    return text.match(/\b[A-HJ-NP-Z2-9]{4}\b/g)?.pop() || '';
  }

  async function createRoom() {
    const url = serverUrl();
    if (!url) return;
    $('createOnline').disabled = true;
    showError(t('connecting'));
    try {
      const response = await fetch(`${url.origin}/api/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          minutes: Number($('onlineDuration').value),
          arena: $('onlineArena').value,
          speed: Number($('onlineSpeed').value),
        }),
      });
      if (!response.ok) throw new Error(`Server antwortet mit HTTP ${response.status}`);
      const result = await response.json();
      if (!/^[A-HJ-NP-Z2-9]{4}$/.test(result.code || '')) throw new Error('Der Server hat einen ungültigen Raumcode zurückgegeben.');
      reconnects = 0;
      connect(url, result.code);
    } catch (error) {
      showError(error instanceof Error ? error.message : t('error'));
    } finally {
      $('createOnline').disabled = false;
    }
  }

  function joinRoom() {
    const url = serverUrl();
    if (!url) return;
    const code = parseRoomCode($('onlineRoom').value);
    if (!code) {
      showError(t('invalidRoom'));
      return;
    }
    reconnects = 0;
    connect(url, code);
  }

  // The dialog is hidden while connecting, so a failed join has to bring it back to show why.
  function failJoin(message) {
    const code = roomCode;
    leave();
    $('onlineRoom').value = code;
    $('menu').hidden = false;
    $('onlineDialog').hidden = false;
    showError(message);
  }

  function connect(url, code) {
    clearTimeout(reconnectTimer);
    intentionallyClosed = false;
    serverOrigin = url;
    roomCode = code;
    state = null;
    room = null;
    updateTimer();
    active = true;
    $('onlineDialog').hidden = true;
    $('menu').hidden = true;
    $('onlineToolbar').hidden = false;
    $('start').hidden = true;
    $('abilities').hidden = true;
    $('overlay').hidden = false;
    $('headline').textContent = t('connecting');
    $('detail').textContent = `${t('code')}: ${roomCode}`;
    app.classList.add('online-active');
    const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${url.host}/room/${encodeURIComponent(code)}`);
    socket = ws;
    sentTurn = null;
    nextTurns = [];
    let serverError = '';
    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({
        type: 'join',
        playerId,
        name: $('onlineName').value.trim() || setting('snakeXDefaultName', 'Spieler'),
      }));
    });
    ws.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        showError(t('error'));
        return;
      }
      if (message.type === 'error') {
        serverError = message.message || t('error');
        return;
      }
      if (message.type === 'room' && socket === ws) {
        room = message;
        $('speedView').textContent = String(room.speed);
        return;
      }
      if (message.type !== 'state' || socket !== ws) return;
      reconnectDelay = 1000;
      reconnects = 0;
      state = message.state;
      advanceTurns();
      draw();
      updateToolbar();
      if (state.status === 'waiting') {
        $('headline').textContent = `${t('code')}: ${roomCode}`;
        $('detail').textContent = `${t('waiting')} · ${roomText()}`;
        $('overlay').hidden = false;
      } else if (state.status === 'running') {
        $('overlay').hidden = true;
      } else {
        showResult();
      }
    });
    ws.addEventListener('close', (event) => {
      if (socket !== ws || intentionallyClosed || !active) return;
      if (state?.status === 'finished') {
        active = false;
        $('onlineStatus').textContent = t('ended');
        return;
      }
      const reason = {
        'Room full': 'roomFull',
        'Room finished': 'roomFinished',
        'Room expired': 'roomExpired',
        'Room not found': 'roomNotFound',
        'Reconnected on another device': 'replaced',
      }[event.reason];
      if (reason || event.code === 1008) {
        failJoin(reason ? t(reason) : serverError || event.reason || t('error'));
        return;
      }
      reconnects += 1;
      if (reconnects > maxReconnects) {
        failJoin(t('error'));
        return;
      }
      $('onlineStatus').textContent = `${t('connecting')} · ${roomCode}`;
      const delay = reconnectDelay;
      reconnectDelay = Math.min(5000, reconnectDelay * 1.6);
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        if (active && !intentionallyClosed) connect(url, code);
      }, delay);
    });
  }

  function draw() {
    if (!active || !state) return;
    const size = canvas.width;
    const cell = size / 20;
    context.fillStyle = '#172d35';
    context.fillRect(0, 0, size, size);
    context.strokeStyle = '#ffffff10';
    context.lineWidth = 1;
    for (let index = 0; index <= 20; index += 1) {
      context.beginPath();
      context.moveTo(index * cell, 0);
      context.lineTo(index * cell, size);
      context.moveTo(0, index * cell);
      context.lineTo(size, index * cell);
      context.stroke();
    }
    context.fillStyle = '#6f929a';
    for (const wall of room?.walls || []) {
      context.fillRect(wall.x * cell + 1, wall.y * cell + 1, cell - 2, cell - 2);
    }
    if (state.food) {
      context.fillStyle = '#fff15c';
      context.strokeStyle = '#263b25';
      context.lineWidth = 3;
      context.fillRect(state.food.x * cell + 3, state.food.y * cell + 3, cell - 6, cell - 6);
      context.strokeRect(state.food.x * cell + 3, state.food.y * cell + 3, cell - 6, cell - 6);
    }
    const colors = ['#7df0ad', '#6ec8ff'];
    state.players.forEach((player, index) => {
      const color = colors[index % colors.length];
      player.snake.forEach((part, partIndex) => {
        context.fillStyle = partIndex === 0 ? '#f5fff3' : color;
        context.strokeStyle = '#10242c';
        context.lineWidth = 2;
        context.fillRect(part.x * cell + 2, part.y * cell + 2, cell - 4, cell - 4);
        context.strokeRect(part.x * cell + 2, part.y * cell + 2, cell - 4, cell - 4);
      });
    });
    const mine = state.players.find((player) => player.id === playerId);
    if (mine) $('score').textContent = String(mine.score);
  }

  function showResult() {
    $('headline').textContent = t('ended');
    const scoreLine = state.players.map((player) => `${player.name}: ${player.score}`).join(' · ');
    $('detail').textContent = `${scoreLine} · ${resultText()}`;
    $('overlay').hidden = false;
  }

  // The server keeps one turn per step, so a quick second turn would replace the first or be
  // refused as a reversal. Hold it back until the server has carried out the first one.
  const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };
  let sentTurn = null;
  let sentAt = 0;
  let nextTurns = [];

  function transmit(direction) {
    sentTurn = direction;
    sentAt = Date.now();
    socket.send(JSON.stringify({ type: 'direction', direction }));
  }

  function sendDirection(direction) {
    if (!active || state?.status !== 'running' || socket?.readyState !== WebSocket.OPEN) return;
    const mine = state.players.find((player) => player.id === playerId);
    const from = nextTurns.at(-1) || sentTurn || mine?.direction;
    if (direction === from || direction === opposite[from] || nextTurns.length >= 2) return;
    if (sentTurn) nextTurns.push(direction);
    else transmit(direction);
  }

  function advanceTurns() {
    if (state.status !== 'running') {
      sentTurn = null;
      nextTurns = [];
      return;
    }
    const mine = state.players.find((player) => player.id === playerId);
    if (sentTurn && (mine?.direction === sentTurn || Date.now() - sentAt > 800)) sentTurn = null;
    if (!sentTurn && nextTurns.length && socket?.readyState === WebSocket.OPEN) transmit(nextTurns.shift());
  }

  function leave() {
    intentionallyClosed = true;
    active = false;
    clearTimeout(reconnectTimer);
    socket?.close(1000, 'Player left');
    socket = null;
    state = null;
    room = null;
    roomCode = '';
    $('speedView').textContent = $('speed').value;
    $('onlineToolbar').hidden = true;
    $('start').hidden = false;
    $('abilities').hidden = false;
    $('overlay').hidden = false;
    $('headline').textContent = document.documentElement.lang === 'en' ? 'READY?' : 'BEREIT?';
    $('detail').textContent = document.documentElement.lang === 'en' ? 'Press START' : 'START drücken';
    app.classList.remove('online-active');
  }

  function animationLoop() {
    if (active && state?.status === 'running') draw();
    requestAnimationFrame(animationLoop);
  }

  addUI();
  $('onlineMultiplayerBtn')?.addEventListener('click', () => {
    $('onlineServer').value = setting('snakeXOnlineServer', defaultServerUrl);
    $('onlineName').value = setting('snakeXDefaultName', 'Spieler');
    $('onlineRoom').value = '';
    showError('');
    $('onlineDialog').hidden = false;
  });
  $('closeOnline').addEventListener('click', () => { $('onlineDialog').hidden = true; });
  $('createOnline').addEventListener('click', createRoom);
  $('joinOnline').addEventListener('click', joinRoom);
  $('leaveOnline').addEventListener('click', () => {
    leave();
    // The game still counts the menu as open since it was only hidden for the online round.
    $('resume').click();
  });

  document.addEventListener('snake-steer', (event) => {
    if (!active) return;
    event.preventDefault();
    sendDirection(event.detail);
  });
  document.addEventListener('keydown', (event) => {
    if (!active || event.target.closest?.('input,select,textarea')) return;
    const direction = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', a: 'left', s: 'down', d: 'right',
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sendDirection(direction);
  }, true);
  let touchStart = null;
  canvas.addEventListener('touchstart', (event) => {
    if (!active) return;
    touchStart = [event.changedTouches[0].clientX, event.changedTouches[0].clientY];
  }, { capture: true, passive: true });
  canvas.addEventListener('touchend', (event) => {
    if (!active || !touchStart) return;
    const dx = event.changedTouches[0].clientX - touchStart[0];
    const dy = event.changedTouches[0].clientY - touchStart[1];
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
      sendDirection(Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up'));
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, passive: false });
  $('start').addEventListener('click', (event) => {
    if (!active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  $('menuBtn').addEventListener('click', (event) => {
    if (!active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    $('menu').hidden = false;
    $('onlineDialog').hidden = false;
    $('onlineServer').value = setting('snakeXOnlineServer', defaultServerUrl);
    $('onlineName').value = setting('snakeXDefaultName', 'Spieler');
    $('onlineRoom').value = roomCode;
  }, true);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('onlineDialog').hidden) $('onlineDialog').hidden = true;
  });
  document.addEventListener('click', (event) => {
    if (!active || event.target !== $('createOnline') && event.target !== $('joinOnline')) return;
    $('menu').hidden = true;
  }, true);

  // iOS drops the socket while the app is in the background, e.g. when sharing the room code.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !active || state?.status === 'finished') return;
    if (socket && socket.readyState !== WebSocket.OPEN && socket.readyState !== WebSocket.CONNECTING) {
      reconnects = 0;
      connect(serverOrigin, roomCode);
    }
  });

  requestAnimationFrame(animationLoop);
  const observer = new MutationObserver(updateLanguage);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
