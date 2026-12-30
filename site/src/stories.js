// Every story on the landing page, in order. A story with `paths` can be read; the rest are
// shown as coming soon. The lettering on each poster is part of its picture
// (assets/posters, exported from Figma), so a new title needs a new picture too.
export const stories = [
  {
    id: 'salmon',
    ga: 'An Bradán Feasa',
    en: 'The Salmon of Knowledge',
    tagline: 'One taste is all it takes',
    paths: { en: '/salmon-of-knowledge', ga: '/an-bradan-feasa' }, // the address sets the language
  },
  { id: 'lir', ga: 'Clann Lir', en: 'The Children of Lir', tagline: 'Nine hundred years on the water' },
  { id: 'tir', ga: 'Tír na nÓg', en: 'The Land of Youth', tagline: 'Whatever you do, stay on the horse' },
  { id: 'deirdre', ga: 'Deirdre an Bhróin', en: 'Deirdre of the Sorrows', tagline: 'The trouble was foretold' },
  { id: 'setanta', ga: 'Setanta', en: 'The boy who became Cú Chulainn', tagline: 'He was late for dinner' },
  { id: 'tain', ga: 'Táin Bó Cúailnge', en: 'The Cattle Raid of Cooley', tagline: 'All this over a bull' },
  { id: 'balor', ga: 'Súil Bhalair', en: 'The Eye of Balor', tagline: 'Do not look up' },
];

export const salmonPaths = stories[0].paths;

// 'en' or 'ga' at one of a story's own addresses, otherwise null
export function pathLang(pathname) {
  const p = pathname.replace(/(\.html|\/)$/, '');
  for (const { paths } of stories) for (const lang in paths) if (paths[lang] === p) return lang;
  return null;
}
