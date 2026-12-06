import { equipmentFilterFor } from './equipment-audit.js';

export const BODY_PART_FILTERS = [
  {id:'back', label:'Dos', categories:['Dos'], muscles:['Dos','Grand dorsal','Haut du dos','Trapèzes']},
  {id:'abs', label:'Abdos', categories:['Abdominaux'], muscles:['Abdominaux']},
  {id:'glutes', label:'Fessiers', categories:[], muscles:['Fessiers']},
  {id:'calves', label:'Mollets', categories:[], muscles:['Mollets']},
  {id:'thighs', label:'Cuisses', categories:['Jambes'], muscles:['Jambes','Quadriceps','Ischio-jambiers','Abducteurs','Adducteurs','Fléchisseurs de hanche']},
  {id:'arms', label:'Bras', categories:['Bras','Avant-bras'], muscles:['Bras','Avant-bras','Biceps','Triceps']},
  {id:'shoulders', label:'Épaules', categories:['Épaules'], muscles:['Épaules']},
  {id:'chest', label:'Pecs', categories:['Pectoraux'], muscles:['Pectoraux']}
];

export const EXERCISE_TYPES = [['strength','Renforcement'], ['stretching','Étirement'], ['mobility','Mobilité']];

const frenchNames = [
  [/\bpush[ -]?ups?\b/i, 'pompe pompes'], [/\b(pull[ -]?ups?|chin[ -]?ups?)\b/i, 'traction tractions'],
  [/\bsquats?\b/i, 'squat flexion jambes'], [/\blunges?\b/i, 'fente fentes'],
  [/\bdeadlifts?\b/i, 'souleve de terre'], [/\bbench press\b/i, 'developpe couche'],
  [/\b(shoulder|overhead) press\b/i, 'developpe epaules militaire'],
  [/\brows?\b/i, 'tirage rowing'], [/\bplanks?\b/i, 'planche gainage'],
  [/\bcrunch(es)?\b/i, 'abdos abdominaux crunch'], [/\b(sit[ -]?ups?)\b/i, 'abdos releve buste'],
  [/\b(glute bridge|hip thrust)\b/i, 'pont fessier releve bassin'],
  [/\bcalf raises?\b/i, 'extension mollets'], [/\b(dips?)\b/i, 'dips repulsions'],
  [/\b(burpees?)\b/i, 'burpee'], [/\b(curls?)\b/i, 'flexion curl'],
  [/\b(fly|flyes|flies)\b/i, 'ecarte'], [/\b(leg raises?)\b/i, 'releve jambes'],
  [/\b(jumping jacks?)\b/i, 'saut etoile'], [/\b(mountain climbers?)\b/i, 'grimpeur'],
  [/\b(stretch|stretching)\b/i, 'etirement'], [/\b(press)\b/i, 'developpe'],
  [/\b(dumbbell)\b/i, 'haltere halteres'], [/\b(barbell)\b/i, 'barre'],
  [/\b(biceps)\b/i, 'biceps'], [/\b(triceps)\b/i, 'triceps']
];

const normalize = text => text.toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

export function matchesExercise(exercise, {search = '', bodyParts = [], equipmentGroups = [], types = []} = {}) {
  const aliases = frenchNames.filter(([pattern]) => pattern.test(exercise.name)).map(([, words]) => words).join(' ');
  const text = normalize(`${exercise.name} ${exercise.category} ${exercise.muscles.join(' ')} ${exercise.equipmentDetail} ${exercise.mobility ? 'étirements mobilité' : ''} ${aliases}`);
  const terms = normalize(search).split(' ').filter(Boolean);
  return terms.every(term => text.includes(term)) &&
    (!bodyParts.length || bodyParts.some(id => {
      const part = BODY_PART_FILTERS.find(filter => filter.id === id);
      return part && (part.categories.includes(exercise.category) || exercise.muscles.some(muscle => part.muscles.includes(muscle)));
    })) &&
    (!types.length || types.some(type => exercise.types.includes(type))) &&
    exercise.equipmentGroups.every(group => group === 'none' || group === 'mat' || equipmentGroups.includes(equipmentFilterFor(group)));
}

const popular = ['bodyweight-squat','push-up','lunge','bodyweight-reverse-lunge','burpees','jumping-jacks','mountain-climbers','crunches','sit-ups','glute-bridge','bicycle-crunch','high-knees','jump-squat'];
const popularRank = new Map(popular.map((id, index) => [`repdb:${id}`, index]));

export function sortExercises(exercises, sort = 'popular') {
  return [...exercises].sort((a, b) => (sort === 'popular' ? (popularRank.get(a.id) ?? popular.length) - (popularRank.get(b.id) ?? popular.length) : 0) || a.name.localeCompare(b.name, 'fr'));
}

export function isPopular(exercise) {
  return popularRank.has(exercise.id);
}
