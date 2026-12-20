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
      invalidRoom: 'Der Raumcode muss aus acht Zeichen bestehen.',
      invalidServer: 'Bitte gib eine gültige HTTPS-Serveradresse ein.',
      onlineHelp: '20×20-Feld, bis zu 60 Sekunden. Schlangen wickeln am Rand herum. Bei gleicher Futter-Ankunft im selben Schritt erhalten beide einen Punkt.',
      canceled: 'Verbindung getrennt.',
      seconds: 'Sek.',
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
      invalidRoom: 'The room code must be eight characters.',
      invalidServer: 'Enter a valid HTTPS server address.',
      onlineHelp: '20×20 grid, up to 60 seconds. Snakes wrap at the edges. If both reach food on the same tick, both score a point.',
      canceled: 'Connection closed.',
      seconds: 'sec',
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
  const playerId = (() => {
    let id = setting('snakeXOnlinePlayerId');
    if (!id) {
      id = crypto.randomUUID();
      store('snakeXOnlinePlayerId', id);
    }
    return id;
  })();

  let socket = null;
  let active = false;
  let state = null;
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
    toolbar.innerHTML = '<span id="onlineStatus"></span><button type="button" id="leaveOnline"></button>';
    canvas.parentElement.before(toolbar);

    const dialog = document.createElement('div');
    dialog.id = 'onlineDialog';
    dialog.className = 'setup-backdrop';
    dialog.hidden = true;
    dialog.innerHTML = `<section class="setup-dialog" role="dialog" aria-modal="true" aria-labelledby="onlineTitle"><h2 id="onlineTitle"></h2><p id="onlineInstructions"></p><label id="serverLabel"></label><input id="onlineServer" type="url" autocomplete="url"><label id="nameLabel"></label><input id="onlineName" maxlength="18" autocomplete="nickname"><label id="roomLabel"></label><input id="onlineRoom" maxlength="8" autocapitalize="characters" autocomplete="off"><p id="onlineError" role="status"></p><div class="dialog-actions"><button type="button" id="closeOnline"></button><button type="button" id="joinOnline"></button><button type="button" id="createOnline"></button></div></section>`;
    document.body.append(dialog);
    addStyles();
    updateLanguage();
  }

  function addStyles() {
    const style = document.createElement('style');
    style.textContent = `
      #onlineToolbar { display:flex; align-items:center; justify-content:space-between; gap:8px; margin:0 0 10px; padding:9px 11px; border-radius:10px; background:#172e36; color:#f3f6ec; }
      #onlineToolbar[hidden] { display:none; }
      #onlineToolbar button { border:1px solid #a9c2bd; border-radius:8px; padding:7px 10px; background:#355761; color:#fff; font-weight:700; }
      #onlineDialog input { display:block; width:100%; margin-top:5px; padding:10px; border:1px solid #a9c2bd; border-radius:9px; background:#355761; color:#fff; }
      #onlineDialog label { display:block; margin:10px 0 0; }
      #onlineInstructions, #onlineError { font-size:13px; line-height:1.45; }
      #onlineError { color:#ffd2bd; min-height:1.3em; }
      #onlineDialog .dialog-actions { flex-wrap:wrap; }
      #onlineDialog .dialog-actions button { flex:1 1 auto; }
      #onlineDialog .dialog-actions button:last-child { background:#b6f8da; color:#143c34; }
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
    updateToolbar();
  }

  function updateToolbar() {
    if (!state || !roomCode) return;
    const mine = state.players.find((player) => player.id === playerId);
    const seconds = Math.ceil((state.remainingMs || 0) / 1000);
    const scores = state.players.map((player) => `${player.name}: ${player.score}`).join(' · ');
    if (state.status === 'waiting') {
      $('onlineStatus').textContent = `${t('code')}: ${roomCode} · ${t('waiting')}`;
    } else if (state.status === 'running') {
      $('onlineStatus').textContent = `${t('playing')} · ${scores} · ${seconds} ${t('seconds')}`;
    } else {
      const winner = state.players.find((player) => player.id === state.winnerId);
      const result = state.winnerId ? `${t('winner')}: ${winner?.name || ''}` : t('draw');
      $('onlineStatus').textContent = `${t('ended')} · ${scores} · ${result} · ${t('yourScore')}: ${mine?.score || 0}`;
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
  }

  function serverUrl() {
    const raw = $('onlineServer').value.trim().replace(/\/+$/, '');
    let url;
    try {
      url = new URL(raw);
    } catch {
      showError(t('invalidServer'));
      return null;
    }
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
      showError(t('invalidServer'));
      return null;
    }
    store('snakeXOnlineServer', url.origin);
    return url;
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
        body: '{}',
      });
      if (!response.ok) throw new Error(`Server antwortet mit HTTP ${response.status}`);
      const result = await response.json();
      if (!/^[A-HJ-NP-Z2-9]{8}$/.test(result.code || '')) throw new Error('Der Server hat einen ungültigen Raumcode zurückgegeben.');
      $('onlineRoom').value = result.code;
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
    const code = $('onlineRoom').value.trim().toUpperCase();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      showError(t('invalidRoom'));
      return;
    }
    connect(url, code);
  }

  function connect(url, code) {
    intentionallyClosed = false;
    roomCode = code;
    state = null;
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
    ws.addEventListener('open', () => {
      reconnectDelay = 1000;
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
        showError(message.message || t('error'));
        return;
      }
      if (message.type !== 'state') return;
      state = message.state;
      draw();
      updateToolbar();
      if (state.status === 'waiting') {
        $('headline').textContent = t('waiting');
        $('detail').textContent = `${t('code')}: ${roomCode}`;
        $('overlay').hidden = false;
      } else if (state.status === 'running') {
        $('overlay').hidden = true;
      } else {
        showResult();
      }
    });
    ws.addEventListener('close', (event) => {
      if (socket !== ws || intentionallyClosed || !active) return;
      if (state?.status === 'finished' || event.code === 1008 || event.reason === 'Room expired') {
        active = false;
        $('onlineStatus').textContent = event.reason || t('ended');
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
    ws.addEventListener('error', () => {
      showError(t('error'));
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
    const winner = state.players.find((player) => player.id === state.winnerId);
    $('headline').textContent = t('ended');
    const scoreLine = state.players.map((player) => `${player.name}: ${player.score}`).join(' · ');
    $('detail').textContent = `${scoreLine} · ${state.winnerId ? `${t('winner')}: ${winner?.name || ''}` : t('draw')}`;
    $('overlay').hidden = false;
  }

  function sendDirection(direction) {
    if (active && socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'direction', direction }));
    }
  }

  function leave() {
    intentionallyClosed = true;
    active = false;
    clearTimeout(reconnectTimer);
    socket?.close(1000, 'Player left');
    socket = null;
    state = null;
    roomCode = '';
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
  $('leaveOnline').addEventListener('click', leave);

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-dir]');
    if (!active || !button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    sendDirection(button.dataset.dir);
  }, true);
  document.addEventListener('keydown', (event) => {
    if (!active) return;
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

  requestAnimationFrame(animationLoop);
  const observer = new MutationObserver(updateLanguage);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
