import { TOPICS, TOPIC } from './topics.mjs';

export const CHURCHES = [
  ['core', 'Shared Christian core', 'What nearly all historic churches confess together; no view on disputed topics', 'https://nae.org/statement-of-faith/'],
  ['cat', 'Roman Catholic', 'Catechism of the Catholic Church', 'https://www.vatican.va/archive/ENG0015/_INDEX.HTM'],
  ['ort', 'Eastern Orthodox', 'The Orthodox Faith (Orthodox Church in America)', 'https://www.oca.org/orthodoxy/the-orthodox-faith/worship/the-sacraments'],
  ['sbc', 'Southern Baptist', 'Baptist Faith and Message', 'https://bfm.sbc.net/bfm2000/'],
  ['nbc', 'National Baptist (USA, Inc.)', 'Articles of Faith', 'https://www.19thstreetbc.org/articles-of-faith'],
  ['lcms', 'Lutheran, Missouri Synod', 'LCMS doctrine FAQs and Brief Statement', 'https://lcms.org/faqs/doctrine'],
  ['elca', 'Lutheran, ELCA', 'ELCA teaching and social statements', 'https://www.elca.org/about-the-elca/who-we-are/beliefs/theology'],
  ['pca', 'Presbyterian, PCA', 'Westminster Confession of Faith', 'https://opc.org/wcf.html'],
  ['pcusa', 'Presbyterian, PC(USA)', 'Book of Order and church teaching articles', 'https://centernet.pcusa.org/what-we-believe/theology/'],
  ['umc', 'United Methodist', 'Articles of Religion and Social Principles', 'https://www.umc.org/en/content/articles-of-religion'],
  ['gmc', 'Global Methodist', 'Book of Doctrines and Discipline', 'https://globalmethodist.org/wp-content/uploads/2025/06/GMC_BDD-TEXT-06.04.25.pdf'],
  ['tec', 'Episcopal', 'Catechism, Book of Common Prayer', 'https://www.bcponline.org/Misc/catechism.html'],
  ['acna', 'Anglican, ACNA', 'Fundamental Declarations and catechism', 'https://anglicanchurch.net/catechism/'],
  ['ag', 'Assemblies of God', 'Statement of Fundamental Truths', 'https://ag.org/-/media/AGORG/Downloads/Constitution-and-Bylaws/2021-Constitution-and-Bylaws.pdf'],
  ['cogic', 'Church of God in Christ', 'What We Believe', 'https://www.cogic.org/wp-content/uploads/2014/12/What-We-Believe.pdf'],
  ['naz', 'Church of the Nazarene', 'Articles of Faith', 'https://nazarene.org/sites/default/files/2024-10/ArticlesOfFaith%28English%29.pdf'],
  ['coc', 'Churches of Christ', 'No official creed; summary of common teaching', 'https://en.wikipedia.org/wiki/Churches_of_Christ'],
  ['sda', 'Seventh-day Adventist', '28 Fundamental Beliefs', 'https://adventist.org/beliefs/'],
  ['men', 'Mennonite Church USA', 'Confession of Faith in a Mennonite Perspective', 'https://www.mennoniteusa.org/wp-content/uploads/2024/02/Confession-of-Faith-In-a-Mennonite-Perspective.pdf'],
].map(([id, name, basis, url]) => ({ id, name, basis, url }));

/** Scored by default: large bodies that differ clearly from each other, plus the shared core as a baseline. The rest stay available. */
export const DEFAULT_CHURCHES = ['core', 'cat', 'ort', 'sbc', 'lcms', 'pca', 'umc', 'tec', 'ag'];

const ALL = CHURCHES.map((c) => c.id).filter((c) => c !== 'core').join(' ');
const less = (...x) => ALL.split(' ').filter((c) => !x.join(' ').split(' ').includes(c)).join(' ');
const PROT = less('cat ort');
const PAEDO = 'cat ort lcms elca pca pcusa umc gmc tec acna';
const CREDO = 'sbc nbc ag cogic coc sda men';

// [holds, allows, rejects]. A church absent from all three has no clear official position.
const M = {
  procession: { 'father-and-son': ['cat lcms elca pca pcusa umc gmc tec naz ag', 'acna', 'ort'], 'father-only': ['ort', '', 'pca ag'] },
  cross: { penal: ['sbc nbc lcms pca', 'elca pcusa umc gmc tec acna ag cogic naz coc sda men ort', ''] },
  'only-way': { 'conscious-faith': ['sbc nbc lcms pca ag cogic', 'gmc acna naz coc', 'cat'], 'unreached-hope': ['cat', 'ort elca pcusa umc tec naz sda men', 'sbc lcms pca ag'] },
  sin: {
    'born-bent': [less('men coc'), 'men', 'coc'], 'born-guilty': ['lcms pca', 'acna', 'ort coc'],
    'born-innocent': ['coc', 'men', 'cat ort nbc lcms pca umc gmc naz'] },
  'saved-how': { 'faith-alone': ['sbc nbc lcms elca pca pcusa umc gmc tec acna ag cogic naz sda', 'men', 'cat ort coc'], 'faith-and-works': ['cat ort coc', 'umc gmc naz men', 'sbc nbc lcms pca'] },
  'who-acts': { 'god-alone': ['lcms elca pca pcusa', 'sbc nbc tec acna', 'cat ort umc gmc ag cogic naz coc sda men'], 'enabled-choice': ['cat ort umc gmc ag cogic naz sda men', 'sbc nbc pcusa tec acna coc', 'lcms pca'] },
  election: {
    unconditional: ['lcms pca', 'cat sbc nbc elca pcusa tec acna', 'ort umc gmc ag cogic naz coc sda men'],
    conditional: ['ort umc gmc ag cogic naz coc sda', 'cat sbc nbc acna men', 'lcms pca'],
    double: ['pca', '', less('pca sbc nbc tec acna')] },
  'died-for-whom': { 'for-all': [less('sbc pca'), 'sbc', 'pca'], 'for-elect': ['pca', 'sbc', 'cat ort lcms elca umc gmc ag cogic naz coc sda men'] },
  security: { assured: [PROT, 'cat ort', ''], secure: ['sbc nbc pca', 'pcusa', 'cat ort lcms umc gmc ag cogic naz coc sda men'], 'can-fall': ['cat ort lcms umc gmc ag cogic naz coc sda', 'elca tec acna men', 'sbc nbc pca'] },
  holiness: { entire: ['umc gmc naz', 'cogic', 'sbc lcms pca'] },
  repentance: { 'to-priest': ['cat ort', 'tec acna lcms', 'sbc nbc pca ag'] },
  blessing: { 'with-us': [ALL, '', ''], guaranteed: ['', '', less('cogic')] },
  bible: { inerrant: ['sbc nbc lcms pca ag cogic coc', 'cat gmc acna naz sda', ''] },
  authority: { 'scripture-final': [PROT, '', 'cat ort'], 'with-tradition': ['cat ort', '', 'sbc nbc lcms pca ag cogic gmc naz coc sda men'] },
  'baptism-meaning': {
    'gives-new-birth': ['cat ort lcms elca tec acna coc', 'umc gmc', 'sbc nbc pca pcusa ag cogic naz men'],
    'covenant-sign': ['pca pcusa umc gmc', 'elca tec acna naz', 'coc'],
    'symbol-only': ['sbc nbc ag cogic', 'naz sda men', 'cat ort lcms elca pca pcusa tec acna coc'],
    required: ['cat coc', 'ort lcms', 'sbc nbc pca pcusa umc gmc ag cogic naz men'] },
  'baptism-who': { 'infants-too': [PAEDO, 'naz', CREDO], 'believers-only': [CREDO, 'naz', PAEDO] },
  'baptism-how': { 'immersion-only': ['sbc nbc ag cogic coc sda', 'ort', 'cat lcms elca pca pcusa umc gmc tec acna naz men'], 'any-mode': ['cat lcms elca pca pcusa umc gmc tec acna naz men', '', 'sbc nbc ag cogic coc sda'] },
  communion: {
    changed: ['cat', '', less('cat ort')],
    'truly-present': ['cat ort lcms elca tec acna', 'umc gmc', 'sbc nbc pca pcusa ag cogic coc sda men'],
    'spiritually-present': ['pca pcusa umc gmc acna naz', 'tec', 'cat ort lcms'],
    'symbol-only': ['sbc nbc ag cogic sda', 'coc men', 'cat ort lcms elca pca pcusa umc gmc tec acna naz'],
    sacrifice: ['cat ort tec', 'umc', 'sbc nbc lcms pca gmc ag cogic coc sda'] },
  spirit: {
    continue: ['cat acna ag cogic sda men', 'ort sbc elca pcusa umc gmc tec naz', 'coc'],
    'tongues-sign': ['ag cogic', '', 'lcms pca naz coc sda'], ceased: ['coc', 'sbc lcms pca', 'cat ag cogic sda'] },
  healing: { 'in-atonement': ['ag cogic', '', 'lcms'], always: ['', '', less('cogic coc men nbc')] },
  saints: { 'ask-saints': ['cat ort', '', less('cat ort tec acna elca pcusa')], 'god-only': [less('cat ort tec acna'), 'tec acna', 'cat ort'] },
  mary: { sinless: ['cat', 'ort', less('cat ort tec acna')] },
  ordination: { 'women-too': ['elca pcusa umc gmc tec ag naz men', 'nbc acna', 'cat ort sbc lcms pca cogic coc'], 'men-only': ['cat ort sbc lcms pca cogic coc', 'nbc acna', 'elca pcusa umc gmc tec ag naz men'] },
  day: { sunday: [less('sda'), '', 'sda'], seventh: ['sda', '', 'cat ort pca lcms coc'] },
  marriage: { 'man-woman': [less('elca pcusa umc tec men'), 'elca men umc tec', 'pcusa'], 'same-sex': ['pcusa umc tec', 'elca men', less('elca pcusa umc tec men')] },
  life: { protect: ['cat ort sbc lcms pca gmc acna ag cogic naz', 'nbc coc sda men umc', ''], permitted: ['pcusa', 'elca umc tec', 'cat ort sbc lcms pca gmc acna ag cogic naz'] },
  peace: { nonviolence: ['men', 'umc cogic coc sda pcusa', 'cat lcms pca'], 'may-serve': ['cat lcms pca', less('cat lcms pca men'), 'men'] },
  'after-death': {
    'with-christ': [less('sda'), '', 'sda'], sleep: ['sda', '', 'cat ort lcms pca ag'],
    purification: ['cat', '', less('cat ort tec')], 'pray-for-dead': ['cat ort tec', 'acna umc', 'sbc nbc lcms pca ag coc sda'] },
  hell: { eternal: [less('sda elca'), 'elca', 'sda'], destroyed: ['sda', '', 'cat ort sbc nbc lcms pca ag cogic naz coc'], 'all-saved': ['', '', less('elca tec')] },
  'end-times': {
    'thousand-years': ['ag cogic', 'sbc nbc pca naz', 'cat ort lcms coc sda'], rapture: ['ag cogic', 'sbc nbc naz', 'cat ort lcms coc sda'],
    'reigns-now': ['cat ort lcms coc', 'sbc nbc elca pca pcusa umc gmc tec acna naz men', 'ag cogic sda'], 'heaven-millennium': ['sda', '', 'ag cogic'] },
};

// Cells the church's own documents leave open, filled from its tradition's usual teaching: [holds, allows, rejects].
// 'allows' here means the church leaves the question open. Reported everywhere as basis "inferred".
const F = {
  procession: { 'father-and-son': ['', 'sbc nbc cogic coc sda men', ''], 'father-only': ['', 'cat sbc nbc elca pcusa umc gmc tec acna cogic naz coc sda men', 'lcms'] },
  cross: { penal: ['', 'cat', ''] },
  'only-way': { 'conscious-faith': ['', 'ort elca pcusa umc tec sda men', ''], 'unreached-hope': ['', 'gmc acna', 'nbc cogic coc'] },
  sin: { 'born-guilty': ['', 'sbc nbc elca pcusa umc gmc tec cogic', 'cat ag naz sda men'], 'born-innocent': ['', '', 'sbc elca pcusa tec acna ag cogic sda'] },
  'saved-how': { 'faith-and-works': ['', 'pcusa tec acna cogic sda', 'elca ag'] },
  'who-acts': { 'enabled-choice': ['', 'elca', ''] },
  election: { conditional: ['', 'elca pcusa tec', ''], double: ['', '', 'sbc nbc tec acna'] },
  'died-for-whom': { 'for-elect': ['', 'acna', 'nbc pcusa tec'] },
  security: { secure: ['', 'elca tec acna', ''], 'can-fall': ['', 'pcusa', ''] },
  holiness: { entire: ['', 'cat ort sda men', 'nbc elca pcusa tec acna ag coc'] },
  repentance: { 'to-priest': ['', 'elca', 'pcusa umc gmc cogic naz coc sda men'] },
  blessing: { guaranteed: ['', '', 'cogic'] },
  bible: { inerrant: ['', 'ort elca pcusa umc tec men', ''] },
  authority: { 'with-tradition': ['', 'tec acna', 'elca pcusa umc'] },
  'baptism-meaning': { 'gives-new-birth': ['', '', 'sda'], 'covenant-sign': ['', 'sda men cat ort sbc nbc lcms ag cogic', ''], 'symbol-only': ['', '', 'umc gmc'], required: ['', 'tec acna', 'elca sda'] },
  'baptism-how': { 'any-mode': ['', '', 'ort'] },
  communion: { changed: ['', 'ort', ''], 'truly-present': ['', '', 'naz'], 'spiritually-present': ['', 'sbc nbc elca ag cogic coc sda men', ''], sacrifice: ['', 'acna', 'elca pcusa naz men'] },
  spirit: { continue: ['', 'nbc lcms pca', ''], 'tongues-sign': ['', '', 'cat ort sbc nbc elca pcusa umc gmc tec acna men'], ceased: ['', 'nbc elca pcusa umc tec', 'ort gmc acna naz men'] },
  healing: { 'in-atonement': ['', 'cat ort nbc umc gmc tec acna naz sda men', 'sbc elca pca pcusa coc'], always: ['', '', 'nbc cogic coc men'] },
  saints: { 'ask-saints': ['', 'tec acna', 'elca pcusa'] },
  mary: { sinless: ['', 'tec acna', ''] },
  ordination: { 'women-too': ['', '', 'sda'], 'men-only': ['sda', '', ''] },
  day: { seventh: ['', '', 'sbc nbc elca pcusa umc gmc tec acna ag cogic naz men'] },
  life: { protect: ['', 'elca pcusa tec', ''], permitted: ['', 'nbc sda men', 'coc'] },
  peace: { nonviolence: ['', 'ort nbc elca gmc tec acna ag naz', 'sbc'] },
  'after-death': { sleep: ['', '', 'sbc nbc elca pcusa umc gmc tec acna cogic naz coc men'], purification: ['', 'ort tec', ''], 'pray-for-dead': ['', 'elca', 'pcusa gmc cogic naz men'] },
  hell: { destroyed: ['', 'elca pcusa tec acna men', 'umc gmc'], 'all-saved': ['', 'elca tec', ''] },
  'end-times': { 'thousand-years': ['', 'pcusa umc gmc tec acna men', 'elca'], rapture: ['', 'gmc', 'elca pca pcusa umc tec acna men'], 'heaven-millennium': ['', '', 'cat ort sbc nbc lcms elca pca pcusa umc gmc tec acna naz coc men'] },
};
const has = (list, id) => list.split(' ').includes(id);

const lookup = (table, c, t, p) => ['holds', 'allows', 'rejects'].find((_, i) => has(table[t]?.[p]?.[i] || '', c));
/** Every church answers every position: 'holds' | 'allows' | 'rejects'. 'allows' = accepts it or leaves it open. */
export function baseStance(churchId, topicId, positionId) {
  const pos = TOPIC[topicId]?.positions.find((x) => x.id === positionId);
  if (!pos) return 'none';
  if (pos.error) return 'rejects';
  if (!M[topicId]?.[positionId]) return 'holds'; // no row: all these churches share it
  if (churchId === 'core') return 'allows'; // historic churches differ here
  return lookup(M, churchId, topicId, positionId) || lookup(F, churchId, topicId, positionId) || 'none';
}
/** 'quoted' | 'summary' | 'inferred' */
export const basisFor = (churchId, topicId, positionId) => (churchId !== 'core' && lookup(F, churchId, topicId, positionId) ? 'inferred' : SOURCES[churchId]?.[topicId] ? 'quoted' : 'summary');

/** A profile is plain JSON: {id, name, stances: {topic: {position: stance}}}. Edit a copy to make your own church. */
export function getProfile(churchId) {
  const c = CHURCHES.find((x) => x.id === churchId);
  if (!c) throw new Error(`Unknown church "${churchId}". Known: ${CHURCHES.map((x) => x.id).join(', ')}`);
  return { ...c, stances: Object.fromEntries(TOPICS.map((t) => [t.id, Object.fromEntries(t.positions.map((x) => [x.id, baseStance(churchId, t.id, x.id)]))])) };
}

// Short quotations read on the cited page in December 2026: [quote, reference, url?].
// A topic with no entry here is OUR SUMMARY of the church's teaching and still needs a reviewer.
const WCF = 'WCF ', ccc = (n) => `https://usccb.org/sites/default/files/flipbooks/catechism/${n}`;
export const SOURCES = {
  core: {
    bible: ['We believe the Bible to be the inspired, the only infallible, authoritative Word of God.', 'NAE Statement of Faith'],
    trinity: ['one God, eternally existent in three persons: Father, Son and Holy Spirit', 'NAE Statement of Faith'],
    christ: ['We believe in the deity of our Lord Jesus Christ, in His virgin birth, in His sinless life', 'NAE Statement of Faith'],
    return: ['We believe in the resurrection of both the saved and the lost', 'NAE Statement of Faith'] },
  cat: {
    communion: ['By the consecration the transubstantiation of the bread and wine into the Body and Blood of Christ is brought about.', 'CCC 1413', 'https://www.vatican.va/content/catechism/en/part_two/section_two/chapter_one/article_3/in_brief.html'],
    marriage: ['homosexual acts are intrinsically disordered', 'CCC 2357; 2358 calls for "respect, compassion, and sensitivity"', ccc(568)],
    'saved-how': ['Justification is conferred in Baptism, the sacrament of faith.', 'CCC 1992', ccc(484)],
    'baptism-meaning': ['Justification is conferred in Baptism, the sacrament of faith.', 'CCC 1992', ccc(484)],
    'after-death': ['still imperfectly purified', 'CCC 1030', ccc(270)],
    ordination: ['the ordination of women is not possible', 'CCC 1577', 'https://www.usccb.org/sites/default/files/flipbooks/catechism/396/'],
    life: ['gravely contrary to the moral law', 'CCC 2271, on direct abortion', 'https://www.usccb.org/sites/default/files/flipbooks/catechism/550/'],
    authority: ['make up one sacred deposit of faith', 'Compendium 14, on Scripture and Tradition', 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html'],
    mary: ['conceived immaculate', 'Compendium 96', 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html'],
    saints: ['models and intercessors', 'Compendium 165', 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html'],
    procession: ['He proceeds also from the Son', 'Compendium 47', 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html'], sin: ["a sin 'contracted' by us not 'committed'", 'Compendium 76, on original sin', 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html'],
    repentance: ['the only ordinary means of reconciliation with God and with the Church', 'CCC 1497, on confession to a priest', 'https://www.usccb.org/sites/default/files/flipbooks/catechism/376/'],
    church: ['Founded by the words and actions of Jesus Christ', 'Compendium 149', 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html'], 'jewish-people': ['for the gifts and the call of God are irrevocable', 'CCC 839; 597 rejects collective blame', ccc(225)] },
  ort: {
    communion: ['the genuine Body and Blood of Christ', 'The Orthodox Faith, Holy Eucharist', 'https://www.oca.org/orthodoxy/the-orthodox-faith/worship/the-sacraments/holy-eucharist'],
    cross: ['a perfect satisfaction to the justice of God', 'Longer Catechism of St. Philaret, Q208; many Orthodox teachers decline this language', 'https://ccel.org/ccel/schaff/creeds2.vi.iii.ii.html'],
    sin: ['all have come of Adam since his infection by sin', 'Longer Catechism of St. Philaret, Q168', 'https://ccel.org/ccel/schaff/creeds2.vi.iii.ii.html'],
    mary: ['could indeed have sinned, but chose not to', 'OCA, Sinlessness of Mary; the Orthodox do not teach the Immaculate Conception', 'https://www.oca.org/questions/saints/sinlessness-of-mary'],
    'baptism-meaning': ["the act of a person's death and resurrection in and with Jesus", 'The Orthodox Faith, Baptism', 'https://www.oca.org/orthodoxy/the-orthodox-faith/worship/the-sacraments/baptism'],
    procession: ['who proceeds from the Father', 'Nicene Creed, as used by the Orthodox', 'https://www.stvasilios.org/orthodox_faith/orthodoxy/orthodox_church_teachings'],
    marriage: ['the normal fulfillment of the love of a man and woman in Christ', 'The Orthodox Faith, Marriage', 'https://www.oca.org/orthodoxy/the-orthodox-faith/worship/the-sacraments/marriage'],
    authority: ['the total life and experience of the entire Church', 'The Orthodox Faith, Tradition', 'https://www.oca.org/orthodoxy/the-orthodox-faith/doctrine-scripture/sources-of-christian-doctrine/tradition'] },
  sbc: {
    bible: ['truth, without any mixture of error, for its matter', 'Article I'], trinity: ['The eternal triune God reveals Himself to us as Father, Son, and Holy Spirit', 'Article II'],
    cross: ['in His substitutionary death on the cross He made provision for the redemption of men from sin', 'Article II.B'],
    'only-way': ['There is no salvation apart from personal faith in Jesus Christ as Lord.', 'Article IV'],
    security: ['All true believers endure to the end.', 'Article V'], election: ['Election is the gracious purpose of God', 'Article V'],
    'baptism-who': ['Christian baptism is the immersion of a believer in water', 'Article VII'], 'baptism-how': ['Christian baptism is the immersion of a believer in water', 'Article VII'],
    communion: ["The Lord's Supper is a symbolic act of obedience", 'Article VII'], hell: ['The unrighteous will be consigned to Hell, the place of everlasting punishment.', 'Article X', 'https://bible-researcher.com/baptistfaith.html'],
    marriage: ['Marriage is the uniting of one man and one woman in covenant commitment for a lifetime.', 'Article XVIII'],
    life: ['contend for the sanctity of all human life from conception to natural death', 'Article XV'],
    'died-for-whom': ['whether Jesus actually substituted for the sins of all people or only the elect', 'Calvinism Advisory Committee, 2013, on where Southern Baptists differ', 'https://www.baptistpress.com/resource-library/sbc-life-articles/truth-trust-and-testimony-in-a-time-of-tension/'],
    ordination: ['the office of pastor/elder/overseer is limited to men as qualified by Scripture', 'Article VI'] },
  nbc: {
    'saved-how': ["solely through faith in the Redeemer's blood", 'Article V'], security: ['such only are real believers as endure to the end', 'Article XI'],
    'baptism-who': ['the immersion in water of a believer', 'Article XIV'], 'baptism-how': ['the immersion in water of a believer', 'Article XIV'],
    marriage: ['marriage is a sacred Biblical covenant between a man and a woman', 'Convention statement', 'https://www.nationalbaptist.com/nbc-usa-inc-re-affirms-biblical-marriage-light-supreme-court-ruling'] },
  lcms: {
    communion: ['in, with, and under the bread and wine the true body and blood of Christ', 'Doctrine FAQ'],
    security: ['it is possible for a true believer to fall from faith', 'Doctrine FAQ'], election: ['God sincerely desires all to be saved and has predestined no one to damnation', 'Doctrine FAQ'],
    'baptism-meaning': ['applied for the remission of sins and is therefore a washing of regeneration', 'Brief Statement 21', 'https://www.projectwittenberg.org/pub/resources/text/wittenberg/mosynod/web/doct-10.html'],
    'only-way': ['Though such people have not heard the Gospel, they are without excuse', 'Doctrine FAQ'],
    ordination: ['a male-only pastoral office', 'LCMS Views FAQ', 'https://www.lcms.org/about/beliefs/faqs/lcms-views'],
    'end-times': ['Lutherans do not believe that these teachings are based on a proper understanding of Scripture', 'Doctrine FAQ, on the rapture'] },
  elca: {
    'saved-how': ['sinners are justified by grace through faith, not works', 'Theology page'], trinity: ['Christians know God as the Holy Trinity: Father, Son and Holy Spirit.', 'What We Believe', 'https://elca.org/about/what-we-believe'] },
  pca: {
    procession: ['the Holy Ghost eternally proceeding from the Father and the Son', WCF + '2.3'], authority: ['nothing at any time is to be added, whether by new revelations of the Spirit, or traditions of men', WCF + '1.6'],
    election: ['without any foresight of faith, or good works, or perseverance in either of them', WCF + '3.5'], 'who-acts': ["This effectual call is of God’s free and special grace alone, not from anything at all foreseen in man", WCF + '10.2'],
    'saved-how': ['freely justifieth: not by infusing righteousness into them', WCF + '11.1'], security: ['can neither totally nor finally fall away from the state of grace', WCF + '17.1'],
    'baptism-who': ['the infants of one, or both, believing parents, are to be baptized', WCF + '28.4'], communion: ['Worthy receivers, outwardly partaking of the visible elements, in this sacrament, do then also, inwardly by faith', WCF + '29.7'],
    sin: ['the guilt of this sin was imputed', WCF + '6.3'], holiness: ['yet imperfect in this life', WCF + '13.2'],
    spirit: ['These miracles related to revelation have ceased', 'Pastoral Letter on the Holy Spirit, 1974; it still affirms healing', 'https://pcahistory.org/documents/pastoralletter.html'],
    marriage: ['Marriage is to be between one man and one woman', WCF + '24.1'], 'after-death': ['but not for the dead', WCF + '21.4, on prayer'] },
  pcusa: {
    communion: ['Not merely a symbol or a remembrance, but the authentic presence of Christ', 'Presbyterians Today', 'https://centernet.pcusa.org/blog/communion/'],
    'baptism-who': ['expresses that it is God who chooses us for faith', 'On infant baptism', 'https://pcusa.org/news-storytelling/news/2016/1/21/what-presbyterians-believe-sacrament-baptism'] },
  umc: {
    marriage: ['we affirm marriage as a sacred, lifelong covenant that brings two people of faith', 'Social Principles 162.D (2024)', 'https://www.umc.org/content/ask-the-umc-whats-new-in-the-book-of-discipline-part-5-human-sexuality'],
    'saved-how': ['only for the merit of our Lord and Saviour Jesus Christ, by faith', 'Article IX'], trinity: ['three persons, of one substance, power, and eternity', 'Article I'],
    authority: ['The Holy Scripture containeth all things necessary to salvation', 'Article V'], 'baptism-meaning': ['a sign of regeneration or the new birth', 'Article XVII'],
    'who-acts': ['precedes and enables any movement that we can make toward God', 'By Water and the Spirit, on prevenient grace', 'https://umc.org/content/by-water-and-the-spirit-a-united-methodist-understanding-of-baptism'],
    communion: ['It is a re-presentation, not a repetition, of the sacrifice of Christ', 'This Holy Mystery', 'https://ntcumc.org/THM-BYGC.PDF'],
    life: ['Our commitment to the sanctity of human life makes us reluctant to condone abortion', 'Social Principles (2024)', 'https://resurrection.church/wp-content/uploads/2024/05/Revised-Social-Principles-2024-English.pdf'],
    'after-death': ['a fond thing, vainly invented', 'Article XIV, on purgatory'] },
  gmc: {
    marriage: ['a loving and monogamous marriage between one man and one woman', 'Paragraph 302'], 'saved-how': ['only for the merit of our Lord and Saviour Jesus Christ, by faith', 'Article IX'],
    'baptism-who': ['The Baptism of young children is to be retained in the Church', 'Article XVII'], communion: ['heavenly and spiritual manner', 'Article XVIII'],
    security: ['we may depart from grace given, and fall into sin', 'Article XII'], holiness: ['Entire sanctification is a state of perfect love, righteousness and true holiness', 'Confession, Article XI'],
    life: ['except in the cases of tragic conflicts of life against life', 'Paragraph 302'] },
  tec: {
    trinity: ['The Trinity is one God: Father, Son, and Holy Spirit.', 'Catechism'], 'baptism-who': ['Infants are baptized so that they can share citizenship in the Covenant', 'Catechism'],
    life: ['all human life is sacred', 'General Convention 1988; also opposes laws that limit the decision', 'https://www.episcopalchurch.org/ogr/summary-of-general-convention-resolutions-on-abortion-and-womens-reproductive-health/'],
    'after-death': ['We pray for them, because we still hold them in our love', 'Catechism, on the dead'], hell: ['by hell, we mean eternal death in our rejection of God', 'Catechism'] },
  acna: {
    trinity: ['God is one divine Being eternally existing in three divine Persons', 'Catechism Q38 (2014)', 'https://static1.squarespace.com/static/55a68e18e4b0558e8526dd9c/t/582e1e1db8a79bffc98d0dc2/1479417373562/anglican-catechism.pdf'],
    communion: ["truly taken and received in the Lord's Supper by faith", 'Catechism Q112 (2014)', 'https://static1.squarespace.com/static/55a68e18e4b0558e8526dd9c/t/582e1e1db8a79bffc98d0dc2/1479417373562/anglican-catechism.pdf'],
    marriage: ['Marriage is a lifelong covenant between a man and a woman', 'Catechism Q128 (2014)', 'https://static1.squarespace.com/static/55a68e18e4b0558e8526dd9c/t/582e1e1db8a79bffc98d0dc2/1479417373562/anglican-catechism.pdf'],
    bible: ['the final authority and unchangeable standard for Christian faith and life', 'Fundamental Declaration 1', 'https://anglicanchurch.net/wp-content/uploads/2026/01/Fundamental-Declarations-of-the-Province-with-Explanatory-Notes.pdf'] },
  ag: {
    bible: ['The Scriptures are inerrant because they are inspired of God', 'Position paper, 2015', 'https://ag.org/-/media/AGORG/Beliefs/Position-Papers/pp_inspiration_inerrancy_and_authority_of_scripture_08_2015.pdf'],
    procession: ['the One proceeding from the Father and the Son', 'Truth 2'], 'baptism-how': ['The ordinance of baptism by immersion is commanded in the Scriptures.', 'Truth 6a'],
    spirit: ['witnessed by the initial physical sign of speaking with other tongues', 'Truth 8'], healing: ['Deliverance from sickness is provided for in the Atonement, and is the privilege of all believers', 'Truth 12'],
    'end-times': ['to reign on the earth for one thousand years', 'Truth 14'], security: ['believers who have accepted Christ as Savior can be lost', 'Assurance of Salvation paper', 'https://ag.org/-/media/AGORG/Beliefs/Position-Papers/Assurance-of-Salvation.pdf'],
    ordination: ['divinely called and qualified women may also serve the church', 'Bylaws, Article VII'] },
  cogic: {
    spirit: ['tongue-speaking is the consequence of the baptism in the Holy Ghost', 'What We Believe'], communion: ["symbolizes the Lord's death and suffering", 'What We Believe'],
    'end-times': ['the Church, the bride, will be caught up to meet Him in the air', 'What We Believe'], sin: ['permanent pollution or depraved human nature to all his descendants', 'What We Believe'],
    marriage: ['the lawful union of one man and one woman', 'General Assembly proclamation', 'https://pages.pomona.edu/~vis04747/h21/readings/cogic_marriage.html'] },
  naz: {
    holiness: ['wrought instantaneously by grace through faith, preceded by entire consecration', 'Article X'], 'who-acts': ['the grace of God through Jesus Christ is freely bestowed upon all people', 'Article VII'],
    security: ['may fall from grace and apostatize', 'Article VIII'], 'baptism-who': ['young children and the morally innocent may be baptized upon request of parents or guardians', 'Article XII'],
    communion: ['is a means of grace in which Christ is present by the Spirit', 'Article XIII'], hell: ['the finally impenitent shall suffer eternally in hell', 'Article XVI'],
    bible: ['inerrantly revealing the will of God concerning us in all things necessary to our salvation', 'Article IV'], healing: ['We also believe God heals through the means of medical science.', 'Article XIV'],
    marriage: ["the practice of same-sex sexual intimacy is contrary to God's will for human sexuality", 'Manual 31', 'https://lomabeat.com/wp-content/uploads/2023/04/Manual_Human-Sexuality.pdf'],
    ordination: ['Women and men alike may serve in all clergy and lay offices of the church.', 'Nazarene Essentials', 'https://nazarene.org/sites/default/files/2024-05/Nazarene%20Essentials%20English_Updated%202024.pdf'] },
  coc: {
    'baptism-meaning': ['for the forgiveness of sins', 'Encyclopedia summary'], 'baptism-how': ['performed only by bodily immersion', 'Encyclopedia summary'], spirit: ['hold a cessationist perspective on the gifts of the Spirit', 'Encyclopedia summary'], 'end-times': ['generally amillennial', 'Encyclopedia summary'] },
  sda: {
    trinity: ['There is one God: Father, Son, and Holy Spirit, a unity of three coeternal Persons.', 'Belief 2'], 'baptism-who': ['contingent on an affirmation of faith in Jesus and evidence of repentance of sin', 'Belief 15'], 'baptism-how': ['It is by immersion in water', 'Belief 15'],
    communion: ['a participation in the emblems of the body and blood of Jesus', 'Belief 16'], 'after-death': ['Until that day death is an unconscious state for all people.', 'Belief 26'],
    marriage: ['a lifelong union between a man and a woman in loving companionship', 'Belief 23'], 'end-times': ['the thousand-year reign of Christ with His saints in heaven', 'Belief 27'], day: ['The Sabbath is a day of delightful communion with God and one another.', 'Belief 20'] },
  men: {
    'baptism-meaning': ['a sign that a person has repented, received forgiveness, renounced evil, and died to sin', 'Article 11'], communion: ['a sign by which the church thankfully remembers the new covenant', 'Article 12'],
    marriage: ['a covenant between one man and one woman for life', 'Article 19; a 2022 delegate resolution moved policy toward inclusion'], peace: ['we do not prepare for war, or participate in war or military service', 'Article 22'],
    ordination: ['appoints gifted men and women to a variety of leadership ministries', 'Article 15'] },
};
const PCUSA_M = ['a unique commitment between two people, traditionally a man and a woman', 'Book of Order W-4.9', 'https://pcusa.org/news/2015/6/26/marriage-supreme-court-decision'];
SOURCES.pcusa.marriage = PCUSA_M;

/** Where the stance comes from: a quotation, or our summary awaiting review. */
export function sourceFor(churchId, topicId, positionId) {
  const c = CHURCHES.find((x) => x.id === churchId);
  if (!c) return null;
  if (positionId && basisFor(churchId, topicId, positionId) === 'inferred') return { kind: 'inferred', ref: c.basis, url: c.url };
  const s = SOURCES[churchId]?.[topicId];
  return s ? { kind: 'quoted', quote: s[0], ref: s[1], url: s[2] || c.url } : { kind: 'summary', ref: c.basis, url: c.url };
}
