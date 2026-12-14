/**
 * Sample Base texts for the left column: literal ("formal equivalent") translations a team reads
 * beside its Model text. Genesis 1:1–5 of public-domain Bibles, the same choices as the Two
 * Reference Texts sketch.
 */

export type BaseText = {
  id: string;
  name: string;
  fullName: string;
  lang: string;
  verses: readonly string[];
};

export const BASE_TEXTS: readonly BaseText[] = [
  {
    id: 'KJV',
    name: 'KJV',
    fullName: 'King James Version',
    lang: 'en',
    verses: [
      'In the beginning God created the heaven and the earth.',
      'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.',
      'And God said, Let there be light: and there was light.',
      'And God saw the light, that it was good: and God divided the light from the darkness.',
      'And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.',
    ],
  },
  {
    id: 'WEB',
    name: 'WEB',
    fullName: 'World English Bible',
    lang: 'en',
    verses: [
      'In the beginning, God created the heavens and the earth.',
      'The earth was formless and empty. Darkness was on the surface of the deep and God’s Spirit was hovering over the surface of the waters.',
      'God said, “Let there be light,” and there was light.',
      'God saw the light, and saw that it was good. God divided the light from the darkness.',
      'God called the light “day”, and the darkness he called “night”. There was evening and there was morning, the first day.',
    ],
  },
  {
    id: 'LSG',
    name: 'LSG',
    fullName: 'Louis Segond 1910',
    lang: 'fr',
    verses: [
      'Au commencement, Dieu créa les cieux et la terre.',
      'La terre était informe et vide: il y avait des ténèbres à la surface de l’abîme, et l’esprit de Dieu se mouvait au-dessus des eaux.',
      'Dieu dit: Que la lumière soit! Et la lumière fut.',
      'Dieu vit que la lumière était bonne; et Dieu sépara la lumière d’avec les ténèbres.',
      'Dieu appela la lumière jour, et il appela les ténèbres nuit. Ainsi, il y eut un soir, et il y eut un matin: ce fut le premier jour.',
    ],
  },
  {
    id: 'RV1909',
    name: 'RV1909',
    fullName: 'Reina-Valera 1909',
    lang: 'es',
    verses: [
      'En el principio crió Dios los cielos y la tierra.',
      'Y la tierra estaba desordenada y vacía, y las tinieblas estaban sobre la haz del abismo, y el Espíritu de Dios se movía sobre la haz de las aguas.',
      'Y dijo Dios: Sea la luz: y fué la luz.',
      'Y vió Dios que la luz era buena: y apartó Dios la luz de las tinieblas.',
      'Y llamó Dios á la luz Día, y á las tinieblas llamó Noche: y fué la tarde y la mañana un día.',
    ],
  },
];

/** What the Base and Model labels mean, as the sketch's tooltips say it. */
export const LABEL_TIPS = {
  base: 'Base: a literal translation which expresses the wording of the Hebrew or Greek text (a word-for-word “formal equivalent,” like RSV).',
  model:
    'Model: an idiomatic translation which expresses the meaning of the Hebrew or Greek text (a contextualized “functional equivalent,” like GNB).',
};
