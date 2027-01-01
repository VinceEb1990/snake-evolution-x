(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const app = $('app');
  // Paste the payment page (PayPal.me, Ko-fi, ...) here; the button stays hidden while this is empty.
  const donateUrl = 'https://www.paypal.me/VincentEbersberger';
  const menu = $('menu');
  const supportedVibration = typeof navigator.vibrate === 'function';
  const storage = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : value;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        return false;
      }
      return true;
    },
  };
  const translations = {
    de: {
      start: '▶ START / NEU',
      menu: '☰ MENÜ',
      score: 'PUNKTE',
      best: 'REKORD',
      speed: 'TEMPO',
      settings: '⚙️ Einstellungen',
      mode: 'Spielmodus',
      arcade: 'Arcade mit Fähigkeiten',
      classicMode: 'Klassisch',
      speedLabel: 'Geschwindigkeit',
      arena: 'Arena',
      square: 'Klassisch',
      hex: 'Hexagon · 6 Seiten',
      oct: 'Oktagon · 8 Seiten',
      pit: 'Quadrat mit Mittelloch',
      maze: 'Quadratisches Labyrinth',
      theme: 'Design',
      retro: 'Retro',
      modern: 'Future',
      jungle: 'Jungle',
      lava: 'Lava',
      walk: 'Wanderlust · Stadtleben',
      audio: '🎵 Musik & Sounds',
      soundOn: 'Musik einschalten',
      keyFeedback: 'Tastenfeedback',
      eat: 'Fressen',
      power: 'Spezialfähigkeit',
      background: 'Hintergrundmusik',
      vibration: '📳 Vibration',
      vibOn: 'Vibration einschalten',
      vibrationUnsupported: 'iPhone und iOS-Safari unterstützen Vibration in Web-Apps nicht. Auf anderen Geräten hängt sie vom Browser ab.',
      vibrationSupported: 'Vibration verfügbar. Tippe auf „Testen“, um sie zu prüfen.',
      testVibration: '📳 Testen',
      closeMenu: 'Menü schließen',
      localMultiplayer: '👥 Multiplayer & Highscores',
      privacy: 'Datenschutz',
      donate: '❤️ Spenden',
      helpDonate: 'Unterstütze die Weiterentwicklung des Spiels. Öffnet eine externe Seite.',
      playersLabel: 'Spieler dieser Runde',
      abilityUse: 'Fähigkeit aktivieren',
      abilityDiscard: 'Fähigkeit löschen',
      resume: '▶ Weiter (3 Sekunden)',
      defaultName: 'Standardname',
      leaderboard: '🏆 Top 10 Highscores',
      rank: 'Platz',
      player: 'Name',
      points: 'Punkte',
      emptyScores: 'Noch keine Highscores.',
      multiplayer: '👥 Multiplayer',
      language: 'Sprache / Language',
      german: '🇩🇪 Deutsch',
      english: '🇬🇧 English',
      close: 'Schließen',
      choosePlayers: 'Multiplayer einrichten',
      playerCount: 'Anzahl Spieler',
      playerName: 'Name Spieler',
      play: 'Runde starten',
      helpMode: 'Wähle, ob du mit Spezialfähigkeiten oder klassisch spielen möchtest.',
      helpSpeed: 'Lege fest, wie schnell die Schlange unterwegs ist.',
      helpArena: 'Wähle die Form und Hindernisse des Spielfelds.',
      helpTheme: 'Wähle das Aussehen des Spiels; Wanderlust zeigt Passanten auf dem Spielfeld.',
      helpName: 'Dieser Name wird standardmäßig für deine Highscores verwendet.',
      helpLanguage: 'Wähle die Sprache der Spieloberfläche.',
      helpMultiplayer: 'Bis zu vier Personen spielen nacheinander und vergleichen ihre Punkte.',
      helpScores: 'Hier stehen die zehn besten lokalen Ergebnisse mit Namen.',
      helpSound: 'Schalte Musik ein oder passe die Lautstärke der einzelnen Sounds an.',
      helpVibration: 'Aktiviere haptisches Feedback, sofern dein Gerät es unterstützt.',
      helpSoundKey: 'Stelle die Lautstärke des Tastentons ein.',
      helpSoundEat: 'Stelle die Lautstärke des Tons beim Fressen ein.',
      helpSoundPower: 'Stelle die Lautstärke des Fähigkeitstons ein.',
      helpSoundBg: 'Stelle die Lautstärke der Hintergrundmusik ein.',
      helpVibKey: 'Stelle die Stärke des haptischen Feedbacks bei Tastendruck ein.',
      helpVibEat: 'Stelle die Stärke der Vibration beim Fressen ein.',
      helpVibPower: 'Stelle die Stärke der Vibration beim Einsatz einer Fähigkeit ein.',
      ready: 'BEREIT?',
      startPrompt: 'START drücken',
      pause: 'PAUSE',
      menuOpened: 'Menü geöffnet',
      gameOver: 'GAME OVER',
      won: 'GEWONNEN!',
      points: 'Punkte',
      nextPlayer: 'Nächster Spieler',
      nextPrompt: 'Weiter mit START',
      results: 'Rundenergebnisse',
      save: 'Speichern',
      arenaError: 'ARENA-FEHLER',
      noStart: 'Kein Startpunkt',
      ability: '⚡ Fähigkeit einsetzen',
      unsupportedName: 'Spieler',
    },
    en: {
      start: '▶ START / NEW',
      menu: '☰ MENU',
      score: 'SCORE',
      best: 'BEST',
      speed: 'SPEED',
      settings: '⚙️ Settings',
      mode: 'Game mode',
      arcade: 'Arcade with abilities',
      classicMode: 'Classic',
      speedLabel: 'Speed',
      arena: 'Arena',
      square: 'Classic',
      hex: 'Hexagon · 6 sides',
      oct: 'Octagon · 8 sides',
      pit: 'Square with center pit',
      maze: 'Square maze',
      theme: 'Design',
      retro: 'Retro',
      modern: 'Future',
      jungle: 'Jungle',
      lava: 'Lava',
      walk: 'Wanderlust · City Walk',
      audio: '🎵 Music & sounds',
      soundOn: 'Enable music',
      keyFeedback: 'Button feedback',
      eat: 'Eating',
      power: 'Special ability',
      background: 'Background music',
      vibration: '📳 Vibration',
      vibOn: 'Enable vibration',
      vibrationUnsupported: 'iPhone and iOS Safari do not support vibration in web apps. Other devices depend on browser support.',
      vibrationSupported: 'Vibration available. Tap “Test” to check it.',
      testVibration: '📳 Test',
      closeMenu: 'Close menu',
      localMultiplayer: '👥 Multiplayer & high scores',
      privacy: 'Privacy',
      donate: '❤️ Donate',
      helpDonate: 'Support further development of the game. Opens an external page.',
      playersLabel: 'Players in this round',
      abilityUse: 'Activate ability',
      abilityDiscard: 'Discard ability',
      resume: '▶ Resume (3 seconds)',
      defaultName: 'Default name',
      leaderboard: '🏆 Top 10 High Scores',
      rank: 'Rank',
      player: 'Name',
      points: 'Points',
      emptyScores: 'No high scores yet.',
      multiplayer: '👥 Multiplayer',
      language: 'Language / Sprache',
      german: '🇩🇪 Deutsch',
      english: '🇬🇧 English',
      close: 'Close',
      choosePlayers: 'Set up multiplayer',
      playerCount: 'Number of players',
      playerName: 'Player name',
      play: 'Start round',
      helpMode: 'Choose whether to play with special abilities or classic rules.',
      helpSpeed: 'Set how fast the snake moves.',
      helpArena: 'Choose the shape and obstacles of the playfield.',
      helpTheme: 'Choose the game appearance; Wanderlust adds passers-by to the playfield.',
      helpName: 'This name is used by default for your high scores.',
      helpLanguage: 'Choose the language used in the game.',
      helpMultiplayer: 'Up to four people take turns and compare their scores.',
      helpScores: 'Your ten best local results and their names appear here.',
      helpSound: 'Enable music or adjust the volume of individual sounds.',
      helpVibration: 'Enable haptic feedback if your device supports it.',
      helpSoundKey: 'Adjust the volume of button sounds.',
      helpSoundEat: 'Adjust the volume of the eating sound.',
      helpSoundPower: 'Adjust the volume of the ability sound.',
      helpSoundBg: 'Adjust the background music volume.',
      helpVibKey: 'Adjust the haptic feedback strength for button presses.',
      helpVibEat: 'Adjust the vibration strength when eating.',
      helpVibPower: 'Adjust vibration strength when using an ability.',
      ready: 'READY?',
      startPrompt: 'Press START',
      pause: 'PAUSED',
      menuOpened: 'Menu opened',
      gameOver: 'GAME OVER',
      won: 'YOU WON!',
      points: 'Points',
      nextPlayer: 'Next player',
      nextPrompt: 'Press START to continue',
      results: 'Round results',
      save: 'Save score',
      arenaError: 'ARENA ERROR',
      noStart: 'No starting position',
      ability: '⚡ Use ability',
      unsupportedName: 'Player',
    },
  };

  let language = storage.get('snakeXLanguage', 'de') === 'en' ? 'en' : 'de';
  let multiplayerPlayers = [];
  let multiplayerScores = [];
  let playerIndex = 0;
  let multiplayerActive = false;
  let awaitingNextPlayer = false;
  let runOpen = false;
  let lastRecordedRun = '';
  let lastObservedEnd = '';
  let pendingScore = null;

  function t(key) {
    return translations[language][key] || translations.de[key] || key;
  }

  function helpAfter(label, key) {
    const help = document.createElement('small');
    help.className = 'setting-help';
    help.dataset.helpKey = key;
    help.textContent = t(key);
    label.insertAdjacentElement('afterend', help);
  }

  function addDescriptionAndSettings() {
    const heading = menu.querySelector('h2');
    const content = document.createElement('div');
    content.id = 'menuContent';
    content.className = 'menu-content';
    for (const child of [...menu.children]) {
      if (child !== heading && child !== $('resume')) content.append(child);
    }
    menu.insertBefore(content, $('resume'));

    const closeButton = document.createElement('button');
    closeButton.id = 'closeSettings';
    closeButton.type = 'button';
    closeButton.className = 'menu-close';
    closeButton.setAttribute('aria-label', t('closeMenu'));
    closeButton.textContent = '×';
    heading.append(closeButton);

    const selectHelp = [
      ['mode', 'helpMode'],
      ['speed', 'helpSpeed'],
      ['arena', 'helpArena'],
      ['theme', 'helpTheme'],
    ];
    for (const [id, key] of selectHelp) {
      const field = $(id);
      if (field) helpAfter(field.closest('label'), key);
    }

    const identity = document.createElement('label');
    identity.className = 'extra-setting';
    identity.innerHTML = `${t('defaultName')}<input id="defaultName" maxlength="18" autocomplete="nickname">`;
    content.append(identity);
    helpAfter(identity, 'helpName');

    const languageBox = document.createElement('div');
    languageBox.className = 'extra-setting language-setting';
    languageBox.innerHTML = `<strong>${t('language')}</strong><div class="language-buttons"><button type="button" data-language="de">${t('german')}</button><button type="button" data-language="en">${t('english')}</button></div>`;
    content.append(languageBox);
    helpAfter(languageBox, 'helpLanguage');

    const multiplayerAccordion = document.createElement('details');
    multiplayerAccordion.className = 'multiplayer-accordion accordion';
    const multiplayerHeading = document.createElement('summary');
    multiplayerHeading.textContent = t('localMultiplayer');
    const multiplayerContent = document.createElement('div');
    multiplayerContent.id = 'multiplayerContent';
    multiplayerContent.className = 'accordion-content';
    multiplayerAccordion.append(multiplayerHeading, multiplayerContent);
    content.append(multiplayerAccordion);

    const multiplayer = document.createElement('button');
    multiplayer.id = 'multiplayerBtn';
    multiplayer.type = 'button';
    multiplayer.className = 'extra-button';
    multiplayer.textContent = t('multiplayer');
    multiplayerContent.append(multiplayer);
    helpAfter(multiplayer, 'helpMultiplayer');

    const leaderboard = document.createElement('section');
    leaderboard.className = 'leaderboard';
    leaderboard.innerHTML = `<h3>${t('leaderboard')}</h3><div class="leaderboard-table-wrap"><table><thead><tr><th>${t('rank')}</th><th>${t('player')}</th><th>${t('points')}</th></tr></thead><tbody id="highscoreRows"></tbody></table></div>`;
    multiplayerContent.append(leaderboard);
    helpAfter(leaderboard, 'helpScores');

    const soundSection = makeAccordion($('soundOn').closest('.audio'), 'musicAccordion', t('audio'));
    const vibrationSection = makeAccordion($('vibOn').closest('.audio'), 'vibrationAccordion', t('vibration'));
    content.append(soundSection, vibrationSection);
    soundSection.querySelector('.accordion-content').append(createHelp('helpSound'));
    vibrationSection.querySelector('.accordion-content').append(createHelp('helpVibration'));
    const vibInfo = document.createElement('p');
    vibInfo.className = 'vibration-status';
    vibInfo.id = 'vibrationStatus';
    vibrationSection.querySelector('.accordion-content').append(vibInfo);
    const testButton = document.createElement('button');
    testButton.type = 'button';
    testButton.id = 'testVibration';
    testButton.className = 'extra-button';
    testButton.textContent = t('testVibration');
    vibrationSection.querySelector('.accordion-content').append(testButton);
    const soundHelpKeys = ['helpSoundKey', 'helpSoundEat', 'helpSoundPower', 'helpSoundBg'];
    soundSection.querySelectorAll('.row').forEach((row, index) => {
      row.after(createHelp(soundHelpKeys[index]));
    });
    const vibrationHelpKeys = ['helpVibKey', 'helpVibEat', 'helpVibPower'];
    vibrationSection.querySelectorAll('.row').forEach((row, index) => {
      row.after(createHelp(vibrationHelpKeys[index]));
    });

    const donate = document.createElement('a');
    donate.id = 'donateBtn';
    donate.className = 'extra-button';
    donate.target = '_blank';
    donate.rel = 'noopener noreferrer';
    donate.textContent = t('donate');
    if (donateUrl) {
      donate.href = donateUrl;
      content.append(donate);
      helpAfter(donate, 'helpDonate');
    }

    const legal = document.createElement('nav');
    legal.id = 'legalLinks';
    const privacyLink = document.createElement('a');
    privacyLink.id = 'privacyLink';
    privacyLink.href = 'datenschutz.html';
    privacyLink.textContent = t('privacy');
    legal.append(privacyLink);
    content.append(legal);

    const banner = document.createElement('div');
    banner.id = 'playerBanner';
    banner.hidden = true;
    document.querySelector('.screen').prepend(banner);

    const dialog = document.createElement('div');
    dialog.id = 'multiplayerDialog';
    dialog.className = 'setup-backdrop';
    dialog.hidden = true;
    dialog.innerHTML = `<section class="setup-dialog" role="dialog" aria-modal="true" aria-labelledby="setupTitle"><h2 id="setupTitle">${t('choosePlayers')}</h2><label>${t('playerCount')}<select id="playerCount"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4" selected>4</option></select></label><div id="playerNameFields"></div><div class="dialog-actions"><button type="button" id="cancelMultiplayer">${t('close')}</button><button type="button" id="beginMultiplayer">${t('play')}</button></div></section>`;
    document.body.append(dialog);

    const scoreDialog = document.createElement('div');
    scoreDialog.id = 'scoreDialog';
    scoreDialog.className = 'setup-backdrop';
    scoreDialog.hidden = true;
    scoreDialog.innerHTML = `<section class="setup-dialog" role="dialog" aria-modal="true" aria-labelledby="scoreDialogTitle"><h2 id="scoreDialogTitle">${t('leaderboard')}</h2><p id="scoreDialogPoints"></p><label>${t('player')}<input id="scoreName" maxlength="18" autocomplete="nickname"></label><div class="dialog-actions"><button type="button" id="saveScore">${t('save')}</button></div></section>`;
    document.body.append(scoreDialog);

    document.querySelector('.pad').append($('abilities'));
  }

  function createHelp(key) {
    const help = document.createElement('small');
    help.className = 'setting-help';
    help.dataset.helpKey = key;
    help.textContent = t(key);
    return help;
  }

  function makeAccordion(section, id, label) {
    const summary = document.createElement('summary');
    summary.className = 'audio-toggle';
    summary.id = id;
    const oldToggle = section.querySelector('.toggle');
    const title = oldToggle.querySelector('h3');
    summary.append(title);
    const checkbox = oldToggle.querySelector('input[type="checkbox"]');
    summary.append(checkbox);
    const body = document.createElement('div');
    body.className = 'accordion-content';
    for (const child of [...section.children]) {
      if (child !== oldToggle) body.append(child);
    }
    const accordion = document.createElement('details');
    accordion.id = `${id}Details`;
    accordion.className = `${section.className} accordion`;
    accordion.append(summary, body);
    section.replaceWith(accordion);
    if (title) title.textContent = label;
    if (checkbox) checkbox.addEventListener('click', (event) => event.stopPropagation());
    return accordion;
  }

  function scores() {
    try {
      const value = JSON.parse(localStorage.getItem('snakeXScores') || '[]');
      return Array.isArray(value) ? value.filter((row) => row && typeof row.name === 'string' && Number.isFinite(Number(row.score))) : [];
    } catch {
      return [];
    }
  }

  function renderScores() {
    const rows = $('highscoreRows');
    if (!rows) return;
    const results = scores().sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 10);
    rows.replaceChildren();
    if (!results.length) {
      const row = rows.insertRow();
      const cell = row.insertCell();
      cell.colSpan = 3;
      cell.textContent = t('emptyScores');
      return;
    }
    results.forEach((result, index) => {
      const row = rows.insertRow();
      row.insertCell().textContent = String(index + 1);
      row.insertCell().textContent = result.name;
      row.insertCell().textContent = String(result.score);
    });
  }

  function saveScore(name, score) {
    const cleanName = name.trim().slice(0, 18) || t('unsupportedName');
    const table = scores();
    table.push({ name: cleanName, score: Number(score), date: Date.now() });
    table.sort((a, b) => Number(b.score) - Number(a.score));
    storage.set('snakeXScores', JSON.stringify(table.slice(0, 10)));
    renderScores();
  }

  function updateVibrationStatus() {
    const status = $('vibrationStatus');
    if (!status) return;
    status.textContent = supportedVibration ? t('vibrationSupported') : t('vibrationUnsupported');
    $('vibOn').disabled = !supportedVibration;
    ['vibKey', 'vibEat', 'vibPower'].forEach((id) => { $(id).disabled = !supportedVibration; });
    $('testVibration').disabled = !supportedVibration;
  }

  function updateLanguage() {
    document.documentElement.lang = language;
    $('start').textContent = t('start');
    $('menuBtn').textContent = t('menu');
    menu.querySelector('h2').firstChild.nodeValue = `${t('settings')} `;
    document.querySelector('.multiplayer-accordion > summary').textContent = t('localMultiplayer');

    const hud = document.querySelectorAll('.hud div');
    [t('score'), t('best'), t('speed')].forEach((value, index) => {
      if (hud[index]?.firstChild) hud[index].firstChild.nodeValue = value;
    });
    const labelText = { mode: 'mode', speed: 'speedLabel', arena: 'arena', theme: 'theme' };
    for (const [id, key] of Object.entries(labelText)) {
      const label = $(id).closest('label');
      label.firstChild.nodeValue = `${t(key)} `;
    }
    const options = {
      mode: [['arcade', 'arcade'], ['classic', 'classicMode']],
      arena: [['square', 'square'], ['hex', 'hex'], ['oct', 'oct'], ['pit', 'pit'], ['maze', 'maze']],
      theme: [['retro', 'retro'], ['modern', 'modern'], ['jungle', 'jungle'], ['lava', 'lava'], ['walk', 'walk']],
    };
    for (const [id, entries] of Object.entries(options)) {
      for (const [value, key] of entries) {
        const option = $(id).querySelector(`option[value="${value}"]`);
        if (option) option.textContent = t(key);
      }
    }
    const labels = document.querySelectorAll('.audio h3');
    [t('audio'), t('vibration')].forEach((value, index) => {
      if (labels[index]) labels[index].textContent = value;
    });
    $('soundOn').setAttribute('aria-label', t('soundOn'));
    $('vibOn').setAttribute('aria-label', t('vibOn'));
    for (const [direction, label] of Object.entries({
      up: language === 'en' ? 'Up' : 'Hoch',
      down: language === 'en' ? 'Down' : 'Runter',
      left: language === 'en' ? 'Left' : 'Links',
      right: language === 'en' ? 'Right' : 'Rechts',
    })) {
      document.querySelector(`[data-dir="${direction}"]`)?.setAttribute('aria-label', label);
    }
    $('game').setAttribute('aria-label', language === 'en' ? 'Snake playfield' : 'Snake-Spielfeld');
    document.querySelectorAll('.audio .row label').forEach((label, index) => {
      label.textContent = [t('keyFeedback'), t('eat'), t('power'), t('background'), t('keyFeedback'), t('eat'), t('power')][index];
    });
    $('resume').textContent = t('resume');
    $('closeSettings').setAttribute('aria-label', t('closeMenu'));
    $('use').setAttribute('aria-label', t('abilityUse'));
    $('discard').setAttribute('aria-label', t('abilityDiscard'));
    $('defaultName').previousSibling.textContent = `${t('defaultName')}`;
    document.querySelector('.language-setting strong').textContent = t('language');
    document.querySelector('[data-language="de"]').textContent = t('german');
    document.querySelector('[data-language="en"]').textContent = t('english');
    $('multiplayerBtn').textContent = t('multiplayer');
    if ($('donateBtn')) $('donateBtn').textContent = t('donate');
    $('privacyLink').textContent = t('privacy');
    $('playerBanner').setAttribute('aria-label', t('playersLabel'));
    const scoreHeading = document.querySelector('.leaderboard h3');
    scoreHeading.textContent = t('leaderboard');
    const headers = document.querySelectorAll('.leaderboard th');
    [t('rank'), t('player'), t('points')].forEach((text, index) => {
      if (headers[index]) headers[index].textContent = text;
    });
    $('testVibration').textContent = t('testVibration');
    document.querySelectorAll('[data-help-key]').forEach((el) => {
      el.textContent = t(el.dataset.helpKey);
    });
    $('setupTitle').textContent = t('choosePlayers');
    $('multiplayerDialog').querySelector('label').firstChild.nodeValue = `${t('playerCount')} `;
    $('cancelMultiplayer').textContent = t('close');
    $('beginMultiplayer').textContent = t('play');
    $('scoreDialogTitle').textContent = t('leaderboard');
    $('scoreDialog').querySelector('label').firstChild.nodeValue = `${t('player')} `;
    $('saveScore').textContent = t('save');
    updateVibrationStatus();
    renderScores();
    translateGameStatus();
  }

  const gameText = {
    'BEREIT?': 'ready',
    'START drücken': 'startPrompt',
    PAUSE: 'pause',
    'Menü geöffnet': 'menuOpened',
    'GAME OVER': 'gameOver',
    'GEWONNEN!': 'won',
    'ARENA-FEHLER': 'arenaError',
    'Kein Startpunkt': 'noStart',
    '⚡ Fähigkeit einsetzen': 'ability',
  };
  const abilityNames = {
    'Schild': 'Shield',
    'Ghost': 'Ghost',
    'Magnet': 'Magnet',
    'Shrink': 'Shrink',
    'Zeitlupe': 'Slow motion',
    'Feueratem': 'Fire breath',
    'Mini-Snake': 'Mini snake',
  };
  function translateGameStatus() {
    const headline = $('headline');
    const detail = $('detail');
    if (gameText[headline.textContent] && headline.textContent !== t(gameText[headline.textContent])) {
      headline.textContent = t(gameText[headline.textContent]);
    }
    if (gameText[detail.textContent] && detail.textContent !== t(gameText[detail.textContent])) {
      detail.textContent = t(gameText[detail.textContent]);
    }
    if (language === 'en') {
      const useButton = $('use');
      let translatedText = useButton.textContent;
      for (const [german, english] of Object.entries(abilityNames)) {
        translatedText = translatedText.replace(german, english);
      }
      translatedText = translatedText
        .replace('Fähigkeit einsetzen', 'Use ability')
        .replace(/⚡\s*(.+?)\s+einsetzen$/, '⚡ Use $1')
        .replace('AKTIV', 'ACTIVE');
      if (translatedText !== useButton.textContent) useButton.textContent = translatedText;
    }
    const useLabel = $('use').textContent.trim();
    if ($('use').getAttribute('aria-label') !== useLabel) $('use').setAttribute('aria-label', useLabel);
  }

  function updateNameFields() {
    const count = Number($('playerCount').value);
    const fields = $('playerNameFields');
    fields.replaceChildren();
    const defaultName = $('defaultName').value.trim() || t('unsupportedName');
    for (let index = 0; index < count; index += 1) {
      const label = document.createElement('label');
      label.textContent = `${t('playerName')} ${index + 1}`;
      const input = document.createElement('input');
      input.maxLength = 18;
      input.autocomplete = 'nickname';
      input.value = index === 0 ? defaultName : `${defaultName} ${index + 1}`;
      input.dataset.playerName = String(index);
      label.append(input);
      fields.append(label);
    }
  }

  function launchExistingGame() {
    const button = $('start');
    button.dataset.skipMultiplayerCapture = 'true';
    button.click();
    delete button.dataset.skipMultiplayerCapture;
  }

  function updatePlayerBanner(visible = true) {
    const banner = $('playerBanner');
    banner.hidden = !visible;
    banner.replaceChildren();
    if (!visible) return;
    multiplayerPlayers.forEach((name, index) => {
      const chip = document.createElement('span');
      const result = multiplayerScores[index];
      chip.textContent = result ? `${name}: ${result.score}` : name;
      if (multiplayerActive && index === playerIndex) chip.setAttribute('aria-current', 'true');
      banner.append(chip);
    });
  }

  function currentName() {
    return multiplayerActive
      ? multiplayerPlayers[playerIndex]
      : $('defaultName').value.trim() || t('unsupportedName');
  }

  function onGameEnded() {
    const headline = $('headline').textContent;
    if (!runOpen || !['GAME OVER', 'GEWONNEN!', 'YOU WON!'].includes(headline)) return;
    const signature = `${headline}:${playerIndex}:${multiplayerActive}`;
    if (signature === lastRecordedRun) return;
    lastRecordedRun = signature;
    runOpen = false;
    const points = Number($('score').textContent) || 0;
    pendingScore = { score: points, defaultName: currentName() };
    $('scoreDialogPoints').textContent = `${t('points')}: ${points}`;
    $('scoreName').value = pendingScore.defaultName;
    $('scoreDialog').hidden = false;
  }

  function commitPendingScore() {
    if (!pendingScore) return;
    const { score } = pendingScore;
    const name = $('scoreName').value.trim() || pendingScore.defaultName || t('unsupportedName');
    pendingScore = null;
    $('scoreDialog').hidden = true;
    saveScore(name, score);
    if (!multiplayerActive) return;

    multiplayerPlayers[playerIndex] = name;
    multiplayerScores.push({ name, score });
    if (playerIndex + 1 < multiplayerPlayers.length) {
      playerIndex += 1;
      awaitingNextPlayer = true;
      $('detail').textContent = `${t('points')}: ${score} · ${t('nextPlayer')}: ${multiplayerPlayers[playerIndex]} · ${t('nextPrompt')}`;
    } else {
      multiplayerActive = false;
      awaitingNextPlayer = false;
      $('detail').textContent = `${t('results')}: ${multiplayerScores.map((result) => `${result.name}: ${result.score}`).join(' · ')} · ${t('nextPrompt')}`;
    }
    updatePlayerBanner();
  }

  function addStyles() {
    const style = document.createElement('style');
    style.textContent = `
      #walking-scene { position:absolute; inset:auto 0 0; z-index:1; width:100%; height:auto; pointer-events:none; }
      #walking-scene[hidden] { display:none; }
      .screen #overlay { z-index:2; }
      #playerBanner { display:flex; justify-content:center; gap:4px; padding:4px; background:#a8b986; color:#243a28; font:bold 13px monospace; }
      #playerBanner[hidden], .online-active #playerBanner { display:none; }
      #playerBanner span { flex:0 1 auto; min-width:0; padding:2px 7px; border-radius:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      #playerBanner [aria-current] { flex-shrink:.3; background:#243a28; color:#e3f0c4; }
      .modern #playerBanner { background:#101f36; color:#a7ffe1; }
      .modern #playerBanner [aria-current] { background:#a7ffe1; color:#101f36; }
      .pad {
        width: min(100%, 420px);
        grid-template-columns: repeat(3, minmax(0, 1fr));
        grid-template-rows: 44px 72px 72px;
        gap: 6px;
        margin: 8px auto;
      }
      .pad:has(> .abilities[hidden]) { grid-template-rows: 0 72px 72px; }
      .pad button { width: 100%; height: 100%; min-height: 0; border-radius: 16px; font-size: 44px; line-height: 1; }
      .pad, .pad button { touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
      .pad .pressed { filter: brightness(1.45); }
      .pad .up { grid-column: 2; grid-row: 2; }
      .pad .down { grid-column: 2; grid-row: 3; }
      .pad .left { grid-column: 1; grid-row: 2 / span 2; }
      .pad .right { grid-column: 3; grid-row: 2 / span 2; }
      .pad .abilities { grid-column: 1 / -1; grid-row: 1; gap: 6px; margin: 0; min-height: 0; }
      .pad #use, .pad #discard {
        min-height: 0;
        padding: 2px 8px;
        border: 1px solid #d5e4d7;
        border-radius: 12px;
        font-size: 15px;
        line-height: 1.1;
      }
      .pad #use { flex: 2 1 0; }
      .pad #discard { flex: 1 1 0; }
      /* Desktop: played with the keyboard, so keep the pad small enough to fit below the field. */
      @media (orientation: landscape) and (pointer: fine) {
        .pad { grid-template-rows: 30px 44px 44px; }
        .pad:has(> .abilities[hidden]) { grid-template-rows: 0 44px 44px; }
        .pad button { font-size: 30px; }
      }
      @media (orientation: portrait) {
        :root { --vh: 1vh; --title: 26px; --safe-y: calc(env(safe-area-inset-top, 0px) + env(safe-area-inset-bottom, 0px)); }
        @supports (height: 1dvh) { :root { --vh: 1dvh; } }
        body { display:block; padding:0; }
        .app {
          display:flex; flex-direction:column; gap:6px; width:100%; height:calc(100 * var(--vh));
          padding:calc(6px + env(safe-area-inset-top, 0px)) 8px calc(6px + env(safe-area-inset-bottom, 0px));
          border:0; border-radius:0; box-shadow:none;
        }
        .app > * { flex:none; margin:0; }
        .app h1 { height:20px; font-size:18px; line-height:20px; }
        .hud { height:42px; padding:3px 8px; align-items:center; }
        .top button { min-height:44px; }
        .app > #onlineToolbar { margin:0; }
        /* The field takes the width it can get while at least 30% of the height stays for the buttons. */
        .screen {
          width:min(100%, calc(70 * var(--vh) - var(--safe-y) - var(--title) - 124px));
          align-self:center; border-width:4px;
        }
        .app > .pad, .app > .pad:has(> .abilities[hidden]) { flex:1 1 0; min-height:0; width:100%; margin:0; }
        .app > .pad { grid-template-rows:minmax(0, .6fr) minmax(0, 1fr) minmax(0, 1fr); }
        .app > .pad:has(> .abilities[hidden]) { grid-template-rows:0 minmax(0, 1fr) minmax(0, 1fr); }
        .pad button { font-size:clamp(40px, calc(8 * var(--vh)), 96px); }
        .pad #use, .pad #discard { font-size:clamp(15px, calc(2 * var(--vh)), 26px); }
      }
      @media (orientation: portrait) and (max-height: 700px) {
        :root { --title: 0px; }
        .app h1 { display:none; }
      }
      a.extra-button { display:block; text-align:center; text-decoration:none; }
      #legalLinks { display:flex; justify-content:center; margin:10px 0 4px; }
      #legalLinks a { padding:12px; color:#c6dbd5; font-size:14px; }
      #donateBtn + .setting-help { margin-top:6px; text-align:center; }
      .screen:before { content: none !important; display: none !important; }
      #menu {
        position: fixed; z-index: 20; top: 50%; left: 50%; transform: translate(-50%, -50%);
        display:flex; flex-direction:column;
        width: min(440px, calc(100vw - 28px)); height:min(90dvh, 760px); max-height:90dvh;
        overflow:hidden; margin:0; box-shadow:0 18px 60px #000b;
      }
      #menu[hidden] { display:none; }
      #menu h2 { display:flex; align-items:center; justify-content:space-between; gap:10px; flex:none; margin:0 0 8px; padding:3px 0 9px; background:#233f47; }
      #menuContent { flex:1 1 auto; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:0 3px; }
      #resume { position:sticky; bottom:0; z-index:2; flex:none; margin-top:8px; box-shadow:0 -8px 14px #233f47; }
      .menu-close { width:38px; height:38px; flex:none; padding:0; border:1px solid #a9c2bd; border-radius:10px; background:#355761; color:#fff; font-size:28px; line-height:1; }
      body:has(#menu:not([hidden]))::before {
        content: ''; position: fixed; inset: 0; z-index: 19; background: #061316c9;
        backdrop-filter: blur(3px);
      }
      .setting-help { display: block; color: #c6dbd5; font-size: 12px; line-height: 1.4; margin: -5px 0 11px; }
      .extra-setting, .leaderboard { display: block; margin: 12px 0; }
      .accordion { margin:8px 0; border:1px solid #8da7a4; border-radius:12px; overflow:hidden; }
      .audio.accordion, .multiplayer-accordion { padding:0; }
      .accordion > summary { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:48px; padding:10px 12px; cursor:pointer; font-weight:800; list-style:none; background:#172e36; }
      .accordion > summary::-webkit-details-marker { display:none; }
      .accordion > summary::after { content:'＋'; flex:none; font-size:18px; }
      .accordion[open] > summary::after { content:'−'; }
      .accordion > summary h3 { margin:0; font-size:15px; }
      .accordion > summary input[type=checkbox] { width:22px; height:22px; margin:0; accent-color:#8ee8c4; }
      .accordion-content { padding:10px; }
      .accordion-content .setting-help { margin-top:-6px; }
      .audio.accordion .row { margin:8px 0; }
      #multiplayerBtn, #onlineMultiplayerBtn {
        display:block; width:100%; min-height:44px; margin:6px 0;
        padding:10px 12px; text-align:center; white-space:normal;
        line-height:1.25; overflow-wrap:anywhere; box-sizing:border-box;
      }
      #multiplayerContent > .setting-help { text-align:center; }
      .extra-setting input, #playerNameFields input, #scoreName {
        display: block; width: 100%; margin-top: 6px; padding: 10px; border: 1px solid #a9c2bd;
        border-radius: 9px; background: #355761; color: #fff;
      }
      .language-buttons, .dialog-actions { display: flex; gap: 8px; margin-top: 8px; }
      .language-buttons button, .extra-button, .dialog-actions button {
        border: 1px solid #a9c2bd; border-radius: 9px; padding: 9px 12px;
        background: #355761; color: #fff; font-weight: 700;
      }
      .language-buttons button { flex: 1; }
      .language-buttons button[aria-pressed="true"] { background: #b6f8da; color: #143c34; }
      .vibration-status { font-size: 12px; line-height: 1.4; }
      .vibration-status:empty { display: none; }
      .leaderboard h3 { margin: 0 0 8px; }
      .leaderboard-table-wrap { max-height: 185px; overflow: auto; border-radius: 8px; }
      .leaderboard table { width: 100%; border-collapse: collapse; background: #172e36; }
      .leaderboard th, .leaderboard td { padding: 7px; text-align: left; border-bottom: 1px solid #547074; }
      .leaderboard th:last-child, .leaderboard td:last-child { text-align: right; }
      .setup-backdrop { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; padding: 14px; background: #061316d9; }
      .setup-backdrop[hidden] { display: none; }
      .setup-dialog { width: min(420px, 100%); max-height: 90vh; overflow: auto; padding: 20px; border: 2px solid #9db8b5; border-radius: 18px; background: #233f47; box-shadow: 0 18px 60px #000b; }
      .setup-dialog h2 { margin-top: 0; }
      .setup-dialog label { display: block; margin: 10px 0; }
      .setup-dialog select { display: block; width: 100%; padding: 9px; margin-top: 5px; background: #355761; color: white; border-radius: 8px; }
      .dialog-actions { justify-content: flex-end; }
      .dialog-actions button:last-child { background: #b6f8da; color: #143c34; }
    `;
    document.head.append(style);
  }

  function addWalkingScene() {
    const game = $('game');
    const scene = document.createElement('canvas');
    const context = scene.getContext('2d');
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pedestrians = [
      { direction: 1, speed: 24, offset: 0, y: 76, phase: 0, shirt: '#e7aa65', trousers: '#243c50', skin: '#e8b993' },
      { direction: 1, speed: 18, offset: 330, y: 102, phase: 2, shirt: '#b5cee5', trousers: '#343347', skin: '#a96f51' },
      { direction: -1, speed: 27, offset: 190, y: 510, phase: 1, shirt: '#d88772', trousers: '#33443d', skin: '#d69a72' },
      { direction: -1, speed: 20, offset: 470, y: 542, phase: 3, shirt: '#e6d18b', trousers: '#3e3442', skin: '#edc8a4' },
    ];
    let animationFrame = 0;
    let startedAt = 0;

    scene.id = 'walking-scene';
    scene.width = game.width;
    scene.height = game.height;
    scene.setAttribute('aria-hidden', 'true');
    game.after(scene);

    function drawPedestrian(person, x, time) {
      const step = motionPreference.matches ? 0 : Math.sin(time * 7 + person.phase) * 4;
      context.save();
      context.translate(x, person.y);
      if (person.direction < 0) context.scale(-1, 1);
      context.fillStyle = 'rgba(0,0,0,.24)';
      context.beginPath();
      context.ellipse(0, 0, 10, 2.5, 0, 0, Math.PI * 2);
      context.fill();

      context.fillStyle = person.skin;
      context.beginPath();
      context.arc(0, -31, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = person.shirt;
      context.fillRect(-6, -25, 12, 14);
      context.strokeStyle = person.shirt;
      context.lineWidth = 3.5;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(-5, -22);
      context.lineTo(-8, -15 + step * 0.35);
      context.moveTo(5, -22);
      context.lineTo(8, -15 - step * 0.35);
      context.stroke();
      context.strokeStyle = person.trousers;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-2, -13);
      context.lineTo(-3 - step, -3);
      context.moveTo(2, -13);
      context.lineTo(3 + step, -3);
      context.stroke();
      context.restore();
    }

    function render(timestamp) {
      animationFrame = 0;
      if (document.hidden || $('theme').value !== 'walk') {
        scene.hidden = true;
        return;
      }

      scene.hidden = false;
      context.clearRect(0, 0, scene.width, scene.height);
      const elapsed = motionPreference.matches ? 0 : (timestamp - startedAt) / 1000;
      pedestrians.forEach((person) => {
        const progress = (person.offset + elapsed * person.speed) % 700;
        const x = person.direction > 0 ? progress - 50 : 650 - progress;
        drawPedestrian(person, x, elapsed);
      });

      if (!motionPreference.matches) animationFrame = requestAnimationFrame(render);
    }

    function refresh() {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      scene.hidden = $('theme').value !== 'walk' || document.hidden;
      startedAt = performance.now();
      if (!scene.hidden) render(startedAt);
    }

    $('theme').addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    if (motionPreference.addEventListener) motionPreference.addEventListener('change', refresh);
    else motionPreference.addListener(refresh);
    refresh();
  }

  addStyles();
  addDescriptionAndSettings();
  $('defaultName').value = storage.get('snakeXDefaultName', 'Spieler');
  const savedTheme = storage.get('snakeXTheme', '');
  if ([...$('theme').options].some((option) => option.value === savedTheme)) $('theme').value = savedTheme;
  app.classList.toggle('modern', $('theme').value !== 'retro');
  addWalkingScene();
  $('defaultName').addEventListener('input', () => storage.set('snakeXDefaultName', $('defaultName').value));
  $('closeSettings').addEventListener('click', () => {
    $('menuBtn').click();
    requestAnimationFrame(() => {
      if (['PAUSE', 'PAUSED'].includes($('headline').textContent)) {
        $('headline').textContent = t('ready');
        $('detail').textContent = t('startPrompt');
      }
    });
  });

  document.querySelectorAll('[data-language]').forEach((button) => {
    button.addEventListener('click', () => {
      language = button.dataset.language;
      storage.set('snakeXLanguage', language);
      document.querySelectorAll('[data-language]').forEach((choice) => {
        choice.setAttribute('aria-pressed', String(choice.dataset.language === language));
      });
      updateLanguage();
      updateNameFields();
    });
  });
  $('theme').addEventListener('change', () => {
    storage.set('snakeXTheme', $('theme').value);
    app.classList.toggle('modern', $('theme').value !== 'retro');
  });
  $('playerCount').addEventListener('change', updateNameFields);
  $('multiplayerBtn').addEventListener('click', () => {
    updateNameFields();
    $('multiplayerDialog').hidden = false;
  });
  $('cancelMultiplayer').addEventListener('click', () => { $('multiplayerDialog').hidden = true; });
  $('beginMultiplayer').addEventListener('click', () => {
    multiplayerPlayers = [...$('playerNameFields').querySelectorAll('input')].map((input) => input.value.trim() || t('unsupportedName'));
    playerIndex = 0;
    multiplayerActive = true;
    multiplayerScores = [];
    awaitingNextPlayer = false;
    runOpen = true;
    lastRecordedRun = '';
    $('multiplayerDialog').hidden = true;
    menu.hidden = true;
    updatePlayerBanner();
    launchExistingGame();
  });

  $('start').addEventListener('click', (event) => {
    if ($('start').dataset.skipMultiplayerCapture === 'true') return;
    if (pendingScore) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (awaitingNextPlayer) {
      event.preventDefault();
      event.stopImmediatePropagation();
      awaitingNextPlayer = false;
      runOpen = true;
      lastRecordedRun = '';
      launchExistingGame();
      return;
    }
    if (!multiplayerActive) updatePlayerBanner(false);
    if (!multiplayerActive || !runOpen) {
      runOpen = true;
      lastRecordedRun = '';
    }
  }, true);

  const observer = new MutationObserver(() => {
    const headline = $('headline').textContent;
    let detail = $('detail').textContent;
    const signature = `${headline}:${detail}`;
    if (signature !== lastObservedEnd) {
      lastObservedEnd = signature;
      requestAnimationFrame(onGameEnded);
    }
    if (gameText[headline] && headline !== t(gameText[headline])) $('headline').textContent = t(gameText[headline]);
    if (language === 'en') {
      detail = detail.replace('Punkte:', 'Points:').replace('START für Neustart', 'Press START to restart');
      if (detail !== $('detail').textContent) $('detail').textContent = detail;
    }
    if (gameText[detail] && detail !== t(gameText[detail])) $('detail').textContent = t(gameText[detail]);
  });
  observer.observe($('overlay'), { attributes: true, childList: true, subtree: true });
  const abilityObserver = new MutationObserver(translateGameStatus);
  abilityObserver.observe($('use'), { childList: true, characterData: true, subtree: true });

  $('testVibration').addEventListener('click', () => {
    if (!supportedVibration) return;
    const success = navigator.vibrate([60, 40, 60]);
    $('vibrationStatus').textContent = success ? t('vibrationSupported') : t('vibrationUnsupported');
    if (!success) {
      $('vibOn').disabled = true;
      ['vibKey', 'vibEat', 'vibPower'].forEach((id) => { $(id).disabled = true; });
      $('testVibration').disabled = true;
    }
  });
  $('saveScore').addEventListener('click', commitPendingScore);
  $('scoreName').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') commitPendingScore();
  });
  $('menuBtn').addEventListener('click', () => { menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-modal', 'true'); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('multiplayerDialog').hidden) $('multiplayerDialog').hidden = true;
  });

  updateLanguage();
  updateNameFields();
  document.querySelectorAll('[data-language]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  });
  renderScores();
})();

const onlineScript = document.createElement('script');
onlineScript.src = new URL('./online-multiplayer.js', location.href);
document.head.append(onlineScript);
