// CCM dependencies resolve relative to the hosting HTML page.
const framework = './libs/ccm/ccm-29.1.0.min.js';
const legacy = './libs/ccm/ccm-27.5.0.min.js';
const libs = './libs/';
const load = url => ['ccm.load', url];
const helper = version => load(libs + 'helpers/helper-' + version + '.mjs');
const localStore = name => ['ccm.store', { name: 'smt_' + name }];

export const server = 'https://kless.inf.h-brs.de/api/';
const ui = ['ccm.load', './libs/ccm-ui/ccm-ui-1.0.0.min.mjs'];

export const user = ['ccm.instance', './libs/user/v1.2.0/ccm.user-1.2.0.min.mjs', {
  ccm: framework, url: server, realm: 'ccm', registration: true, ui,
  // Older guest components call getRealm() on the desk's User instance.
  getRealm() { return this.realm; },
  labels: ['ccm.load', 'https://cdn.jsdelivr.net/gh/ccmjs/user@v1.2.0/resources/content.mjs#labels.de'],
}];

const collection = './libs/app_collection/ccm.app_collection-1.1.0.min.mjs';
// App Collection resolves the tool and its configuration when the tile first opens.
function tool(name, config, extension = 'js') {
  return ['ccm.start', `./libs/${name}/ccm.${name}.${extension}`, config];
}

const icons = './resources/assets/icons/';
const theme = ['ccm.load', './resources/styles/collection.css'];
const labels = {
  back: 'Zurück', home: 'Schreibtisch', retry: 'Erneut versuchen', loading: 'Wird geladen …',
  error: 'Dieses Werkzeug konnte nicht geladen werden.', folder: 'Werkzeuge', empty: 'Hier sind noch keine Einträge vorhanden.',
};
const tile = (id, title, description, icon, app) => ({ id, title, description, icon: icons + icon + '.svg', app });

// An empty App Collection displays each planned feature using only existing CCM configuration.
function preview(id, title, description, icon, detail) {
  return tile(id, title, description, icon, ['ccm.start', collection, {
    ccm: framework, css: ['ccm.load', './resources/styles/preview.css'], title: 'In Planung',
    description: detail, ignore: [], labels: { ...labels, empty: 'Dieser Bereich ist im Prototyp als Platzhalter vorgesehen.' },
  }]);
}
// App Collection clears its own element before each start and calls extensions after rendering.
function showBranding({ app, type }) {
  if (type !== 'start') return;
  app.element.querySelector('.app-collection').setAttribute('role', 'main');
  app.element.insertAdjacentHTML('afterbegin', app.branding.header);
  app.element.insertAdjacentHTML('beforeend', app.branding.footer);
}

async function syncLegacyDatabaseVersion() {
  // CCM 27 calculates schema upgrades from localStorage. Repair stale metadata
  // from the database catalogue without opening or creating any database.
  if (!indexedDB.databases) return;
  const database = (await indexedDB.databases()).find(db => db.name === 'ccm');
  const version = String(database?.version ?? 1);
  if (localStorage.getItem('ccm') !== version) localStorage.setItem('ccm', version);
}

const guest = ['ccm.instance', './libs/user/ccm.user.js', {
  ccm: '27.5.0', realm: 'guest', guest: 'Lerngast', logged_in: true, norender: true, picture: libs + 'user/resources/icon.svg',
  css: [], helper: helper('7.4.0'),
}];

function classic(options) {
  return { ccm: legacy, shadow: 'open', user: guest, beforeCreation: syncLegacyDatabaseVersion, ...options };
}

export const timetable = classic({
  async beforeCreation(config) {
    await syncLegacyDatabaseVersion();
    // CCM 27 resolves sibling dependencies in parallel. Resolve the first of
    // the two named stores here so their initial schema upgrades run in order.
    config.studentCourseStore = await window.ccm['27.5.0'].helper.solveDependency(config.studentCourseStore);
  },
  css: load('./resources/styles/timetable.css'), helper: helper('8.4.2'),
  courseStore: ['ccm.store', { local: {
    lernwerkstatt: { key: 'lernwerkstatt', value: {
      course: 'Lernwerkstatt (Beispiel)', course_of_study: [{ courseOfStudy: 'Beispielcurriculum', semester: '1' }],
      events: [{ key: 'montag', type: 'Übung', day: 'Montag', from: '10:00', until: '11:30',
        room: 'Lernraum', period_from: '01.10.2026', period_until: '31.03.2027' }],
    } },
  } }], studentCourseStore: localStore('courses'), studentStore: localStore('schedule'),
});
export const checklist = classic({
  css: load('./resources/styles/checklist.css'), helper: helper('7.2.0'), store: localStore('checklists'),
});
const cards = './libs/flash_cards/';
export const flash_cards = classic({
  css: load('./resources/styles/cards.css'), editor: null, helper: helper('7.2.0'), html: load(cards + 'templates.html'),
  languages: { de: cards + 'resources.js#de', en: cards + 'resources.js#en' },
  text: ['ccm.load', { url: cards + 'resources.js#de', type: 'module' }],
  store: localStore('cards'), onchange: null,
});

export const chat = classic({
  css: load('./resources/styles/chat.css'), helper: helper('7.4.0'), html: load(libs + 'chat/resources/templates_v3.html'),
  data: { store: localStore('chat'), key: 'lernaustausch', permissions: null },
  moment: load(libs + 'moment/moment.min.js'), editor: null, hide_login: true,
  button: 'Senden', picture: libs + 'user/resources/icon.svg', time_format: 'DD.MM.YYYY, HH:mm',
});
export const live_poll = classic({
  css: load('./resources/styles/poll.css'), helper: helper('7.4.0'), html: load(libs + 'live_poll/resources/templates.html'),
  converter: null, chart: null, data: { store: localStore('poll'), key: 'tempo' },
  question: 'Wie kommst du mit dem Tempo der Veranstaltung zurecht?',
  answers: ['Ich wünsche mir mehr Zeit.', 'Das Tempo passt für mich.', 'Ich bin bereit für den nächsten Schritt.'],
  editable: false, no_members_section: true,
  placeholder: { start: 'Abstimmung starten', finish: 'Abstimmung beenden', reset: 'Neue Runde', locked: 'Gesperrt', unlocked: 'Offen' },
});

export const todo = {
  ccm: framework, css: load('./resources/styles/todo.css'), views: load('./libs/todo/resources/views.mjs'),
  title: 'Meine Aufgaben', points: false, competition: true, data: { store: ['ccm.store', {name: 'aufgaben', dbName: 'smt_aufgaben'}], key: 'aufgaben' },
};
export const quiz = {
  feedback: true,
  ccm: framework, css: load('./resources/styles/quiz.css'), views: load('./libs/quiz/resources/views.mjs'),
  ui,
  labels: { submit: 'Antwort prüfen', next: 'Weiter', finish: 'Noch einmal üben' },
  extensions: [load('./libs/quiz/resources/extensions.mjs#restart')],
  questions: [
    { text: 'Welches Lernziel kannst du am Ende des Tages selbst überprüfen?', type: 'radio', answers: [
      { text: 'Ich verstehe das Kapitel besser.', comment: 'Woran würdest du merken, dass du es verstanden hast?' },
      { text: 'Ich löse drei Übungsaufgaben ohne Unterlagen.', correct: true, comment: 'Die Anzahl und die Arbeitsweise machen deinen Fortschritt sichtbar.' },
      { text: 'Ich lerne so viel wie möglich.', comment: 'Lege fest, welches Ergebnis du heute erreichen möchtest.' },
    ] },
    { text: 'Eine Aufgabe dauert länger als geplant. Wie passt du deinen Wochenplan an?', type: 'radio', answers: [
      { text: 'Ich prüfe die Fristen und verschiebe einen weniger dringenden Schritt.', correct: true, comment: 'So bleibt Platz für die Aufgabe mit der nächsten Frist.' },
      { text: 'Ich lasse alle weiteren Aufgaben wie geplant stehen.', comment: 'Überlege, welche Aufgaben noch in die verbleibende Zeit passen.' },
    ] },
  ],
};

const formationKey = 'smt_lerngruppen';
const groupLabels = {
  teams: 'Lerngruppen',
  oneTeam: 'Lerngruppe',
  team: 'Lerngruppe {number}',
  teamNumber: 'Lerngruppe {number}',
  yourTeam: 'Deine Lerngruppe',
  emptyHint: 'Sei die erste Person in dieser Lerngruppe.',
  full: 'Lerngruppe voll',
  leave: 'Lerngruppe verlassen',
  edit: 'Lerngruppe umbenennen',
  name: 'Name der Lerngruppe',
  editTitle: 'Gebt eurer Lerngruppe einen Namen.',
  editHint: 'Alle Mitglieder deiner Lerngruppe können den Namen ändern.',
  loading: 'Lerngruppen werden geladen …',
  joined: 'Du bist jetzt Mitglied der Lerngruppe „{team}“.',
  left: 'Du hast die Lerngruppe verlassen.',
  renamed: 'Der Name der Lerngruppe wurde gespeichert.',
  nameConflict: 'Der Name der Lerngruppe wurde inzwischen geändert. Prüfe den aktuellen Namen und versuche es erneut.',
  membershipConflict: 'Deine Zugehörigkeit zu einer Lerngruppe hat sich inzwischen geändert. Bitte prüfe den aktuellen Stand.',
  forbidden: 'Diese Änderung ist für diese Lerngruppe nicht freigegeben.',
  teamFull: 'Der letzte Platz wurde inzwischen vergeben. Bitte wähle eine andere Lerngruppe.',
  teamMissing: 'Der Platz in dieser Lerngruppe ist nicht mehr verfügbar.',
  invalidData: 'Die gespeicherten Lerngruppendaten haben ein unbekanntes oder ungültiges Format.',
};

export const groups = {
  ccm: framework,
  labels: load('https://cdn.jsdelivr.net/gh/ccmjs/teambuild@v2.0.0/resources/content.mjs#labels.de'),
  mapper: config => ({ ...config, labels: { ...config.labels, ...groupLabels } }),
  ui,
  css: ['ccm.load', './resources/styles/teams.css'],
  data: {
    key: formationKey,
    store: ['ccm.store', { name: 'teambuild', url: server, observe: { key: formationKey } }],
    permissions: { access: { get: 'all', set: 'realm', del: 'owner' } },
  },
  user,
  maxMembers: 5,
  teamNames: ['Montagsrunde', 'Prüfungsvorbereitung'],
  theme: {
    logo: `url("${new URL('./assets/h-brs-kreise.svg', import.meta.url).href}")`,
    accent: '#006f98',
    'accent-hover': '#005779',
    background: '#f4f8fa',
    surface: '#ffffff',
    text: '#16394c',
    muted: '#496475',
    border: '#c8dce5',
    positive: '#176448',
    highlight: '#0ba1e2',
    font: '"Segoe UI", Arial, sans-serif',
    radius: '5px',
  },
};

export const desk = {
  user,
  extensions: [showBranding],
  branding: {
    header: `<header class="masthead"><img src="./resources/assets/h-brs.jpg" alt="Hochschule Bonn-Rhein-Sieg, University of Applied Sciences"><span>Selbstmanagement im Studium</span></header>`,
    footer: `<footer><div>Forschungskooperation mit der Universität Siegen<img src="./resources/assets/siegen.png" alt="Universität Siegen"></div><p>Lerngruppen werden auf dem Kless-Server gespeichert.</p></footer>`,
  },
  ccm: framework, css: theme, title: 'Mein Schreibtisch', columns: 4,
  description: 'Plane deine Woche, behalte Aufgaben im Blick und übe für die nächste Prüfung.',
  labels, ignore: { sections: [
    { id: 'alltag', title: 'Mein Studienalltag', items: [
      tile('stundenplan', 'Stundenplan', 'Veranstaltungen, Kurslinks und persönliche Notizen.', 'CalendarDays', tool('timetable', timetable)),
      tile('checklisten', 'Checklisten', 'Prüfungen und Fristen Schritt für Schritt abhaken.', 'ListChecks', tool('checklist', checklist)),
      tile('aufgaben', 'Meine Aufgaben', 'Aufgaben planen und den eigenen Fortschritt verfolgen.', 'ListTodo', tool('todo', todo, 'mjs')),
      tile('karteikarten', 'Karteikarten', 'Eigene Kartensätze anlegen und Wissen wiederholen.', 'Layers', tool('flash_cards', flash_cards)),
    ] },
    { id: 'gemeinsam', title: 'Lernen und Austausch', items: [
      tile('pruefung', 'Prüfungsvorbereitung', 'Selbsttest zur Lernplanung mit direkter Rückmeldung.', 'BookOpenCheck', tool('quiz', quiz, 'mjs')),
      tile('gruppen', 'Lerngruppen', 'Gemeinsame Lerngruppen ansehen und mit CCM-Konto beitreten.', 'Users', ['ccm.start', './libs/teambuild/ccm.teambuild-2.0.0.min.mjs', groups]),
      tile('chat', 'Lernaustausch', 'Den Kurschat auf diesem Gerät ausprobieren.', 'MessagesSquare', tool('chat', chat)),
      tile('feedback', 'Rückmeldungen', 'Eine Abstimmung zum Lerntempo ausprobieren.', 'ChartNoAxesColumn', tool('live_poll', live_poll)),
    ] },
    { id: 'ausblick', title: 'In Planung', description: 'Diese Bereiche zeigen, was als Nächstes hinzukommen kann.', items: [
      preview('statistiken', 'Statistiken', 'Lernzeit, Meilensteine und Semesterfortschritt.', 'ChartLine',
        'Hier sollst du später Lernzeiten und erreichte Meilensteine über mehrere Veranstaltungen hinweg vergleichen können.'),
      preview('fokus', 'Umgang mit Ablenkungen', 'Fokuszeiten und persönliche Pausenrituale.', 'Focus',
        'Geplant sind ein Fokusmodus für Lernphasen, Konzentrationsübungen und Vorschläge für die nächste Pause.'),
      preview('gesundheit', 'Gesundheit & Wohlbefinden', 'Pausen, Bewegung und der Umgang mit Stress.', 'Heart',
        'Hier sind Übungen für Lernpausen, individuell einstellbare Erinnerungen und Verweise auf Beratungsangebote vorgesehen.'),
      preview('beratung', 'Hilfe im Studium', 'Ansprechpersonen und Orientierung am Campus.', 'Compass',
        'Hier sollen Studiengänge ihre Anlaufstellen, Campuspläne und Links zu LEA und SIS hinterlegen können.'),
      preview('lehrende', 'Zugriff für Lehrende', 'Themen, Vorbereitung und Workload je Kurs.', 'Presentation',
        'Lehrende sollen später Lernziele, Vorbereitung und Selbsttests für ihre Veranstaltungen zusammenstellen können.'),
    ] },
  ] },
};
