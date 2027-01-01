// Every topic lists the distinct POSITIONS a text can take. The reader (an LLM)
// only maps text to positions; it is never told which church will be compared.
// tier: core = shared by all historic churches, major, minor.
// light: true = easy to say (general praise, or a personal feeling of assurance), so it adds less substance. Set on a topic or one position.
// error: true = a view every profile in this set rejects.
const t = (id, name, group, tier, positions, extra = {}) => ({ id, name, group, tier, positions, ...extra });
const p = (id, label, meaning, error = false, light = false) => ({ id, label, meaning, ...(error && { error }), ...(light && { light }) });

export const TOPICS = [
  t('trinity', 'Trinity', 'God', 'core', [
    p('three-in-one', 'One God in three persons', 'One God who is eternally Father, Son and Holy Spirit; distinct, co-equal persons.'),
    p('modalism', 'One person in three modes', 'Father, Son and Spirit are roles, forms or phases of one person (e.g. water/ice/steam said to explain God).', true),
    p('unequal-gods', 'Lesser or separate gods', 'The Son or Spirit is a lesser being, a created being, a force, or there are several gods.', true)]),
  t('procession', 'Procession of the Spirit', 'God', 'minor', [
    p('father-and-son', 'From the Father and the Son', 'The Spirit eternally proceeds from the Father AND the Son (filioque).'),
    p('father-only', 'From the Father alone', 'The Spirit proceeds eternally from the Father only.')]),
  t('attributes', "God's character", 'God', 'major', [
    p('holy-loving', 'Holy, loving, almighty', 'God is holy, good, loving, faithful, just, merciful, sovereign or almighty.'),
    p('never-judges', 'God never judges', 'God has no holiness or judgment toward sin; love means He accepts everything.', true),
    p('limited', 'God is limited', 'God is not all-powerful or all-knowing, is unreliable, or needs us to be complete.', true)], { light: true }),
  t('creation', 'Creation', 'God', 'core', [
    p('creator', 'God made everything', 'God created all things and is distinct from creation.'),
    p('image', "People bear God's image", 'God made people in His own image, so every person has worth.'),
    p('pantheism', 'God is everything', 'God is the universe or an energy in all things, or people are divine by nature.', true)], { light: true }),
  t('christ', 'Who Jesus is', 'Jesus', 'core', [
    p('god-and-man', 'Fully God and fully man', 'Jesus is the eternal Son, truly God, who became truly human (including the virgin birth). Calling Him Lord and God counts.'),
    p('not-divine', 'Not truly God', 'Jesus was only a teacher, prophet or created being, or stopped being God on earth.', true),
    p('not-human', 'Not truly human', 'Jesus only seemed human or did not really suffer.', true)]),
  t('cross', 'What the cross did', 'Jesus', 'core', [
    p('died-for-sins', 'He died for our sins', "Christ's death or blood deals with sin: sacrifice, ransom, forgiveness, cleansing."),
    p('penal', "He bore God's wrath in our place", "Christ took the punishment or wrath of God that sinners deserved."),
    p('victory', 'He defeated sin and death', 'By His death and rising Christ conquered sin, death or the devil.'),
    p('example-only', 'Only an example', "The cross is merely an inspiring example or tragedy and does not itself save.", true)]),
  t('resurrection', 'Resurrection', 'Jesus', 'core', [
    p('bodily', 'He truly rose', 'Jesus rose bodily from the dead.'),
    p('symbolic', 'Only a symbol', 'The resurrection is a metaphor and not something that happened.', true)]),
  t('reign', "Christ's reign and prayer for us", 'Jesus', 'core', [
    p('ascended', 'He reigns and prays for us', "The risen Christ ascended to heaven, reigns as King at God's right hand, or intercedes for His people.")]),
  t('return', "Christ's return and judgment", 'Jesus', 'core', [
    p('will-return', 'He will return and judge', 'Christ will come again, raise the dead and judge.'),
    p('no-return', 'No return or judgment', 'Christ will not return, or there is no judgment to come.', true)]),
  t('holy-spirit', 'The Holy Spirit at work', 'God', 'major', [
    p('helper', 'God at work in us', 'The Holy Spirit is God present with us: gives new life, lives in believers, guides, comforts or strengthens them.')]),
  t('only-way', 'Is Jesus the only way', 'Salvation', 'core', [
    p('christ-only', 'Saved only through Christ', 'Salvation comes through Jesus Christ and no one else.'),
    p('conscious-faith', 'Only those who consciously believe', 'No one is saved without hearing of Christ and knowingly trusting Him.'),
    p('unreached-hope', 'Hope for those who never heard', 'People who never knew the gospel may still be saved, through Christ.'),
    p('many-paths', 'Many paths to God', 'Other religions or sincere living save apart from Christ.', true)]),
  t('sin', 'Sin and human nature', 'Salvation', 'core', [
    p('all-need-grace', "All sin and need God's grace", 'Every person sins and needs rescue or forgiveness.'),
    p('born-bent', 'Born inclined to sin', 'Humans inherit a fallen or corrupted nature.'),
    p('born-guilty', "Born guilty of Adam's sin", "People share Adam's guilt from birth, not only his weakness."),
    p('born-innocent', 'Born with no fallen nature', 'People are born with no inherited pull toward sin; sin is only a matter of their own choices. (Saying children are not yet accountable is NOT enough to choose this.)'),
    p('basically-good', 'No need of rescue', 'People are good enough as they are and need self-belief, not salvation.', true)]),
  t('saved-how', 'Grace, faith and works', 'Salvation', 'major', [
    p('grace-through-faith', 'By grace, through faith', "Salvation is God's gift received in faith and cannot be earned. Shared by all; use this unless the text goes further."),
    p('faith-alone', 'By faith alone', 'Works or obedience play NO part in being declared right with God.'),
    p('faith-and-works', 'Faith working with obedience', 'Being saved includes a real, grace-enabled role for works, sacraments, obedience or being transformed.'),
    p('earned', 'Earned by being good', 'People earn salvation or God\'s acceptance by good deeds.', true)]),
  t('new-birth', 'New birth and adoption', 'Salvation', 'major', [
    p('made-new', "Made new, God's children", 'God gives believers new birth, makes them His children, or unites them with Christ.')]),
  t('repentance', 'Repentance and forgiveness', 'Salvation', 'major', [
    p('turn-and-confess', 'Turn to God and be forgiven', 'God calls people to turn from sin and confess it, and He forgives them.'),
    p('to-priest', 'Confession to a priest', "Serious sins should be confessed to a priest, who gives God's forgiveness."),
  ]),
  t('who-acts', 'God\'s grace and human choice', 'Salvation', 'minor', [
    p('god-alone', 'God alone brings us to faith', 'The sinner is dead or helpless and contributes nothing, not even the decision; God gives faith.'),
    p('enabled-choice', 'Grace enables, we respond', "God's grace comes first and each person can accept or refuse it."),
    p('unaided', 'We make the first move', 'People turn to God by their own strength without needing grace.', true)]),
  t('election', 'Election', 'Salvation', 'minor', [
    p('unconditional', 'God chose freely', 'God chose who will be saved for reasons in Himself, not foreseen faith.'),
    p('conditional', 'Chosen as those who believe', 'God elects those He foreknows will believe, or elects a people anyone may join.'),
    p('double', 'Some destined to be lost', 'God predestined some to damnation.')]),
  t('died-for-whom', 'For whom Christ died', 'Salvation', 'minor', [
    p('for-all', 'For everyone', 'Christ died for every person.'),
    p('for-elect', 'For the elect', 'Christ died to save only those God chose.')]),
  t('security', 'Assurance, and can salvation be lost', 'Salvation', 'minor', [
    p('assured', 'Believers can be sure', 'A believer can be confident of belonging to God now. Says nothing on whether that could be lost.', false, true),
    p('secure', 'True believers cannot be lost', 'Those truly saved will certainly be kept to the end. (Trusting God to be faithful is NOT enough to choose this.)'),
    p('can-fall', 'A believer can fall away', 'A real believer can turn away and be lost.')]),
  t('evil', 'The devil and evil powers', 'Salvation', 'minor', [
    p('real-enemy', 'A real enemy', 'The devil or evil spirits are real and oppose people, and God is stronger.')]),
  t('holiness', 'Holy living', 'Salvation', 'major', [
    p('growth', 'Growing in holiness', 'Believers are called to be changed and to live in obedience and love, by God\'s help.'),
    p('entire', 'Entire sanctification', 'A believer can be made perfect in love or freed from inbred sin in this life.'),
    p('no-matter', 'How you live does not matter', 'Because of grace, sin and obedience are of no importance.', true)]),
  t('blessing', 'Suffering and prosperity', 'Salvation', 'minor', [
    p('with-us', 'God is with us in suffering', 'Believers do suffer, and God sustains them.'),
    p('guaranteed', 'Faith guarantees success', 'Enough faith or giving guarantees wealth, success or a trouble-free life. (Victory over sin, death or the devil is NOT this.)')]),
  t('bible', 'The Bible', 'Authority', 'core', [
    p('inspired', "God's inspired word", 'Scripture is inspired by God and authoritative.'),
    p('inerrant', 'Without any error', 'Scripture is without error in everything it says.'),
    p('human-only', 'Only a human book', 'The Bible is merely human writing and may be set aside.', true)]),
  t('authority', 'Scripture and tradition', 'Authority', 'major', [
    p('scripture-final', 'Scripture is the final authority', 'Scripture alone has final authority over church teaching and tradition.'),
    p('with-tradition', 'Scripture together with Tradition', "The church's Tradition or teaching office carries God's word with binding authority alongside Scripture."),
    p('new-revelation', 'New revelation overrides Scripture', 'Private or modern revelation outranks or replaces Scripture.', true)]),
  t('church', 'The church', 'Church life', 'major', [
    p('gods-people', "Christ's own people", 'The church is called together by God and belongs to Christ: His body, His people or the communion of saints.'),
    p('human-made', 'Only a human project', 'The church is essentially something people create or remake for themselves.', true)]),
  t('mission', 'Sharing the gospel', 'Church life', 'major', [
    p('make-known', 'Tell everyone', 'Christians are to make Christ known to all people.')]),
  t('baptism-meaning', 'What baptism does', 'Church life', 'major', [
    p('commanded', 'Christ commands it', 'Baptism is commanded and marks new life or belonging to Christ. Shared by all.'),
    p('gives-new-birth', 'God gives new birth in it', 'God forgives sins or gives new birth through baptism itself.'),
    p('covenant-sign', "Sign and seal of God's covenant", "Baptism is a sign and seal of God's covenant promises, or of joining His covenant people."),
    p('symbol-only', 'Only an outward symbol', 'Baptism merely pictures a salvation that has already happened.'),
    p('required', 'Required for salvation', 'A person who could be baptized and is not is not saved.')]),
  t('baptism-who', 'Who is baptized', 'Church life', 'major', [
    p('infants-too', 'Infants too', "Babies or young children of believers should be baptized."),
    p('believers-only', 'Believers only', 'Only those who personally profess faith should be baptized.')]),
  t('baptism-how', 'How baptism is done', 'Church life', 'minor', [
    p('immersion-only', 'Immersion only', 'Only full immersion is proper baptism.'),
    p('any-mode', 'Any mode', 'Pouring or sprinkling is as valid as immersion.')]),
  t('communion', 'Communion', 'Church life', 'major', [
    p('remembrance', 'Done in remembrance', "Communion remembers and proclaims Christ's death. Shared by all; use this unless the text says it is ONLY that."),
    p('changed', 'Bread and wine become His body and blood', 'The substance changes and bread and wine no longer remain (transubstantiation).'),
    p('truly-present', 'His body and blood are truly there', "Christ's true body and blood are present in the elements."),
    p('spiritually-present', 'Christ is present spiritually', 'Christ is truly received by faith through the Spirit, not in the elements themselves.'),
    p('symbol-only', 'Only a symbol', 'The elements are nothing more than a symbol or memorial.'),
    p('sacrifice', 'An offering made present', "The Eucharist is itself a sacrifice, or makes Christ's one sacrifice present.")]),
  t('spirit', 'Gifts of the Spirit', 'Church life', 'minor', [
    p('continue', 'All the gifts continue', 'Tongues, prophecy and healing gifts are for today.'),
    p('tongues-sign', 'Tongues are the sign of Spirit baptism', 'Speaking in tongues is the evidence of a Spirit baptism after conversion.'),
    p('ceased', 'Miraculous gifts have ceased', 'Tongues and prophecy ended with the apostles.')]),
  t('healing', 'Healing', 'Church life', 'minor', [
    p('god-heals', 'God can heal', 'God heals today and we may pray for it.'),
    p('in-atonement', 'Healing is provided in the atonement', 'Christ\'s death secured physical healing for believers now.'),
    p('always', 'Enough faith always heals', 'Anyone with enough faith will be healed; sickness shows a lack of faith.')]),
  t('saints', 'Prayer and the saints', 'Church life', 'minor', [
    p('ask-saints', 'Ask the saints to pray', 'Christians may ask Mary or departed saints for their prayers.'),
    p('god-only', 'Pray to God alone', 'Prayer should be directed only to God, never through saints.')]),
  t('mary', 'Mary', 'Church life', 'minor', [
    p('honoured', 'Blessed mother of the Lord', 'Mary is honoured as the virgin mother of Jesus.'),
    p('sinless', 'Sinless and taken to heaven', 'Mary was without sin, was assumed into heaven, or reigns as queen.')]),
  t('ordination', 'Women as pastors', 'Church life', 'minor', [
    p('women-too', 'Women and men', 'Women may be ordained as pastors or priests.'),
    p('men-only', 'Men only', 'The office of pastor or priest is limited to men.')]),
  t('day', 'Day of worship', 'Church life', 'minor', [
    p('sunday', "Sunday, the Lord's Day", 'Christians gather on Sunday.'),
    p('seventh', 'Saturday Sabbath', 'The seventh-day Sabbath still binds Christians.')]),
  t('neighbour', 'Loving others', 'Life', 'major', [
    p('love-and-justice', 'Love, mercy and justice', 'God calls His people to love their neighbours, care for those in need, seek justice or make peace.'),
    p('only-social', 'The gospel is only social change', 'The Christian message is nothing more than improving society.', true)]),
  t('jewish-people', 'The Jewish people', 'Life', 'major', [
    p('chosen', 'God chose Israel', 'God chose Israel, and Christ and the promises came through them.'),
    p('blamed', "Blamed for Christ's death", "The Jewish people as a whole are guilty of Christ's death or cursed by God. (Naming the leaders or crowd in the story is NOT this.)", true)]),
  t('marriage', 'Marriage and same-sex relationships', 'Life', 'major', [
    p('man-woman', 'One man and one woman', 'Marriage is only between a man and a woman, or same-sex sexual relationships are contrary to God\'s will.'),
    p('same-sex', 'Same-sex marriage affirmed', 'Same-sex marriages or relationships can be blessed by God.'),
    p('dignity', 'Everyone has dignity', 'Gay people are loved by God and must be treated with respect. Shared by all; says nothing on marriage itself.')]),
  t('life', 'Abortion and unborn life', 'Life', 'minor', [
    p('protect', 'Unborn life must be protected', 'Life is sacred from conception and abortion is wrong.'),
    p('permitted', 'Abortion can be acceptable', 'Abortion can be a morally acceptable decision.')]),
  t('peace', 'War and nonviolence', 'Life', 'minor', [
    p('nonviolence', 'Christians must not fight', 'Followers of Jesus may not take part in war or violence.'),
    p('may-serve', 'Christians may serve', 'Christians may fight in a just war or serve as soldiers.')]),
  t('eternal-life', 'Eternal life', 'Last things', 'major', [
    p('with-god-forever', 'With God for ever', 'Those who belong to Christ will live with God for ever, in heaven or the new creation.')]),
  t('after-death', 'After death', 'Last things', 'minor', [
    p('with-christ', 'With Christ at once', 'Believers are consciously with Christ as soon as they die, before the resurrection. (Hoping for heaven is NOT enough; use eternal-life.)'),
    p('sleep', 'Asleep until the resurrection', 'The dead are unconscious until raised.'),
    p('purification', 'Purified first', 'Some of the saved are purified after death (purgatory).'),
    p('pray-for-dead', 'Pray for the dead', 'Christians should pray for those who have died.')]),
  t('hell', 'Hell', 'Last things', 'major', [
    p('eternal', 'Eternal separation or punishment', 'Those who finally reject God are lost for ever.'),
    p('destroyed', 'The lost cease to exist', 'The wicked are finally destroyed and do not suffer for ever.'),
    p('all-saved', 'Everyone is saved in the end', 'No one will finally be lost.')]),
  t('end-times', 'End times order', 'Last things', 'minor', [
    p('thousand-years', 'A thousand-year reign on earth', 'Christ returns and then reigns on earth for a thousand years.'),
    p('rapture', 'The church is caught up first', 'Believers are taken away before a time of tribulation.'),
    p('reigns-now', 'Christ reigns now', 'The thousand years are a picture of the present church age.'),
    p('heaven-millennium', 'A thousand years in heaven', 'The saints spend the millennium in heaven.')]),
];
export const TOPIC = Object.fromEntries(TOPICS.map((x) => [x.id, x]));
