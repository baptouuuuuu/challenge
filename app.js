import { exercises, exerciseById } from './exercises.js';
import { EQUIPMENT_FILTERS } from './equipment-audit.js';
import { BODY_PART_FILTERS, EXERCISE_TYPES, isPopular, matchesExercise, sortExercises } from './exercise-filters.js';
import { addDays, challengeToday, currentSettings, currentStreak, dayIndex, localDate, plannedRepetitions, prependChallengeDays, setDailyRepetitions } from './core.js';
import { previewPlan } from './preview.js';
import { decodeSharedChallenge, encodeSharedChallenge, findSharedChallenge } from './challenge-sharing.js';

const KEY = 'challenge-v1';
const FAVORITES_KEY = 'challenge-favorites-v1';
const app = document.querySelector('#app');
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const dateLabel = value => new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'long', year:'numeric'}).format(new Date(`${value}T12:00:00`));
const shortDate = value => new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'short'}).format(new Date(`${value}T12:00:00`));
const defaultDraft = () => ({name:'Mon défi', start:localDate(), duration:'30', min:'10', max:'20', progressionType:'percent', progressionValue:'0', total:'', exercises:[], search:'', bodyParts:[], types:[], equipmentGroups:[], onlyFavorites:false, sort:'popular', limit:60});
const numberOf = value => value === '' ? NaN : Number(value);
const progressionOf = form => ({type:form.progressionType, value:numberOf(form.progressionValue)});
let challenges = [], favorites = [], storageError = '', storageBlocked = false, favoritesBlocked = false, page = 'home', activeId = null, selectedDate = null, month = null, draft = defaultDraft(), editDraft = null, editSettings = null, error = '';
let previewMonth = null, previewSeed = 0, previewDate = null, previewOverrides = {}, addingPastDays = false, detailError = '';
let pendingShare = readSharedChallenge(), shareFeedback = '', shareMenuOpen = false;
let invalidShare = window.location.hash.startsWith('#challenge=') && !pendingShare;
let shareStart = localDate(), shareMonth = shareStart.slice(0, 7), shareDate = shareStart;

function readSharedChallenge() {
  const match = window.location.hash.match(/^#challenge=(.+)$/);
  if (!match) return null;
  const shared = decodeSharedChallenge(match[1]);
  return shared && shared.items.every(item => exerciseById(item.id)) ? shared : null;
}

function clearSharedChallenge() {
  history.replaceState(null, '', `${location.pathname}${location.search}`);
}

function sharePage(shared) {
  const end = addDays(shareStart, shared.duration - 1);
  const date = new Date(`${shareMonth}-01T12:00:00`);
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const offset = (date.getDay() + 6) % 7;
  const label = new Intl.DateTimeFormat('fr-FR', {month:'long', year:'numeric'}).format(date);
  let grid = '<span></span>'.repeat(offset);
  for (let day = 1; day <= days; day++) {
    const value = `${shareMonth}-${String(day).padStart(2, '0')}`;
    const index = dayIndex(shareStart, value);
    if (index < 0 || index >= shared.duration) {
      grid += `<span class="calendar-day preview-outside"><span class="calendar-date">${day}</span></span>`;
      continue;
    }
    const total = shared.items.reduce((sum, item) => sum + item.repetitions[index], 0);
    grid += `<button type="button" class="calendar-day ${value === shareDate ? 'chosen' : ''} ${value === shareStart ? 'today' : ''}" data-action="share-select-day" data-date="${value}" aria-label="${dateLabel(value)}, ${total} répétitions au total"><span class="calendar-date">${day}</span><span class="calendar-reps ${total >= 10000 ? 'five-digits' : total >= 1000 ? 'four-digits' : ''}"><strong>${total}</strong><small>rép.</small></span></button>`;
  }
  const index = dayIndex(shareStart, shareDate);
  const rows = shared.items.map(item => {
    const exercise = exerciseById(item.id);
    return `<div class="session-exercise">${image(exercise)}<div><strong>${escape(exercise.name)}</strong></div><div class="rep"><strong>${item.repetitions[index]}</strong><small>répétitions</small></div></div>`;
  }).join('');
  const total = shared.items.reduce((sum, item) => sum + item.repetitions.reduce((a, b) => a + b, 0), 0);
  const range = shared.range ? `Fourchette : ${shared.range.min} à ${shared.range.max} répétitions${shared.range.from ? ` à partir du jour ${shared.range.from + 1}` : ''}` : 'Fourchette non transmise';
  const progression = shared.progression ? `Progression : ${shared.progression.value} ${shared.progression.type === 'percent' ? '% par jour' : 'répétitions par jour'}` : 'Progression non transmise';
  const reminder = shared.reminder, today = localDate(), todayIndex = dayIndex(shareStart, today);
  const todayRows = todayIndex >= 0 && todayIndex < shared.duration ? shared.items.map(item => `<div class="session-exercise"><div><strong>${escape(exerciseById(item.id)?.name || item.id)}</strong></div><div class="rep"><strong>${item.repetitions[todayIndex]}</strong><small>répétitions</small></div></div>`).join('') : '';
  return `<div class="empty share-invitation"><span class="empty-icon">↗</span><div class="eyebrow"><span></span> ${reminder ? 'UN AMI TE RAPPELLE TA SÉANCE' : 'ON T’INVITE À RELEVER UN DÉFI'}</div><h1>${escape(shared.name)}<em>.</em></h1><p class="lead">${shared.duration} jours · ${shared.items.length} exercice${shared.items.length > 1 ? 's' : ''} · ${reminder ? `début le ${dateLabel(shareStart)}` : 'départ aujourd’hui'}</p>
    ${reminder ? `<section class="panel reminder-today"><h2>Ta séance aujourd’hui</h2><p class="help">Rappel envoyé pour le ${dateLabel(reminder.date)}.</p>${todayRows ? `<div class="session-list">${todayRows}</div>` : `<p class="help">${today < shareStart ? 'Ce défi n’a pas encore commencé.' : 'Ce défi est terminé : aucune séance n’est prévue aujourd’hui.'}</p>`}</section>` : ''}
    <p class="help share-settings">${escape(range)} · ${escape(progression)} · ${total.toLocaleString('fr-FR')} répétitions prévues${shared.total != null ? ' (objectif)' : ''}</p>
    <section class="panel share-calendar"><h2>Calendrier du défi</h2><p class="help">Choisis un jour pour voir ses exercices.</p><div class="month-nav"><button type="button" data-action="share-previous-month" aria-label="Mois précédent" ${shareMonth === shareStart.slice(0, 7) ? 'disabled' : ''}>←</button><strong>${escape(label)}</strong><button type="button" data-action="share-next-month" aria-label="Mois suivant" ${shareMonth === end.slice(0, 7) ? 'disabled' : ''}>→</button></div><div class="calendar-grid weekdays">${['L','M','M','J','V','S','D'].map(d => `<span>${d}</span>`).join('')}</div><div class="calendar-grid">${grid}</div><h3 class="share-day">${dateLabel(shareDate)} · Jour ${index + 1}</h3><div class="session-list">${rows}</div></section>
    ${storageBlocked ? '<p class="notice" role="alert">Le stockage est indisponible : tu ne peux pas ajouter ce défi.</p>' : ''}<div class="share-actions"><button class="button primary" data-action="accept-share" ${storageBlocked ? 'disabled' : ''}>Ajouter à mes défis</button><button class="button outline" data-action="cancel-share">Plus tard</button></div><p class="help">Le programme sera copié dans ton navigateur ${reminder ? 'avec sa date de début d’origine' : 'et commencera aujourd’hui'}. Les bilans personnels ne sont pas partagés.</p></div>`;
}

function resetPreview(start) {
  previewMonth = start.slice(0, 7);
  previewDate = start;
  previewOverrides = {};
  previewSeed = Math.floor(Math.random() * 0x100000000);
}

function previewCandidate() {
  const form = page === 'edit' ? editDraft : draft;
  const values = {...form, duration:numberOf(form.duration), min:numberOf(form.min), max:numberOf(form.max),
    progression:progressionOf(form), total:form.total === '' ? null : numberOf(form.total)};
  const result = previewPlan(values, localDate(), previewSeed, page === 'edit' ? challenges.find(c => c.id === activeId) : null);
  if (result.error) return result;
  let challenge = result.challenge;
  for (const [date, overrides] of Object.entries(previewOverrides)) {
    const day = dayIndex(challenge.start, date);
    if (day < 0 || day >= challenge.duration) continue;
    const values = challenge.items.map(item => overrides[item.id] ?? plannedRepetitions(challenge, item, day));
    challenge = setDailyRepetitions(challenge, date, values).challenge;
  }
  return {challenge};
}

function previewCalendar() {
  return `<section class="panel preview-calendar" aria-labelledby="preview-title"><div class="panel-title"><span class="step">03</span><div><h2 id="preview-title">Ton calendrier en direct</h2><p>Un aperçu fidèle de ton futur programme.</p></div></div><div id="preview-content"></div></section>`;
}

function updatePreview() {
  const content = document.querySelector('#preview-content');
  if (!content) return;
  const result = previewCandidate();
  if (result.error) {
    content.innerHTML = `<p class="preview-message" role="status">${escape(result.error)}</p>`;
    return;
  }
  const c = result.challenge, end = addDays(c.start, c.duration - 1);
  if (!previewDate || previewDate < c.start || previewDate > end) previewDate = c.start;
  const firstMonth = c.start.slice(0, 7), lastMonth = end.slice(0, 7);
  if (!previewMonth || previewMonth < firstMonth) previewMonth = firstMonth;
  if (previewMonth > lastMonth) previewMonth = lastMonth;
  const date = new Date(`${previewMonth}-01T12:00:00`);
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const offset = (date.getDay() + 6) % 7;
  const totals = Array.from({length:c.duration}, (_, day) => c.items.reduce((sum, item) => sum + plannedRepetitions(c, item, day), 0));
  const from = page === 'edit' ? currentSettings(challenges.find(item => item.id === activeId)).from : 0;
  let grid = '<span></span>'.repeat(offset);
  for (let day = 1; day <= days; day++) {
    const value = `${previewMonth}-${String(day).padStart(2, '0')}`;
    const index = dayIndex(c.start, value);
    if (index < 0 || index >= c.duration) {
      grid += `<span class="calendar-day preview-outside"><span class="calendar-date">${day}</span></span>`;
      continue;
    }
    const total = totals[index], kept = index < from;
    grid += `<button type="button" data-action="preview-select" data-date="${value}" class="calendar-day preview-day ${kept ? 'preview-kept' : ''} ${value === previewDate ? 'chosen' : ''} ${value === localDate() ? 'today' : ''}" aria-label="${dateLabel(value)}, ${total} répétitions${kept ? ', séance conservée' : ''}"><span class="calendar-date">${day}</span><span class="calendar-reps ${total >= 10000 ? 'five-digits' : total >= 1000 ? 'four-digits' : ''}"><strong>${total}</strong><small>rép.</small></span></button>`;
  }
  const total = totals.reduce((sum, count) => sum + count, 0).toLocaleString('fr-FR');
  const label = new Intl.DateTimeFormat('fr-FR', {month:'long', year:'numeric'}).format(date);
  content.innerHTML = `<p class="preview-total" aria-live="polite"><strong>${total}</strong> répétitions au total</p>
    <div class="month-nav"><button type="button" data-action="preview-previous" aria-label="Mois précédent" ${previewMonth === firstMonth ? 'disabled' : ''}>←</button><strong>${escape(label)}</strong><button type="button" data-action="preview-next" aria-label="Mois suivant" ${previewMonth === lastMonth ? 'disabled' : ''}>→</button></div>
    <div class="calendar-grid weekdays">${['L','M','M','J','V','S','D'].map(d => `<span>${d}</span>`).join('')}</div><div class="calendar-grid">${grid}</div>
    <div class="preview-editor"><strong>${dateLabel(previewDate)} · Jour ${dayIndex(c.start, previewDate) + 1}</strong>${c.items.map(item => `<label>${escape(exerciseById(item.id)?.name || item.id)}<input type="number" min="1" max="10000" step="1" required data-preview-reps="${escape(item.id)}" value="${plannedRepetitions(c, item, dayIndex(c.start, previewDate))}" aria-label="Répétitions : ${escape(exerciseById(item.id)?.name || item.id)}"></label>`).join('')}</div>
    <p class="help">${page === 'edit' && from ? 'Les jours grisés sont conservés lors du recalcul, mais restent modifiables ici. ' : ''}Sélectionne un jour pour ajuster ses répétitions. Une modification manuelle change le total prévu.</p>`;
}

function updatePreviewTotals() {
  const c = previewCandidate().challenge;
  const totals = Array.from({length:c.duration}, (_, day) => c.items.reduce((sum, item) => sum + plannedRepetitions(c, item, day), 0));
  document.querySelector('.preview-total strong').textContent = totals.reduce((sum, value) => sum + value, 0).toLocaleString('fr-FR');
  document.querySelectorAll('[data-action="preview-select"]').forEach(button => {
    const total = totals[dayIndex(c.start, button.dataset.date)];
    const reps = button.querySelector('.calendar-reps');
    reps.classList.toggle('five-digits', total >= 10000);
    reps.classList.toggle('four-digits', total >= 1000 && total < 10000);
    reps.querySelector('strong').textContent = total;
    button.setAttribute('aria-label', button.getAttribute('aria-label').replace(/, \d+ répétitions/, `, ${total} répétitions`));
  });
}

try {
  const saved = localStorage.getItem(KEY);
  if (saved) {
    challenges = JSON.parse(saved);
    if (!Array.isArray(challenges)) throw new Error('Données invalides');
  }
} catch {
  storageBlocked = true;
  storageError = 'Impossible de lire les données enregistrées. Aucune modification ne sera enregistrée pour éviter de les écraser. Vérifie le stockage de ton navigateur.';
}

try {
  const saved = localStorage.getItem(FAVORITES_KEY);
  if (saved) {
    favorites = JSON.parse(saved);
    if (!Array.isArray(favorites) || !favorites.every(id => typeof id === 'string')) throw new Error('Favoris invalides');
  }
} catch {
  favoritesBlocked = true;
  storageError = 'Impossible de lire les favoris enregistrés. Ils ne seront pas modifiés pour éviter de les écraser.';
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(challenges));
    storageError = '';
  } catch {
    storageError = 'Impossible d’enregistrer les changements. Vérifie le stockage de ton navigateur.';
  }
}

function shell(content) {
  return `<div class="layout"><aside class="sidebar">
    <button class="brand" data-action="home" aria-label="Accueil Challenge"><span class="brand-icon">↗</span><span>CHALLENGE<small>BY FITNESS MAKER</small></span></button>
    <div class="side-label">ESPACE PERSONNEL</div>
    <button class="side-link ${page === 'home' ? 'active' : ''}" data-action="home"><span>◫</span> Mes défis</button>
    <button class="side-link ${page === 'new' ? 'active' : ''}" data-action="new"><span>＋</span> Créer un défi</button>
    <div class="side-bottom"><span class="side-spark">✳</span><strong>Un jour à la fois.</strong><p>Les petits efforts font les grandes victoires.</p></div>
  </aside><main><header class="topbar"><span>TON ESPACE SPORTIF</span><button class="top-new" data-action="new">＋ <span>Nouveau défi</span></button></header>
    <div class="container">${storageError ? `<div class="notice" role="alert">${escape(storageError)}</div>` : ''}${invalidShare ? '<div class="notice" role="alert">Ce lien de défi est invalide ou contient un exercice indisponible. <button class="text-button" data-action="dismiss-invalid-share">Fermer</button></div>' : ''}${content}
    <footer>Exercise data by <a href="https://repdb.co" target="_blank" rel="noopener noreferrer">RepDB (repdb.co)</a> <span>·</span> Bouge à ton rythme, et consulte un professionnel de santé si nécessaire.</footer></div>
  </main><nav class="mobile-nav" aria-label="Navigation principale"><button data-action="home">◫ <span>Mes défis</span></button><button data-action="new">＋ <span>Créer</span></button></nav></div>`;
}

function home() {
  const today = localDate();
  const completed = challenges.reduce((sum, item) => sum + Object.values(item.statuses).filter(s => s === 'done').length, 0);
  const cards = challenges.map(c => {
    const done = Object.values(c.statuses).filter(s => s === 'done').length;
    const state = challengeToday(c, today), streak = currentStreak(c, today);
    const labels = {todo:'À FAIRE AUJOURD’HUI', done:'FAIT AUJOURD’HUI', missed:'NON FAIT AUJOURD’HUI', ended:'TERMINÉ', upcoming:'À VENIR'};
    return `<button class="challenge-card" data-action="open" data-id="${escape(c.id)}"><div class="card-top"><span class="badge status-${state}">${labels[state]}</span><span class="arrow">↗</span></div>
      <h3>${escape(c.name)}</h3><p>${c.items.length} exercice${c.items.length > 1 ? 's' : ''} · ${c.duration} jours</p>
      <div class="streak" aria-label="Série actuelle : ${streak} jour${streak > 1 ? 's' : ''} consécutif${streak > 1 ? 's' : ''}">🔥 <strong>${streak}</strong> jour${streak > 1 ? 's' : ''} de suite</div>
      <div class="mini-images">${c.items.map(item => image(exerciseById(item.id), true)).join('')}</div>
      <div class="progress-label"><span>Progression</span><strong>${done} / ${c.duration} séances</strong></div><div class="progress"><i style="width:${done / c.duration * 100}%"></i></div>
      <div class="card-foot">Commencé le ${shortDate(c.start)} <span>Voir le défi →</span></div></button>`;
  }).join('');
  return `<div class="eyebrow"><span></span> TON TABLEAU DE BORD</div><div class="heading-row"><div><h1>Chaque jour<br><em>compte.</em></h1><p class="lead">Un objectif, un peu de régularité, et beaucoup de fierté.</p></div><div class="hero-mark">✳</div></div>
    <div class="stats"><div><span>TES DÉFIS</span><strong>${String(challenges.length).padStart(2,'0')}</strong><small>objectifs créés</small></div><div><span>SÉANCES VALIDÉES</span><strong>${String(completed).padStart(2,'0')}</strong><small>jours dont tu peux être fier</small></div><div class="stats-message"><span>LA RÈGLE DU JEU</span><strong>1 jour à la fois <span>↗</span></strong><small>La régularité avant la perfection.</small></div></div>
    <div class="section-head"><div><div class="eyebrow">01 / TES OBJECTIFS</div><h2>Mes défis <span>${challenges.length}</span></h2></div><button class="button primary" data-action="new">＋ Créer un défi</button></div>
    ${cards ? `<div class="cards">${cards}<button class="add-card" data-action="new"><span>＋</span><strong>Un nouvel objectif ?</strong><small>Crée ton prochain défi</small></button></div>` : `<div class="empty"><div class="empty-icon">✳</div><h3>Ton premier défi t’attend.</h3><p>Choisis tes exercices, fixe ton rythme et lance-toi.</p><button class="button primary" data-action="new">＋ Créer mon premier défi</button></div>`}`;
}

function image(exercise, mini = false) {
  const src = exercise?.images?.[0];
  return src ? `<img class="${mini ? 'mini-img' : 'exercise-img'}" src="${escape(src)}" alt="" loading="lazy">` : `<span class="image-fallback">↗</span>`;
}

function newPage() {
  const results = sortExercises(exercises.filter(e => matchesExercise(e, draft) && (!draft.onlyFavorites || favorites.includes(e.id))), draft.sort);
  const shown = results.slice(0, draft.limit);
  const filterGroup = (legend, name, options, help) => `<fieldset class="exercise-filters"><legend>${legend}</legend><div class="filter-options">${options.map(([value, label]) => `<label><input type="checkbox" data-filter="${name}" value="${escape(value)}" ${draft[name].includes(value) ? 'checked' : ''}> ${escape(label)}</label>`).join('')}</div><small>${help}</small></fieldset>`;
  return `<button class="back" data-action="home">← Retour à mes défis</button><div class="eyebrow"><span></span> UN NOUVEL OBJECTIF</div><h1>Crée ton <em>défi.</em></h1><p class="lead">À toi de définir les règles. On s’occupe du reste.</p>
    <form id="create-form"><div class="builder"><section class="panel"><div class="panel-title"><span class="step">01</span><div><h2>Ton programme</h2><p>Choisis entre 1 et 4 exercices.</p></div><span class="count">${draft.exercises.length} / 4</span></div>
    <label class="search-wrap"><span>⌕</span><input id="search" name="search" placeholder="Rechercher en français ou en anglais..." aria-label="Rechercher un exercice ou un muscle" value="${escape(draft.search)}" autocomplete="off"></label>
    <details class="filter-panel"><summary>Filtres des exercices</summary>
    ${filterGroup('Parties du corps', 'bodyParts', BODY_PART_FILTERS.map(({id,label}) => [id,label]), 'Sans sélection : toutes les parties du corps.')}
    ${filterGroup('Type d’exercice', 'types', EXERCISE_TYPES, 'Sans sélection : tous les types d’exercice.')}
    ${filterGroup('Matériel disponible', 'equipmentGroups', EQUIPMENT_FILTERS, 'Sans sélection : exercices sans matériel. Le tapis est facultatif. Machines regroupe les autres équipements.')}
    <label class="favorite-filter"><input type="checkbox" data-filter="onlyFavorites" ${draft.onlyFavorites ? 'checked' : ''}> Mes favoris uniquement</label>
    <label class="sort-filter">Trier par <select data-filter="sort"><option value="popular" ${draft.sort === 'popular' ? 'selected' : ''}>Exercices populaires</option><option value="name" ${draft.sort === 'name' ? 'selected' : ''}>Nom</option></select></label></details>
    <div class="selected">${draft.exercises.map(id => { const e = exerciseById(id); return `<button type="button" class="chip" data-action="toggle-exercise" data-id="${escape(id)}">${escape(e.name)} <span>×</span></button>`; }).join('')}</div>
    <div class="results-note">${results.length} exercice${results.length > 1 ? 's' : ''} disponible${results.length > 1 ? 's' : ''}${draft.sort === 'popular' ? ' · Les incontournables sont affichés en premier' : ''}</div>
    <div class="exercise-list">${shown.map(e => `<div class="exercise-row"><button type="button" class="exercise-option ${draft.exercises.includes(e.id) ? 'selected-option' : ''}" data-action="toggle-exercise" data-id="${escape(e.id)}" aria-pressed="${draft.exercises.includes(e.id)}">${image(e)}<span class="exercise-text"><strong>${escape(e.name)}</strong><small>${escape(e.category)} · ${escape(e.equipmentDetail)}${isPopular(e) ? ' · Incontournable' : ''}</small></span><span class="select-icon">${draft.exercises.includes(e.id) ? '✓' : '+'}</span></button><button type="button" class="favorite-button ${favorites.includes(e.id) ? 'is-favorite' : ''}" data-action="favorite" data-id="${escape(e.id)}" aria-label="${favorites.includes(e.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${escape(e.name)}" aria-pressed="${favorites.includes(e.id)}">${favorites.includes(e.id) ? '♥' : '♡'}</button></div>`).join('') || '<p class="no-results">Aucun exercice ne correspond à ces filtres.</p>'}</div>${results.length > shown.length ? `<button type="button" class="more-exercises" data-action="more">Afficher plus (${shown.length} / ${results.length})</button>` : ''}</section>
    <section class="panel settings"><div class="panel-title"><span class="step">02</span><div><h2>Ton rythme</h2><p>Un défi qui te ressemble.</p></div></div>
    ${rhythmFields(draft)}
    ${error ? `<div class="notice" role="alert">${escape(error)}</div>` : ''}<button type="submit" class="button primary wide">C’est parti <span>↗</span></button><p class="help center">Adapte le défi à tes capacités.</p></section>${previewCalendar()}</div></form>`;
}

function rhythmFields(form, {minDuration = 1, rangeNote = 'Une valeur est tirée chaque jour pour chaque exercice, avant application de la progression.', totalNote = 'Total pour tous les exercices sur toute la durée du défi.'} = {}) {
  const reps = form.progressionType === 'reps';
  return `<label>Nom du défi<input name="name" maxlength="60" required value="${escape(form.name)}"></label>
    ${page === 'new' ? `<label>Date de début<input name="start" type="date" max="${localDate()}" required value="${escape(form.start)}"></label><div class="start-chips" role="group" aria-label="Commencer plus tôt">${[[0, 'Aujourd’hui'], [1, 'Hier'], [3, 'Il y a 3 jours'], [7, 'Il y a 7 jours']].map(([days, label]) => `<button type="button" class="start-chip${form.start === addDays(localDate(), -days) ? ' active' : ''}" data-action="start-ago" data-days="${days}">${label}</button>`).join('')}</div><p class="help">Par défaut le défi commence aujourd’hui. Tu peux choisir un jour passé si tu as déjà commencé.</p>` : ''}
    <label>Durée du défi <span class="hint">${minDuration} à 365 jours</span><div class="input-unit"><input name="duration" type="number" min="${minDuration}" max="365" required value="${escape(form.duration)}"><span>jours</span></div></label>
    <div><label>Fourchette de répétitions <span class="hint">par exercice</span></label><div class="range-inputs"><label>Minimum<input name="min" type="number" min="1" max="1000" required value="${escape(form.min)}"></label><span>—</span><label>Maximum<input name="max" type="number" min="1" max="1000" required value="${escape(form.max)}"></label></div><p class="help">${rangeNote}</p></div>
    <fieldset class="progression"><legend>Progression quotidienne <span class="hint">facultatif</span></legend>
    <div class="segmented"><label><input type="radio" name="progressionType" value="percent" ${reps ? '' : 'checked'}><span class="progression-choice"><strong>%</strong><span>Pourcentage<small>Progression composée</small></span></span></label><label><input type="radio" name="progressionType" value="reps" ${reps ? 'checked' : ''}><span class="progression-choice"><strong>＋</strong><span>Répétitions<small>Ajout fixe par jour</small></span></span></label></div>
    <div class="input-unit"><input name="progressionValue" aria-label="Valeur de la progression quotidienne" type="number" min="0" max="${reps ? 100 : 20}" step="any" required value="${escape(form.progressionValue)}"><span>${reps ? 'rép. / jour' : '% / jour'}</span></div>
    <p class="help">${reps ? 'La fourchette augmente chaque jour de ce nombre de répétitions.' : 'La fourchette augmente chaque jour de ce pourcentage, puis les répétitions sont arrondies.'} Elles peuvent dépasser le maximum initial. Mets 0 pour garder la même fourchette.</p></fieldset>
    <label>Total de répétitions <span class="hint">facultatif</span><div class="input-unit"><input name="total" type="number" min="1" step="1" value="${escape(form.total)}"><span>répétitions</span></div></label><p class="help">${totalNote} Le programme généré atteint cet objectif dans la fourchette et sa progression. Les ajustements manuels modifient ensuite le total.</p>`;
}

function editPage(c) {
  const settings = editSettings, minDuration = Math.max(1, settings.from);
  const kept = settings.from > 0 ? `Les ${settings.from} premier${settings.from > 1 ? 's' : ''} jour${settings.from > 1 ? 's' : ''} sont conservés.` : 'Aucune séance n’est encore passée : tout le programme peut être recalculé.';
  return `<button class="back" data-action="open" data-id="${escape(c.id)}">← Retour au défi</button><div class="eyebrow"><span></span> MODIFIER TON DÉFI</div><h1>Ajuste ton <em>rythme.</em></h1><p class="lead">Les changements s’appliquent à partir du ${dateLabel(addDays(c.start, settings.from))} (jour ${settings.from + 1}). ${kept}</p>
    <form id="edit-form"><div class="builder"><section class="panel"><div class="panel-title"><span class="step">01</span><div><h2>Ton programme</h2><p>Les exercices ne peuvent pas être modifiés.</p></div><span class="count">${c.items.length}</span></div>
    <div class="session-list">${c.items.map(item => { const e = exerciseById(item.id); return `<div class="session-exercise">${image(e)}<div><strong>${escape(e?.name || item.id)}</strong><small>${escape(e?.category || '')} ${e?.equipmentDetail ? '· ' + escape(e.equipmentDetail) : ''}</small></div></div>`; }).join('')}</div></section>
    <section class="panel settings"><div class="panel-title"><span class="step">02</span><div><h2>Ton rythme</h2><p>Valable pour les séances à venir.</p></div></div>
    ${rhythmFields(editDraft, {minDuration, rangeNote: `Fourchette du jour ${settings.from + 1}, avant progression.${settings.rangePending ? ' La dernière fourchette enregistrée commence plus tard : ses valeurs sont reprises sans progression inverse.' : ''}${settings.estimated ? ' La fourchette d’origine n’était pas enregistrée : elle est estimée à partir de ton programme.' : ''}`, totalNote: 'Total pour tous les exercices sur toute la durée du défi, séances conservées comprises.'})}
    ${error ? `<div class="notice" role="alert">${escape(error)}</div>` : ''}<button type="submit" class="button primary wide">Enregistrer les modifications <span>↗</span></button><p class="help center">Les séances passées et les bilans déjà renseignés ne changent pas.</p></section>${previewCalendar()}</div></form>`;
}

function detail(c) {
  const today = localDate(), index = dayIndex(c.start, selectedDate), end = addDays(c.start, c.duration - 1);
  const dailyTotals = Array.from({length:c.duration}, (_, day) => c.items.reduce((sum, item) => sum + plannedRepetitions(c, item, day), 0));
  const challengeTotal = dailyTotals.reduce((sum, count) => sum + count, 0).toLocaleString('fr-FR');
  const done = Object.values(c.statuses).filter(s => s === 'done').length;
  const status = c.statuses[selectedDate], future = selectedDate > today;
  const first = `${month}-01`, date = new Date(`${first}T12:00:00`), offset = (date.getDay() + 6) % 7;
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const monthLabel = new Intl.DateTimeFormat('fr-FR', {month:'long',year:'numeric'}).format(date);
  let grid = '<span></span>'.repeat(offset);
  for (let d = 1; d <= days; d++) {
    const value = `${month}-${String(d).padStart(2,'0')}`;
    const inChallenge = value >= c.start && value <= end;
    const total = inChallenge ? dailyTotals[dayIndex(c.start, value)] : null;
    grid += `<button class="calendar-day ${value === selectedDate ? 'chosen' : ''} ${value === today ? 'today' : ''} ${c.statuses[value] || ''}" ${inChallenge ? `data-action="select-day" data-date="${value}"` : 'disabled'} aria-label="${dateLabel(value)}${inChallenge ? `, ${total} répétitions au total` : ''}${c.statuses[value] === 'done' ? ', séance faite' : c.statuses[value] === 'missed' ? ', séance non faite' : ''}"><span class="calendar-date">${d}</span>${inChallenge ? `<span class="calendar-reps ${total >= 10000 ? 'five-digits' : total >= 1000 ? 'four-digits' : ''}"><strong>${total}</strong><small>rép.</small></span>` : ''}${c.statuses[value] ? '<i></i>' : ''}</button>`;
  }
  const sessionExercises = c.items.map(item => {
    const e = exerciseById(item.id);
    return `<div class="session-exercise">${image(e)}<div><strong>${escape(e?.name || item.id)}</strong><small>${escape(e?.category || '')} ${e?.equipmentDetail ? '· ' + escape(e.equipmentDetail) : ''}</small></div><label class="rep-input"><span>Répétitions</span><input type="number" name="repetitions" min="1" max="10000" step="1" required value="${plannedRepetitions(c, item, index)}" aria-label="Répétitions : ${escape(e?.name || item.id)}"></label></div>`;
  }).join('');
  return `<button class="back" data-action="home">← Retour à mes défis</button><div class="detail-heading"><div><div class="eyebrow"><span></span> TON DÉFI</div><h1>${escape(c.name)}<em>.</em></h1><p class="lead">Du ${dateLabel(c.start)} au ${dateLabel(end)} · ${c.items.length} exercice${c.items.length > 1 ? 's' : ''}</p></div><div class="heading-actions"><button class="detail-action share-action" data-action="share" aria-expanded="${shareMenuOpen}" aria-controls="share-options"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>Partager</button>${challengeToday(c, today) === 'ended' ? '' : '<button class="detail-action" data-action="edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>Modifier le défi</button>'}<button class="detail-action danger" data-action="delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Supprimer le défi</button></div></div><div id="share-options" class="share-options" ${shareMenuOpen ? '' : 'hidden'}><span>Partager ce défi</span><button class="button outline" data-action="share-copy">Copier le lien</button><button class="button outline" data-action="share-message">Envoyer par message</button>${today >= c.start && today <= end ? '<span>Rappeler la séance du jour</span><button class="button outline" data-action="reminder-copy">Copier le rappel</button><button class="button outline" data-action="reminder-message">Envoyer le rappel</button>' : ''}</div>${shareFeedback ? `<p class="share-feedback" role="status">${escape(shareFeedback)}</p>` : ''}
    <div class="detail-summary"><div><span>SÉANCES VALIDÉES</span><strong>${done} <small>/ ${c.duration}</small></strong></div><div class="summary-progress"><div class="progress-label"><span>Ta progression</span><strong>${Math.round(done / c.duration * 100)} %</strong></div><div class="progress"><i style="width:${done / c.duration * 100}%"></i></div></div><div class="detail-streak">🔥 <strong>${currentStreak(c, today)}</strong> jour${currentStreak(c, today) > 1 ? 's' : ''} de suite</div></div>
    <div class="detail-grid"><section class="panel calendar"><div class="panel-title"><span class="step">01</span><div><h2>Ton calendrier</h2><p>${challengeTotal} répétitions prévues au total · nombre par jour sous la date</p></div></div><div class="month-nav"><button data-action="previous-month" aria-label="Mois précédent">←</button><strong>${escape(monthLabel)}</strong><button data-action="next-month" aria-label="Mois suivant">→</button></div><div class="calendar-grid weekdays">${['L','M','M','J','V','S','D'].map(d => `<span>${d}</span>`).join('')}</div><div class="calendar-grid">${grid}</div><div class="legend"><span><i class="legend-done"></i> Faite</span><span><i class="legend-missed"></i> Non faite</span><span><i class="legend-today"></i> Aujourd’hui</span></div><button class="button outline add-past" data-action="add-past">＋ Ajouter des jours précédents</button>${addingPastDays ? `<form id="past-form" class="past-form"><label>Nouvelle date de début<input type="date" name="start" max="${addDays(c.start, -1)}" required value="${addDays(c.start, -1)}"></label><p class="help">Les jours ajoutés reprennent les répétitions du premier jour. Les séances et bilans existants restent aux mêmes dates.</p><button class="button primary" type="submit">Ajouter ces jours</button></form>` : ''}</section>
    <section class="panel session"><div class="panel-title"><span class="step">02</span><div><h2>Ta séance</h2><p>${dateLabel(selectedDate)} · Jour ${index + 1} / ${c.duration}</p></div></div>${detailError ? `<div class="notice" role="alert">${escape(detailError)}</div>` : ''}<form id="repetitions-form"><div class="session-list">${sessionExercises}</div><button class="button outline save-reps" type="submit">Enregistrer les répétitions</button><p class="help">Modifier une séance change le total prévu, sans modifier son bilan.</p></form><div class="session-status"><span>TON BILAN</span><strong>${future ? 'Cette séance est à venir.' : status === 'done' ? 'Séance validée, bravo !' : status === 'missed' ? 'Séance indiquée comme non faite.' : 'As-tu fait ta séance ?'}</strong></div>${future ? '<p class="help">Tu pourras renseigner cette séance à partir de sa date.</p>' : `<div class="status-actions"><button class="button ${status === 'done' ? 'primary' : 'outline'}" data-action="status" data-status="done">✓ Faite</button><button class="button ${status === 'missed' ? 'selected-missed' : 'outline'}" data-action="status" data-status="missed">× Non faite</button></div>${status ? '<button class="clear-status" data-action="clear-status">Effacer le bilan</button>' : ''}`}</section></div>`;
}

function render() {
  const active = challenges.find(c => c.id === activeId);
  const filtersOpen = document.querySelector('.filter-panel')?.open;
  const listScroll = document.querySelector('.exercise-list')?.scrollTop || 0;
  app.innerHTML = shell(pendingShare ? sharePage(pendingShare) : page === 'new' ? newPage() : page === 'edit' && active ? editPage(active) : page === 'detail' && active ? detail(active) : home());
  if (pendingShare) return;
  if (filtersOpen && page === 'new') document.querySelector('.filter-panel').open = true;
  if (page === 'new') document.querySelector('.exercise-list').scrollTop = listScroll;
  if (page === 'new' || page === 'edit') updatePreview();
}

function openChallenge(c) {
  activeId = c.id;
  const today = localDate(), end = addDays(c.start, c.duration - 1);
  selectedDate = today < c.start ? c.start : today > end ? end : today;
  month = selectedDate.slice(0, 7);
  page = 'detail';
  shareFeedback = '';
  shareMenuOpen = false;
  addingPastDays = false;
  detailError = '';
}

function prepareSharedChallenge() {
  if (!pendingShare) return;
  const reminder = pendingShare.reminder;
  if (reminder) {
    const existing = findSharedChallenge(challenges, pendingShare);
    if (existing) {
      if (!existing.shareId && pendingShare.shareId && !storageBlocked) {
        existing.shareId = pendingShare.shareId;
        save();
      }
      pendingShare = null;
      clearSharedChallenge();
      openChallenge(existing);
      const state = challengeToday(existing);
      shareFeedback = state === 'ended' ? 'Rappel reçu : ton défi est terminé, aucune séance n’est prévue aujourd’hui.'
        : state === 'upcoming' ? 'Rappel reçu : ton défi n’a pas encore commencé.'
        : 'Rappel reçu : voici ta séance du jour dans ton défi enregistré.';
      return;
    }
  }
  const today = localDate();
  shareStart = reminder ? reminder.start : today;
  const end = addDays(shareStart, pendingShare.duration - 1);
  shareDate = today < shareStart ? shareStart : today > end ? end : today;
  shareMonth = shareDate.slice(0, 7);
}

function copyShareLink(url, reminder = false) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      shareFeedback = `Lien ${reminder ? 'de rappel' : 'du défi'} copié. Tu peux l’envoyer à ton ami.`;
      render();
    }).catch(() => window.prompt('La copie automatique a échoué. Copie ce lien :', url));
  } else {
    window.prompt('Copie ce lien pour le partager :', url);
  }
}

app.addEventListener('input', event => {
  if (!['new', 'edit'].includes(page) || !event.target.name) return;
  const form = page === 'edit' ? editDraft : draft;
  form[event.target.name] = event.target.value;
  if (event.target.name === 'progressionType') {
    render();
    document.querySelector('[name="progressionType"]:checked')?.focus();
    return;
  }
  if (page === 'new' && event.target.name === 'search') {
    draft.limit = 60;
    const pos = event.target.selectionStart;
    render();
    const search = document.querySelector('#search');
    search.focus();
    search.setSelectionRange(pos, pos);
  } else {
    updatePreview();
  }
});

app.addEventListener('change', event => {
  if (['new', 'edit'].includes(page) && event.target.dataset.previewReps) {
    if (!event.target.reportValidity()) return;
    const id = event.target.dataset.previewReps;
    previewOverrides[previewDate] = {...previewOverrides[previewDate], [id]:Number(event.target.value)};
    updatePreviewTotals();
    return;
  }
  const filter = event.target.dataset.filter;
  if (page !== 'new' || !filter) return;
  if (filter === 'sort') draft.sort = event.target.value;
  else if (filter === 'onlyFavorites') draft.onlyFavorites = event.target.checked;
  else draft[filter] = event.target.checked ? [...draft[filter], event.target.value] : draft[filter].filter(value => value !== event.target.value);
  draft.limit = 60;
  render();
  const selector = `[data-filter="${filter}"]${event.target.type === 'checkbox' && filter !== 'onlyFavorites' ? `[value="${CSS.escape(event.target.value)}"]` : ''}`;
  document.querySelector(selector)?.focus();
});

app.addEventListener('submit', event => {
  if (event.target.id === 'repetitions-form' || event.target.id === 'past-form') {
    event.preventDefault();
    if (storageBlocked) { render(); return; }
    const index = challenges.findIndex(item => item.id === activeId), c = challenges[index];
    const result = event.target.id === 'past-form'
      ? prependChallengeDays(c, event.target.elements.start.value)
      : setDailyRepetitions(c, selectedDate, [...event.target.querySelectorAll('[name="repetitions"]')].map(input => numberOf(input.value)));
    detailError = result.error || '';
    if (!detailError) {
      challenges[index] = result.challenge;
      save();
      if (event.target.id === 'past-form') {
        selectedDate = result.challenge.start;
        month = selectedDate.slice(0, 7);
        addingPastDays = false;
      }
    }
    render();
    return;
  }
  if (event.target.id === 'edit-form') {
    event.preventDefault();
    if (storageBlocked) { render(); return; }
    const index = challenges.findIndex(item => item.id === activeId);
    const result = previewCandidate();
    error = result.error || '';
    if (error) { render(); return; }
    challenges[index] = result.challenge;
    save();
    openChallenge(result.challenge);
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (event.target.id !== 'create-form') return;
  event.preventDefault();
  if (storageBlocked) { render(); return; }
  const result = previewCandidate();
  error = result.error || '';
  if (error) { render(); return; }
  const challenge = {...result.challenge, id:crypto.randomUUID()};
  challenges.unshift(challenge);
  save();
  openChallenge(challenge);
  draft = defaultDraft();
  render();
  window.scrollTo(0, 0);
});

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action, c = challenges.find(item => item.id === activeId);
  if (action === 'start-ago' && page === 'new') {
    draft.start = addDays(localDate(), -Number(button.dataset.days));
    resetPreview(localDate());
    render();
    return;
  }
  if (action === 'share' && c) {
    shareMenuOpen = !shareMenuOpen;
    shareFeedback = '';
    render();
    document.querySelector(`[data-action="${shareMenuOpen ? 'share-copy' : 'share'}"]`)?.focus();
    return;
  }
  if (['share-copy', 'share-message', 'reminder-copy', 'reminder-message'].includes(action) && c) {
    const reminder = action.startsWith('reminder-'), today = localDate();
    const todayIndex = dayIndex(c.start, today);
    if (reminder && (todayIndex < 0 || todayIndex >= c.duration)) {
      shareFeedback = 'Aucune séance n’est prévue aujourd’hui pour ce défi.';
      render();
      return;
    }
    const url = new URL(window.location.href);
    const encoded = encodeSharedChallenge(c, reminder ? {reminderDate:today} : {});
    if (!decodeSharedChallenge(encoded)) {
      shareFeedback = 'Impossible de partager ce défi : ses paramètres ou son programme sont invalides.';
      render();
      return;
    }
    url.hash = `challenge=${encoded}`;
    const text = reminder
      ? `Rappel pour le ${dateLabel(today)} : séance du défi « ${c.name} » — ${c.items.map(item => `${exerciseById(item.id)?.name || item.id} : ${plannedRepetitions(c, item, todayIndex)} répétitions`).join(', ')}.`
      : `Rejoins mon défi « ${c.name} » ! ${c.items.map(item => exerciseById(item.id)?.name || item.id).join(', ')} pendant ${c.duration} jours.`;
    shareFeedback = '';
    if (action.endsWith('-copy')) {
      copyShareLink(url.href, reminder);
    } else if (navigator.share) {
      navigator.share({title:`Défi : ${c.name}`, text, url:url.href}).then(() => {
        shareFeedback = 'Menu de partage fermé.';
        render();
      }).catch(error => {
        if (error.name !== 'AbortError') {
          shareFeedback = 'Impossible d’ouvrir le partage. Tu peux copier le lien et l’envoyer par message.';
          render();
        }
      });
    } else {
      window.location.href = `sms:?body=${encodeURIComponent(`${text}\n${url.href}`)}`;
    }
    return;
  }
  if (action === 'dismiss-invalid-share') {
    invalidShare = false;
    clearSharedChallenge();
    render();
    return;
  }
  if (pendingShare && (action === 'share-select-day' || action === 'share-previous-month' || action === 'share-next-month')) {
    if (action === 'share-select-day') shareDate = button.dataset.date;
    else {
      const date = new Date(`${shareMonth}-01T12:00:00`);
      date.setMonth(date.getMonth() + (action === 'share-next-month' ? 1 : -1));
      shareMonth = localDate(date).slice(0, 7);
    }
    render();
    const selector = action === 'share-select-day' ? `[data-action="${action}"][data-date="${shareDate}"]` : `[data-action="${action}"]`;
    document.querySelector(selector)?.focus();
    return;
  }
  if (action === 'accept-share' && pendingShare && !storageBlocked) {
    const {reminder, ...shared} = pendingShare;
    const challenge = {...shared, id:crypto.randomUUID(), start:shareStart, statuses:{}};
    challenges.unshift(challenge);
    save();
    pendingShare = null;
    clearSharedChallenge();
    openChallenge(challenge);
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (action === 'cancel-share' && pendingShare) {
    pendingShare = null;
    clearSharedChallenge();
    render();
    return;
  }
  if (storageBlocked && ['status', 'clear-status', 'delete', 'add-past'].includes(action)) { render(); return; }
  if (action === 'home') page = 'home';
  if (action === 'new') { page = 'new'; draft = defaultDraft(); resetPreview(localDate()); error = ''; }
  if (action === 'edit' && c && challengeToday(c, localDate()) !== 'ended') {
    editSettings = currentSettings(c);
    editDraft = {name:c.name, duration:String(editSettings.duration), min:String(editSettings.min), max:String(editSettings.max), progressionType:editSettings.progression.type, progressionValue:String(editSettings.progression.value), total:editSettings.total == null ? '' : String(editSettings.total)};
    resetPreview(localDate() < c.start ? c.start : localDate());
    page = 'edit'; error = '';
  }
  if (action === 'open') openChallenge(challenges.find(item => item.id === button.dataset.id));
  if (action === 'more') draft.limit += 60;
  if (action === 'favorite') {
    if (!favoritesBlocked) {
      const next = favorites.includes(button.dataset.id) ? favorites.filter(id => id !== button.dataset.id) : [...favorites, button.dataset.id];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
        favorites = next;
      } catch {
        storageError = 'Impossible d’enregistrer les favoris. Vérifie le stockage de ton navigateur.';
      }
    }
  }
  if (action === 'toggle-exercise') {
    const id = button.dataset.id;
    if (draft.exercises.includes(id)) draft.exercises = draft.exercises.filter(item => item !== id);
    else if (draft.exercises.length < 4) draft.exercises.push(id);
    else error = 'Tu peux choisir jusqu’à 4 exercices.';
    if (draft.exercises.length < 4) error = '';
  }
  if (action === 'select-day') selectedDate = button.dataset.date;
  if (action === 'add-past') { addingPastDays = !addingPastDays; detailError = ''; }
  if (action === 'preview-select') {
    previewDate = button.dataset.date;
    updatePreview();
    document.querySelector(`[data-action="preview-select"][data-date="${previewDate}"]`)?.focus();
    return;
  }
  if (action === 'preview-previous' || action === 'preview-next') {
    const date = new Date(`${previewMonth}-01T12:00:00`);
    date.setMonth(date.getMonth() + (action === 'preview-next' ? 1 : -1));
    previewMonth = localDate(date).slice(0, 7);
    updatePreview();
    document.querySelector(`[data-action="${action}"]`)?.focus();
    return;
  }
  if (action === 'previous-month' || action === 'next-month') {
    const date = new Date(`${month}-01T12:00:00`);
    date.setMonth(date.getMonth() + (action === 'next-month' ? 1 : -1));
    const next = localDate(date).slice(0, 7);
    if (next >= c.start.slice(0, 7) && next <= addDays(c.start, c.duration - 1).slice(0, 7)) month = next;
  }
  if (action === 'status' && selectedDate <= localDate()) { c.statuses[selectedDate] = button.dataset.status; save(); }
  if (action === 'clear-status' && selectedDate <= localDate()) { delete c.statuses[selectedDate]; save(); }
  if (action === 'delete' && confirm('Supprimer ce défi et tout son historique ?')) { challenges = challenges.filter(item => item.id !== c.id); save(); page = 'home'; }
  render();
  if (['home','new','open','edit'].includes(action)) window.scrollTo(0, 0);
});

let renderedDate = localDate();
function refreshDate() {
  const today = localDate();
  if (today !== renderedDate) {
    renderedDate = today;
    if (pendingShare) {
      prepareSharedChallenge();
    }
    render();
  }
}
window.addEventListener('hashchange', () => {
  if (!window.location.hash.startsWith('#challenge=')) return;
  pendingShare = readSharedChallenge();
  invalidShare = !pendingShare;
  prepareSharedChallenge();
  render();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshDate();
});
setInterval(refreshDate, 60000);

prepareSharedChallenge();
render();
