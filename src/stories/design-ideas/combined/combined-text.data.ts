/**
 * The project text every combined-design bet works on: a Hawaiʻi Pidgin (Hawaiʻi Creole English)
 * draft of Genesis 1, the chapter the Simple window's project editor shows, and of Exodus 1, 1
 * Chronicles 29 and John 1, to move to. It is the sketch's own wording, written in everyday Pidgin
 * spelling ("da", "wen", "an", "fo", "kine").
 *
 * The draft carries a few deliberate slips for the Checking Assistant and basic checks to find
 * (they are listed in {@link DRAFT_SLIPS}); keep them when editing the text, or update that list.
 */

/** The project's short name, as the window's project picker shows it. */
export const COMBINED_PROJECT_SHORT_NAME = 'HPB';

/** Book and chapter the project editor shows. */
export const COMBINED_BOOK = 'GEN';
export const COMBINED_BOOK_NAME = 'Genesis';
export const COMBINED_CHAPTER = 1;

/** Genesis 1:1–31, verse 1 first. */
export const DRAFT_GENESIS_1: readonly string[] = [
  'Da time wen everyting wen start, God wen make da heavens an da earth.',
  'Da earth neva get shape an was empty, an was dark all ova da top of da deep watta. God’s Spirit was moving ova da top of da watta.',
  'Den God wen say, “Make get light.” An had light.',
  'God wen see dat da light was good, an he wen separate da light from da da dark.',
  'God wen call da light “day,” an da dark he wen call “night.” Had evening an had morning, da first day.',
  'Den God wen say, “Make get one roof in da middle of da watta, fo separate watta from watta.',
  'So God wen make da roof an separate da watta undah da roof from da watta on top. An dass wat wen happen.',
  'God wen call da roof “sky.” Had evening an had morning, da second day.',
  'Den God wen say, “Make da watta undah da sky come togedda in one place, an make da dry groun show up.” An dass wat wen happen.',
  'God wen call da dry groun “land,” an da watta dat wen come togedda he wen call “ocean.” An God wen see dat was good.',
  'Den god wen say, “Make da land grow plants: plants dat make seed an trees dat get fruit wit seed inside, each one jalike its own kine.” An dass wat wen happen.',
  'Da land wen grow plants: plants dat make seed, each one jalike dea own kine, an trees dat get fruit wit seed inside, each one jalike dea own kine. An God wen see dat was good.',
  'Had evening an had morning, da third day.',
  'Den God wen say, “Make get lights in da roof of da sky fo separate da day from da night. Make dem be signs fo show da seasons, da days an da years ,',
  'an make dem be lights in da roof of da sky fo shine light on da earth.” An dass wat wen happen.',
  'God wen make da two big lights — da bigga light fo rule da day an da smalla light fo rule da night. He wen make da stars too.',
  'God wen put dem in da roof of da sky fo shine light on da earth,',
  'fo rule ova da day an ova da night, an fo separate da light from da dark. An God wen see dat was good.',
  'Had evening an had morning, da fourth day.',
  'Den God wen say, “Make da watta come full wit living tings, an make da birds fly ova da earth, across da roof of da sky.”',
  'So God wen make da big sea creatures an every living ting dat move around in da watta, each one jalike dea own kine, an every bird wit wings, each one jalike its own kine. An God wen see dat was good.',
  'God wen bless dem an say, “Make plenny babies an come plenny, an fill up da watta in da ocean, an make da birds come plenny on da earth.”',
  'Had evening an had morning, da fifth day.',
  'Den God wen say, “Make da land bring out living tings, each one jalike dea own kine: animals fo raise, tings dat crawl, an wild animals, each one jalike its own kine.” An dass wat wen happen.',
  'God wen make da wild animals, each one jalike dea own kine, da animals fo raise, each one jalike dea own kine, an every creature dat crawl on da groun, each one jalike its own kine. An God wen see dat was good.',
  'Den God wen say, “Us go make people fo look jalike us, fo be like us. Let dem be in charge ova da fish in da ocean, da birds in da sky, da animals fo raise, all da earth, an every creature dat crawl on da earth.”',
  'So God wen make people fo look jalike him; fo look jalike God, he wen make dem; male an female he wen make dem.',
  'God wen bless dem an tell dem, “Make plenny babies an come plenny. Fill up da earth an make um come undah control. Be in charge ova da fish in da ocean, da birds in da sky an every living ting dat move on da earth.”',
  'Den God wen say, “Look! I wen give you every plant dat make seed all ova da earth, an every tree dat get fruit wit seed inside. Dey going be yoa food.',
  'An to every animal on da earth, every bird in da sky an every creature dat crawl on da earth — everyting dat get da breath of life inside — I give every green plant fo food.” An dass wat wen happen.',
  'God wen see everyting he wen make, an was real good. Had evening an had morning, da sixth day.',
];

/**
 * A paragraph of the combined chapter: a heading with its own text (no verses), or a run of verses.
 * `marker` is its USFM paragraph marker, as the editor's gutter shows it.
 */
export type DraftParagraph =
  | { marker: string; heading: string }
  | { marker: string; startVerse: number; endVerse: number };

/** The paragraphs of {@link DRAFT_GENESIS_1}, in order; together they hold every verse once. */
export const DRAFT_GENESIS_1_PARAGRAPHS: readonly DraftParagraph[] = [
  { marker: 's1', heading: 'God wen make everyting' },
  { marker: 'p', startVerse: 1, endVerse: 2 },
  { marker: 'p', startVerse: 3, endVerse: 5 },
  { marker: 'p', startVerse: 6, endVerse: 8 },
  { marker: 'p', startVerse: 9, endVerse: 13 },
  { marker: 'p', startVerse: 14, endVerse: 19 },
  { marker: 'p', startVerse: 20, endVerse: 23 },
  { marker: 'p', startVerse: 24, endVerse: 26 },
  { marker: 'q1', startVerse: 27, endVerse: 27 },
  { marker: 'p', startVerse: 28, endVerse: 31 },
];

/**
 * Exodus 1:1–22, verse 1 first: a second drafted chapter, in the same Pidgin, so moving between
 * books and chapters lands on text. It is read-only in the sketch; the bets work on Genesis 1.
 */
export const DRAFT_EXODUS_1: readonly string[] = [
  'Dis da names of Israel boys dat wen go down Egypt wit Jacob, each one wit his whole family:',
  'Reuben, Simeon, Levi an Judah,',
  'Issachar, Zebulun an Benjamin,',
  'Dan an Naphtali, Gad an Asher.',
  'All da peopo dat wen come from Jacob, was seventy. Joseph, he was in Egypt awready.',
  'Den Joseph wen mahke, an all his bruddahs, an all da peopo from dat time too.',
  'But Israel kids wen get plenny babies. Dey wen come plenny an plenny, an real strong, so da whole land wen come full wit dem.',
  'Den one new king wen come up ova Egypt. He neva know notting bout Joseph.',
  'He wen tell his peopo, “Look, dis Israel peopo, dey mo plenny an mo strong den us guys.',
  'Come, we gotta be smart wit dem. If not, dey going come mo plenny, an if get war, dey going join our enemies, fight us, an run away from dis land.”',
  'So dey wen put bosses ova dem fo make dem work hard an suffah. Dey wen build storage towns fo Pharaoh: Pithom an Rameses.',
  'But da mo dey wen make dem suffah, da mo Israel peopo wen come plenny an spread out. So da Egypt peopo wen come scared of dem.',
  'Da Egypt peopo wen make Israel peopo work real hard, no mercy.',
  'Dey wen make dea life real bitter wit hard work: mixing mud, making bricks, an all kine work in da fields. All da work dey made dem do, was hard kine.',
  'Den da king of Egypt wen talk to da Hebrew ladies dat help wen da babies come out. One was name Shiphrah, da odda one Puah.',
  'He wen tell dem, “Wen you guys help da Hebrew ladies have dea babies, look: if one boy, kill him. If one girl, can let her live.”',
  'But da baby-helper ladies wen respeck God. Dey neva do wat da king wen tell dem; dey wen let da baby boys live.',
  'So da king of Egypt wen call da baby-helper ladies an aks dem, “How come you guys wen do dis? How come you wen let da boys live?”',
  'Da baby-helper ladies wen tell Pharaoh, “Da Hebrew ladies not jalike da Egypt ladies. Dey strong, an dey have da baby befo da helper lady come.”',
  'So God wen take good care da baby-helper ladies. An da peopo wen come mo plenny an real strong.',
  'An cuz da baby-helper ladies wen respeck God, he wen give dem families of dea own.',
  'Den Pharaoh wen tell all his peopo, “Every boy dat get born, throw him inside da river. But every girl, let her live.”',
];

/** Exodus 1's headings and paragraphs, as {@link DRAFT_GENESIS_1_PARAGRAPHS} has Genesis 1's. */
export const DRAFT_EXODUS_1_PARAGRAPHS: readonly DraftParagraph[] = [
  { marker: 's1', heading: 'Israel peopo get hard time in Egypt' },
  { marker: 'p', startVerse: 1, endVerse: 5 },
  { marker: 'p', startVerse: 6, endVerse: 7 },
  { marker: 'p', startVerse: 8, endVerse: 14 },
  { marker: 'p', startVerse: 15, endVerse: 16 },
  { marker: 'p', startVerse: 17, endVerse: 21 },
  { marker: 'p', startVerse: 22, endVerse: 22 },
];

/**
 * 1 Chronicles 29:1–30, verse 1 first: a drafted chapter whose references ("1CH 29:30") are among
 * the widest, read-only like Exodus 1.
 */
export const DRAFT_1_CHRONICLES_29: readonly string[] = [
  'Den King David wen tell all da peopo dat wen come togedda, “My boy Solomon, da one God wen pick, he still young an neva have plenny experience. Dis work real big, cuz dis palace not fo one man. Dis fo da Lord God.',
  'I wen use all my strength fo get ready everyting fo da house of my God: da gold fo da gold tings, da silva fo da silva tings, da bronze fo da bronze tings, da iron fo da iron tings, an da wood fo da wood tings. Get onyx stones too, stones fo set, shiny stones of all kine colors, all kine stones dat cost plenny, an plenny marble.',
  'An cuz I get love fo da house of my God, I giving my own gold an silva fo da house of my God, mo den all da stuff I wen get ready fo da holy house,',
  '3,000 talents gold, da gold from Ophir, an 7,000 talents clean silva, fo cover da walls of da buildings,',
  'gold fo da gold tings, silva fo da silva tings, an fo all da work da skill guys going do wit dea hands. So now, who like give himself to da Lord dis day?”',
  'Den da leadahs of da families, da leadahs of da tribes of Israel, da commandahs ova thousand guys an ova hundred guys, an da bosses ova da king’s work, dey wen give plenny cuz dey like give.',
  'Fo da work on da house of God, dey wen give 5,000 talents gold an 10,000 gold coins, 10,000 talents silva, 18,000 talents bronze, an 100,000 talents iron.',
  'Whoeva get expensive stones wen give dem fo da treasure of da Lord’s house, an Jehiel from da Gershon family wen take care um.',
  'Da peopo wen stay real happy, cuz dey wen give wit dea whole heart to da Lord. An King David wen stay real, real happy too.',
  'Den David wen bless da Lord in front all da peopo. David wen say, “Lord, you da God of our fadda Israel. We bless you foeva an eva!',
  'Lord, you get da greatness, da power, da glory, da win, an da majesty. Everyting in da sky an on da earth, dass yours. Da kingdom yours, Lord, an you stay high up, da head ova everyting.',
  'Da rich stuff an da respeck come from you. You da Boss ova everyting. Yo hand get power an strength, an yo hand can make anybody big an strong.',
  'So now, our God, we tell you tanks, an we praise yo awesome name.',
  'But who me, an who my peopo, dat we can give all dis cuz we like give? Everyting come from you. We only giving you back wat come from yo hand.',
  'We jalike strangers in front you, jalike peopo from one odda place, same as all our ancestors. Our time on da earth jalike one shadow. No mo notting dat going stay.',
  'Lord our God, all dis plenny stuff we wen get ready fo build you one house fo yo holy name, um come from yo hand. All um yours.',
  'My God, I know you check out peopo’s heart, an you like wen peopo stay straight. I wen give all dis wit one straight heart, cuz I like give. An now I wen see yo peopo hea give to you cuz dey like, an dey stay happy.',
  'Lord, you da God of Abraham, Isaac, an Israel, our ancestors. Keep dis kine thinking inside yo peopo’s heart foeva, an make dea heart stay tight wit you.',
  'An give my boy Solomon one whole heart fo do everyting you tell, all yo rules an yo laws, an fo build da palace dat I wen get ready fo.”',
  'Den David wen tell all da peopo, “Now, bless da Lord yo God!” So all da peopo wen bless da Lord, da God of dea ancestors. Dey wen bow down an go down on dea face in front da Lord an da king.',
  'Da nex day, dey wen kill animals fo give da Lord, an dey wen burn um fo him: 1,000 bulls, 1,000 rams, an 1,000 lambs, wit da drink offerings, an plenny mo sacrifices fo all Israel.',
  'Dat day dey wen eat an drink in front da Lord, real happy. Den dey wen make Solomon, David’s boy, king one mo time. Dey wen pour oil on top him fo be da leadah fo da Lord, an on top Zadok fo be da pries.',
  'So Solomon wen sit on top da Lord’s throne fo be king instead his fadda David. Everyting wen go good fo him, an all Israel wen lissen to him.',
  'All da leadahs an da strong fighta guys, an all King David’s boys too, dey wen promise fo stay undah King Solomon.',
  'Da Lord wen make Solomon real big in front all Israel. He wen give him mo respeck den any king of Israel befo him.',
  'Dis how David, Jesse’s boy, wen rule ova all Israel.',
  'He wen rule Israel forty years: seven years in Hebron, an thirty-three years in Jerusalem.',
  'He wen mahke wen he was real old, afta one long life, every day full wit good stuff, rich an get respeck. An his boy Solomon wen come king instead him.',
  'Everyting King David wen do, from da start to da end, stay written in da book of Samuel da guy dat see tings from God, in da book of Nathan da prophet, an in da book of Gad da guy dat see tings from God.',
  'Dey wen write how he wen rule an how strong he was, an all da stuff dat wen happen to him, to Israel, an to all da kingdoms in every odda land.',
];

/** 1 Chronicles 29's headings and paragraphs, as {@link DRAFT_GENESIS_1_PARAGRAPHS} has Genesis 1's. */
export const DRAFT_1_CHRONICLES_29_PARAGRAPHS: readonly DraftParagraph[] = [
  { marker: 's1', heading: 'Peopo give stuff fo build God’s house' },
  { marker: 'p', startVerse: 1, endVerse: 5 },
  { marker: 'p', startVerse: 6, endVerse: 9 },
  { marker: 's1', heading: 'David pray' },
  { marker: 'p', startVerse: 10, endVerse: 19 },
  { marker: 's1', heading: 'Solomon come king' },
  { marker: 'p', startVerse: 20, endVerse: 25 },
  { marker: 'p', startVerse: 26, endVerse: 30 },
];

/** John 1:1–51, verse 1 first: another drafted chapter, read-only like Exodus 1. */
export const DRAFT_JOHN_1: readonly string[] = [
  'Befo anyting wen start, da Word was dea awready. Da Word was wit God, an da Word was God.',
  'From da start, he was wit God.',
  'God wen make everyting thru him. Notting dat wen get made, wen get made widout him.',
  'Life was inside him, an dat life was da light fo all da peopo.',
  'Da light stay shining inside da dark, an da dark no can put um out.',
  'Had one guy God wen send. His name was John.',
  'He wen come fo tell everybody bout da light, so dat thru him, everybody can trus.',
  'John was not da light. He wen come fo tell bout da light.',
  'Da real light, da one dat give light to everybody, was coming inside da world.',
  'He was inside da world, an God wen make da world thru him, but da world neva know who he was.',
  'He wen come to his own place, but his own peopo neva like take him.',
  'But everybody dat wen take him, an trus in his name, he wen give dem da right fo come God’s kids.',
  'Dey neva come God’s kids cuz of dea blood, o cuz one body like, o cuz one man like. Dey wen come from God.',
  'Da Word wen come one real person an wen live wit us guys. We wen see how awesome he stay, jalike da only Son from da Fadda, full of love an full of da trut.',
  'John wen tell bout him. He wen yell, “Dis da guy I was talking bout! I wen say, ‘Da guy coming afta me mo importan den me, cuz he was dea befo me.’”',
  'From all dat he get, we all wen get plenny love, one time afta anodda.',
  'God wen give da Rules thru Moses, but da love an da trut wen come thru Jesus Christ.',
  'Nobody wen eva see God. But da only Son, da one dat stay right next to da Fadda, he da one dat wen show us wat God stay like.',
  'Dis wat John wen tell, wen da Jewish leadahs from Jerusalem wen send pries guys an Levi guys fo aks him, “Eh, who you?”',
  'He neva hide notting. He wen tell um straight, “I not da Christ.”',
  'Dey wen aks him, “Den who? You Elijah?” He wen say, “No.” “You da Prophet?” He wen ansa, “No.”',
  'So dey wen tell him, “Den who you? We gotta tell da guys dat wen send us. Wat you say bout you?”',
  'John wen say, “I da voice yelling out in da boonies: ‘Make da road straight fo da Boss!’ jalike Isaiah da prophet wen say.”',
  'Da guys dat wen come was from da Pharisee guys.',
  'Dey wen aks him, “If you not da Christ, an not Elijah, an not da Prophet, how come you baptize peopo?”',
  'John wen ansa, “I baptize wit watta. But one guy stay standing right hea wit you guys, an you guys no know him.',
  'He da one coming afta me. I not even good nuff fo untie his slippahs.”',
  'All dis wen happen in Bethany, da odda side da Jordan Riva, wea John was baptizing.',
  'Da nex day, John wen see Jesus coming by him, an he wen say, “Look! Dis God’s Lamb, da one dat take away all da bad stuff peopo do in da world!',
  'Dis da guy I was talking bout wen I wen say, ‘One guy coming afta me mo importan den me, cuz he was dea befo me.’',
  'I neva know him befo. But I wen come baptize wit watta so dat Israel peopo can know who him.”',
  'Den John wen tell, “I wen see God’s Spirit coming down from da sky jalike one dove, an he wen stay on top him.',
  'I neva know him befo. But God, da one dat wen send me fo baptize wit watta, wen tell me, ‘Wen you see da Spirit come down an stay on top one guy, dass da guy dat going baptize wit da Good Spirit.’',
  'I wen see um fo real, an I telling you guys: dis guy God’s Son.”',
  'Da nex day, John was standing dea again wit two of his guys.',
  'He wen see Jesus walking by, an he wen say, “Look! God’s Lamb!”',
  'Da two guys wen hear wat John wen say, an dey wen go folla Jesus.',
  'Jesus wen turn aroun an see dem folla him. He wen aks dem, “Wat you guys looking fo?” Dey wen say, “Rabbi” (dat mean “Teacha”), “wea you stay?”',
  'He wen tell dem, “Come, you guys go see.” So dey wen go see wea he stay, an dey wen stay wit him da res of dat day. Was about four o’clock.',
  'One of da two guys dat wen hear John an go folla Jesus was Andrew, Simon Peter bruddah.',
  'Da firs ting Andrew wen do, he wen go find his bruddah Simon an tell him, “We wen find da Messiah!” (dat mean “Christ”).',
  'He wen bring Simon by Jesus. Jesus wen look at him an say, “You Simon, John’s boy. You going get da name Cephas” (dat mean “Peter”, da Rock).',
  'Da nex day, Jesus wen like go Galilee. He wen find Philip an tell him, “Come folla me.”',
  'Philip was from Bethsaida, da same town wea Andrew an Peter come from.',
  'Philip wen go find Nathanael an tell him, “We wen find da guy Moses wen write bout in da Rules, an da prophets wen write bout too: Jesus from Nazareth, Joseph’s boy!”',
  'Nathanael wen tell him, “Nazareth? Can get someting good from Nazareth?” Philip wen tell him, “Come, go see.”',
  'Jesus wen see Nathanael coming, an he wen say bout him, “Look! One real Israel guy. Notting fake bout him!”',
  'Nathanael wen aks him, “How you know me?” Jesus wen ansa, “Befo Philip wen call you, wen you was undah da fig tree, I wen see you.”',
  'Nathanael wen tell him, “Teacha, you God’s Son! You da King fo Israel!”',
  'Jesus wen tell him, “You trus me cuz I wen tell you I wen see you undah da fig tree? You going see mo big tings den dat!”',
  'Den he wen tell him, “Dis da trut: you guys going see da sky open up, an God’s angels going up an coming down on top da Guy Dat Come Man.”',
];

/** John 1's headings and paragraphs, as {@link DRAFT_GENESIS_1_PARAGRAPHS} has Genesis 1's. */
export const DRAFT_JOHN_1_PARAGRAPHS: readonly DraftParagraph[] = [
  { marker: 's1', heading: 'Da Word wen come one person' },
  { marker: 'p', startVerse: 1, endVerse: 5 },
  { marker: 'p', startVerse: 6, endVerse: 13 },
  { marker: 'p', startVerse: 14, endVerse: 18 },
  { marker: 's1', heading: 'Wat John da Baptize Guy wen tell' },
  { marker: 'p', startVerse: 19, endVerse: 28 },
  { marker: 'p', startVerse: 29, endVerse: 34 },
  { marker: 's1', heading: 'Jesus wen pick his firs guys' },
  { marker: 'p', startVerse: 35, endVerse: 42 },
  { marker: 'p', startVerse: 43, endVerse: 51 },
];

/**
 * A drafted chapter other than the bets' Genesis 1 (Exodus 1, 1 Chronicles 29 and John 1): its
 * verses and paragraphs, or undefined for a chapter with no draft.
 */
export function otherDraftedChapter(
  book: string,
  chapter: number,
): { verses: readonly string[]; paragraphs: readonly DraftParagraph[] } | undefined {
  if (book === 'EXO' && chapter === 1)
    return { verses: DRAFT_EXODUS_1, paragraphs: DRAFT_EXODUS_1_PARAGRAPHS };
  if (book === '1CH' && chapter === 29)
    return { verses: DRAFT_1_CHRONICLES_29, paragraphs: DRAFT_1_CHRONICLES_29_PARAGRAPHS };
  if (book === 'JHN' && chapter === 1)
    return { verses: DRAFT_JOHN_1, paragraphs: DRAFT_JOHN_1_PARAGRAPHS };
  return undefined;
}

/** The slips planted in {@link DRAFT_GENESIS_1}, by verse, with the exact text that is wrong. */
export const DRAFT_SLIPS = [
  { verse: 4, text: 'da da', kind: 'repeatedWord' },
  { verse: 6, text: 'watta from watta.', kind: 'unclosedQuote' },
  { verse: 11, text: 'god', kind: 'capitalization' },
  { verse: 14, text: 'years ,', kind: 'spaceBeforePunctuation' },
] as const;

/** "GEN 1:3" for a verse of the combined chapter. */
export function verseRef(verse: number, endVerse?: number): string {
  const range = endVerse && endVerse !== verse ? `${verse}-${endVerse}` : `${verse}`;
  return `${COMBINED_BOOK} ${COMBINED_CHAPTER}:${range}`;
}

/**
 * Verses in each chapter of Genesis (English versification), chapter 1 first. Only chapter 1 has
 * drafted text; the editor shows the others as verse numbers, as an undrafted chapter looks.
 */
export const GENESIS_VERSE_COUNTS: readonly number[] = [
  31, 25, 24, 26, 32, 22, 24, 22, 29, 32, 32, 20, 18, 24, 21, 16, 27, 33, 38, 18, 34, 24, 20, 67,
  34, 35, 46, 22, 35, 43, 55, 32, 20, 31, 29, 43, 36, 30, 23, 23, 57, 38, 34, 34, 28, 34, 31, 22,
  33, 26,
];

/** Verses in each chapter of Exodus (English versification), chapter 1 first. */
export const EXODUS_VERSE_COUNTS: readonly number[] = [
  22, 25, 22, 31, 23, 30, 25, 32, 35, 29, 10, 51, 22, 31, 27, 36, 16, 27, 25, 26, 36, 31, 33, 18,
  40, 37, 21, 43, 46, 38, 18, 35, 23, 35, 35, 38, 29, 31, 43, 38,
];

/** Verses in each chapter of 1 Chronicles (English versification), chapter 1 first. */
export const FIRST_CHRONICLES_VERSE_COUNTS: readonly number[] = [
  54, 55, 24, 43, 26, 81, 40, 40, 44, 14, 47, 40, 14, 17, 29, 43, 27, 17, 19, 8, 30, 19, 32, 31, 31,
  32, 34, 21, 30,
];

/** Verses in each chapter of John (English versification), chapter 1 first. */
export const JOHN_VERSE_COUNTS: readonly number[] = [
  51, 25, 36, 54, 47, 71, 53, 59, 41, 42, 57, 50, 38, 31, 27, 33, 26, 40, 42, 31, 25,
];

/**
 * The books the editor can show: Genesis, Exodus and John, each drafted in chapter 1 only, and 1
 * Chronicles, drafted in chapter 29 only. Undefined for any other book.
 */
export function bookInfo(
  book: string,
): { name: string; verseCounts: readonly number[] } | undefined {
  if (book === COMBINED_BOOK)
    return { name: COMBINED_BOOK_NAME, verseCounts: GENESIS_VERSE_COUNTS };
  if (book === 'EXO') return { name: 'Exodus', verseCounts: EXODUS_VERSE_COUNTS };
  if (book === '1CH') return { name: '1 Chronicles', verseCounts: FIRST_CHRONICLES_VERSE_COUNTS };
  if (book === 'JHN') return { name: 'John', verseCounts: JOHN_VERSE_COUNTS };
  return undefined;
}

/** The chapters and verses of the books the editor knows, for stepping the reference. */
export const SCRIPTURE_BOUNDS = {
  getEndChapter: (book: string) => bookInfo(book)?.verseCounts.length,
  getEndVerse: (book: string, chapter: number) => bookInfo(book)?.verseCounts[chapter - 1],
};
