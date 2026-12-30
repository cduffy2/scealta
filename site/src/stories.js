// Every story on the landing page, in order. A story with `paths` can be read; the rest are
// shown as coming soon. The lettering on each tea towel is part of its picture
// (assets/towels, exported from Figma), so a new title needs new pictures too.
//   inks: the three dots printed on the hem    page, ink: the page's colours while it's in focus
//   patchAt: where the "Coming soon" patch is sewn (across, down), if the usual place would hide the lettering
export const stories = [
  {
    id: 'salmon',
    paths: { en: '/salmon-of-knowledge', ga: '/an-bradan-feasa' }, // the address sets the language
    title: { en: 'The Salmon of Knowledge', ga: 'An Bradán Feasa' },
    about: {
      en: 'A salmon has eaten the nuts of wisdom. An old poet waits seven years to catch him, and a boy gets the first taste.',
      ga: 'D’ith bradán cnónna an fheasa. Fanann seanfhile seacht mbliana le breith air, ach is buachaill a fhaigheann an chéad bhlas.',
    },
    inks: ['#b9d94a', '#ef6b2a', '#122814'],
    page: '#0c120b',
    ink: '#b9d84a',
  },
  {
    id: 'lir',
    title: { en: 'The Children of Lir', ga: 'Oidhe Chlainne Lir' },
    about: {
      en: 'Four children are turned into swans by their stepmother. They have nine hundred years to spend on the water.',
      ga: 'Cuireann a leasmháthair ceathrar páistí i riocht ealaí. Tá naoi gcéad bliain le caitheamh acu ar an uisce.',
    },
    inks: ['#3062b5', '#0c1c42', '#e86d38'],
    page: '#0b1a3e',
    ink: '#fbf7ec',
  },
  {
    id: 'tir',
    title: { en: 'The Land of Youth', ga: 'Oisín i dTír na nÓg' },
    about: {
      en: 'Oisín rides away with Niamh to a land where nobody grows old. Then he gets homesick.',
      ga: 'Imíonn Oisín le Niamh go tír nach dtéann aon duine in aois inti. Ansin buaileann cumha é.',
    },
    inks: ['#ef705a', '#fcd07a', '#3d0e27'],
    page: '#3a0d28',
    ink: '#ffd27a',
  },
  {
    id: 'deirdre',
    title: { en: 'Deirdre of the Sorrows', ga: 'Deirdre an Bhróin' },
    about: {
      en: 'Before Deirdre is born, a druid says men will die over her. A king wants her anyway, and she wants someone else.',
      ga: 'Sula saolaítear Deirdre, deir draoi go bhfaighidh fir bás mar gheall uirthi. Tá rí ag iarraidh í a phósadh mar sin féin, ach is fear eile atá uaithi.',
    },
    inks: ['#becbce', '#d02725', '#131113'],
    page: '#101012',
    ink: '#c9d3d6',
  },
  {
    id: 'setanta',
    title: { en: 'The boy who became Cú Chulainn', ga: 'Mar a fuair Cú Chulainn a ainm' },
    about: {
      en: 'A boy turns up late to a feast and has to fight the guard dog. He ends up taking its job, and its name.',
      ga: 'Tagann buachaill déanach chuig féasta agus bíonn air troid leis an gcú faire. Sa deireadh, tógann sé áit an chú, agus a ainm chomh maith.',
    },
    inks: ['#5a36b4', '#e8c98a', '#e86a39'],
    patchAt: [0.33, 0.19],
    page: '#1c0e45',
    ink: '#f1d9a4',
  },
  {
    id: 'tain',
    title: { en: 'The Cattle Raid of Cooley', ga: 'Táin Bó Cúailnge' },
    about: {
      en: 'Queen Medb wants a bull to match her husband’s. She marches an army into Ulster to get it, and one young man stands in the way.',
      ga: 'Tá tarbh ón mBanríon Méabh atá chomh maith le tarbh a fir chéile. Téann sí go hUlaidh le harm chun é a fháil, agus níl ach fear óg amháin sa bhealach uirthi.',
    },
    inks: ['#e23a1c', '#f4be6a', '#1d0605'],
    patchAt: [0.68, 0.62],
    page: '#210605',
    ink: '#f7c46b',
  },
  {
    id: 'balor',
    title: { en: 'The Eye of Balor', ga: 'Balor na Súile Nimhe' },
    about: {
      en: 'One look from Balor’s eye can kill an army. He has been told his own grandson will be the end of him.',
      ga: 'Maraíonn súil Bhalair arm iomlán le haon amharc amháin. Tá sé sa tairngreacht gurb é a gharmhac féin a chuirfidh deireadh leis.',
    },
    inks: ['#0d5c57', '#eba23d', '#df4b25'],
    patchAt: [0.68, 0.66],
    page: '#071716',
    ink: '#f2a53b',
  },
];

export const SOON = { en: 'Coming soon', ga: 'Ag teacht go luath' };

export const towelSrc = (id, lang) => `/images/towels/${id}-${lang}.webp`;

export const salmonPaths = stories[0].paths;

// 'en' or 'ga' at one of a story's own addresses, otherwise null
export function pathLang(pathname) {
  const p = pathname.replace(/(\.html|\/)$/, '');
  for (const { paths } of stories) for (const lang in paths) if (paths[lang] === p) return lang;
  return null;
}
