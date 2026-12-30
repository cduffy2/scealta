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
      en: 'Whoever tastes this salmon first will know everything there is to know. An old poet has spent seven years trying to catch it when a boy comes to live with him.',
      ga: 'An té is túisce a bhlaisfidh an bradán seo, beidh fios gach feasa aige. Tá seanfhile seacht mbliana ag iarraidh breith air nuair a thagann buachaill chun cónaithe leis.',
    },
    inks: ['#b9d94a', '#ef6b2a', '#122814'],
    page: '#0c120b',
    ink: '#b9d84a',
  },
  {
    id: 'lir',
    title: { en: 'The Children of Lir', ga: 'Oidhe Chlainne Lir' },
    about: {
      en: 'A jealous stepmother turns four children into swans. The spell will last nine hundred years, and all they have is each other.',
      ga: 'Cuireann leasmháthair éadmhar ceathrar páistí i riocht ealaí. Mairfidh an draíocht naoi gcéad bliain, agus níl acu ach a chéile.',
    },
    inks: ['#3062b5', '#0c1c42', '#e86d38'],
    page: '#0b1a3e',
    ink: '#fbf7ec',
  },
  {
    id: 'tir',
    title: { en: 'The Land of Youth', ga: 'Oisín i dTír na nÓg' },
    about: {
      en: 'Oisín follows Niamh over the sea to a land where nobody grows old. He has everything he could want, until he starts to miss home.',
      ga: 'Leanann Oisín Niamh thar farraige go tír nach dtéann aon duine in aois inti. Tá gach rud aige a d’iarrfadh a chroí, go dtí go mbuaileann cumha i ndiaidh an bhaile é.',
    },
    inks: ['#ef705a', '#fcd07a', '#3d0e27'],
    page: '#3a0d28',
    ink: '#ffd27a',
  },
  {
    id: 'deirdre',
    title: { en: 'Deirdre of the Sorrows', ga: 'Deirdre an Bhróin' },
    about: {
      en: 'A druid warns that Deirdre’s beauty will bring war to Ulster. The king hides her away, meaning to marry her himself, but Deirdre has other ideas.',
      ga: 'Tugann draoi rabhadh go dtarraingeoidh áilleacht Dheirdre cogadh ar Chúige Uladh. Cuireann an rí i bhfolach í, agus é ar intinn aige í a phósadh é féin, ach tá a mhalairt de phlean ag Deirdre.',
    },
    inks: ['#becbce', '#d02725', '#131113'],
    page: '#101012',
    ink: '#c9d3d6',
  },
  {
    id: 'setanta',
    title: { en: 'The boy who became Cú Chulainn', ga: 'Mar a fuair Cú Chulainn a ainm' },
    about: {
      en: 'Setanta is late for a feast at the house of Culann the smith. Nobody told Culann he was coming, and the guard dog has been let loose.',
      ga: 'Tá Setanta déanach d’fhéasta i dteach an ghabha, Culann. Níor inis aon duine do Chulann go raibh sé ag teacht, agus tá an cú faire scaoilte amach.',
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
      en: 'Queen Medb and her husband are equal in everything, except that he has the better bull. There is one in Ulster to match it, and she means to have it.',
      ga: 'Tá an Bhanríon Méabh agus a fear céile ar comhchéim i ngach rud, ach amháin go bhfuil tarbh níos fearr aigesean. Tá tarbh i gCúige Uladh atá inchurtha leis, agus tá sí meáite ar é a fháil.',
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
      en: 'Balor’s eye kills anyone it looks at. All he fears is a prophecy, and he has locked his only daughter in a tower to stop it coming true.',
      ga: 'Maraíonn súil Bhalair gach duine a bhféachann sí air. Níl eagla air ach roimh thairngreacht amháin, agus tá a aon iníon faoi ghlas i dtúr aige lena cosc.',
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
