// All story scenes. Helpers (say, ask, fight, give, coins, fade…) come from game.js.
// Every named character is an adult; intimate scenes fade to black.
const LINES = (who, ...ls) => async () => { G.F['n_' + who + ls[0].length] = (G.F['n_' + who + ls[0].length] || 0) + 1; await say(who, ls[(G.F['n_' + who + ls[0].length] - 1) % ls.length]); };
const love = (who, n = 1) => { G.love[who] = (G.love[who] || 0) + n; };
const starter = () => G.party.concat(G.box).find(u => u.starter);
const starterName = () => { const u = starter(); return u ? u.nick || SPECIES[u.sp].n : 'your beast'; };

function objective() {
  const F = G.F;
  if (!F.starter) return 'Report to Underclerk Pike at the bank';
  if (!F.hob) return "Collect Hob Arrowsmith's debt at his farm";
  if (!F.ossric) return F.rozJoined ? 'Collect from Baron Ossric in the barrow off the King\'s Road' : 'Ask at the Swollen Goat about the barrow';
  if (!F.ch1) return 'Report back to Pike in Mossgate';
  if (!F.crane1) return "Carry Pike's letter east, through the mire, to Port Grievance";
  if (!F.letterDone) return 'Take the letter to the harbour office';
  if (!F.bramJoined) return 'Find the drunk knight on the docks';
  if (!F.saint) return "Drain St. Undine's Abbey, south of the mire";
  if (!F.ch2) return 'Speak with Abbess Maren';
  if (!F.camp) return 'Head north through Cinder Pass and make camp';
  if (!F.crane) return 'Reach the bank vault in Auric';
  if (!F.sum) return 'Read the three ledgers in the Counting Deep';
  if (!F.pike) return 'Get past what used to be Pike';
  return 'Settle accounts with Auremaw';
}

const SCENES = {
  async intro() {
    await narrate(['Four hundred years ago the kingdom of Aldermere was losing a war, so it did something sensible. It borrowed a dragon.', 'The war ended in an afternoon. The dragon never left. It opened a bank.', 'These days everyone in Aldermere owes something. When they can\'t pay, the bank sends a tallyman, with a beast on a contract and a very firm knock.', 'This is about one of those tallymen. It opens, as these things do, with a hangover.']);
    await createHero();
    await say('dame', `${G.name}! You slept on my step again. And you've been sick in my begonias.`);
    await say('dame', "Pike's asking for you up at the bank. He used his indoor voice. Everyone heard it outdoors.");
    toast('Move with the arrow keys or WASD. Press E or Space to talk.');
  },
  async needStarter() { await say(null, 'You are still on the clock, technically. Better see Pike at the bank first.'); },

  async bank() {
    const F = G.F;
    if (!F.starter) {
      await say('pike', `${G.name}. You smell like the floor of a brewery that has given up.`);
      await say('pike', "Your last beast resigned. I didn't know they could. It left a note, and frankly the spelling was better than yours.");
      const a = await ask('Underclerk Pike polishes his monocle at you.', ['"I had a lovely evening, thank you."', '"Is this about the begonias?"', '"Just give me the work."']);
      await say('pike', ["I'm sure somebody did.", 'It is now. That is four crowns.', 'Initiative. I shall have it written down as a symptom.'][a]);
      await say('pike', 'Three crates came up from the vaults this morning. Pick one. Sign for it. Try not to form an attachment; the last fellow did.');
      await say(null, 'He means Maddock Fenn, your old collecting partner. Five years ago Maddock vanished one night, along with your entire savings. You have thought of many things to say to him since. Most of them are one word long.');
      const opts = ['cindling', 'brookling', 'briarcub'];
      const i = await chooseStarter(opts);
      const u = newBeast(opts[i], 5); u.starter = true; G.party.push(u); F.starter = opts[i];
      give('writ', 4); give('salve', 3); sfx('caught');
      await say(null, `The ${SPECIES[opts[i]].n} stares at you for a long moment. Then it leans its whole weight against your leg, like it has been waiting.`);
      await say('pike', 'How revolting. Now: two debts. Hob Arrowsmith, farmer, sixty crowns. And Baron Ossric, forty thousand.');
      await say(null, '"Baron Ossric is dead," you point out. "He has been dead for three hundred years."');
      await say('pike', 'And he has been using it as an EXCUSE. His barrow is north off the King\'s Road. Bring me whatever paperwork he was buried with.');
      toast('Wild beasts roam the roads. Weaken one, then serve it a Writ to contract it. You can lead up to 4.');
    } else if (F.ossric && !F.ch1) {
      await say('pike', "You're alive. And carrying things. Hand over the Baron's papers, please. All of them. Now.");
      if (F.hob === 'took') { coins(40); await say('pike', "And Arrowsmith's sixty. Splendid. Here's your cut. Buy something that covers your neck."); }
      else await say('pike', F.hob === 'paid' ? "Arrowsmith's sixty, in your handwriting, smelling of your pocket. I won't ask." : 'Arrowsmith "could not be located". On his farm. Where he lives. I see.');
      const a = await ask("The baron's black page is folded inside your coat. Pike's hand is out, and it is trembling.", ['Give him the black page', '"There was nothing but bones and a rude poem."']);
      if (a === 0) { F.page = 'given'; coins(150); await say('pike', 'Good. GOOD. You didn\'t read it? No. Of course not. Here, a bonus. We\'ll say no more about it, and I do mean ever.'); }
      else { F.page = 'kept'; await say('pike', '…A rude poem.'); await say(null, '"It rhymed \'Baron\' with \'barren\'," you say. "Then it got worse." Pike looks at your coat for slightly too long.'); }
      await say('pike', 'You are being promoted. Sideways. Take this letter to the harbour office at Port Grievance. East road, through the mire. It is sealed. Keep it so.');
      const b = await ask('It is a very nice seal. It has a tiny dragon on it.', ['Open it the second you are outside', 'Leave it sealed']);
      if (b === 0) { F.letter = 'opened'; await say(null, 'The letter reads: "The bearer has seen the Baron\'s page. Please have them foreclosed upon arrival. Warm regards, F. Pike." He has dotted the i in his own name with a little heart.'); await say('roz', "Well, that's you murdered, then. Come on, let's go anyway. I want to see his face when it doesn't take."); }
      else { F.letter = 'sealed'; await say('roz', 'You are really not going to look? You absolute choirboy. Fine. Ruin my day.'); }
      F.ch1 = true; give('salve', 2); toast("The gate on the King's Road is open.");
    } else if (F.ch1) await say(null, 'The shutters are down. A sign reads: GONE TO AURIC FOR A PROMOTION. PLEASE CONTINUE TO OWE.');
    else await say('pike', 'You are standing in my office not collecting money. It is like watching a fish not swim.');
  },

  async hob() {
    const F = G.F;
    if (!F.starter) return say('hob', "Mornin'. Fine day for turnips. They're all fine days for turnips. That's the trouble with my life.");
    if (F.hob === 'took') return say('hob', "You've had it all. I've nothing else to give you but turnips, and I'd rather you choked on them.");
    if (F.hob) return say('hob', F.hob === 'paid' ? "Sixty crowns. Out your own pocket. I told the turnips about you." : "If anyone asks, I'm not here. I'm a scarecrow. I've been practising.");
    await say('hob', "Tallyman. I know what you've come for. It's sixty, isn't it. It was twenty when I borrowed it.");
    await say('elsie', "He's got a hundred and twenty in the seed tin. It's the whole spring planting. If you take it we'll have mud, and each other.");
    if (G.coin < 60) await say(null, `You have ${G.coin} crowns of your own.`);
    const opts = ['Take the seed tin (gain 120 crowns)', 'Tear up the contract', ...(G.coin >= 60 ? ['Pay it yourself (60 crowns)'] : [])];
    const a = await ask('The contract is warm in your hand. They always are. You have never asked why.', opts);
    if (a === 0) { F.hob = 'took'; coins(120); await say('hob', 'Aye. Well. You\'ve a job to do.'); await say('elsie', "I hope it's cold, wherever you end up. I hope it's cold and you can't find your shoes."); }
    else if (a === 1) { F.hob = 'tore'; await say(null, 'It tears like skin. For a second you would swear you heard someone breathe out.'); await say('elsie', "You'll catch hell for that. …Here. It's only salve, but I make it strong."); give('balm', 1); }
    else { F.hob = 'paid'; coins(-60); await say('hob', "I don't… nobody's ever… Elsie, love, get the good turnip."); give('balm', 1); give('salts', 1); await say('elsie', 'That was decent of you. It was also financially illiterate.'); }
    toast('Next: ask at the Swollen Goat about the barrow.');
  },
  async hobDoor() { await say(null, G.F.hob === 'took' && G.F.ch1 ? 'The house is empty. There are drag marks to the road, and a bank seal on the door. The turnips have gone to seed.' : 'The door is bolted. It smells of turnips. So does everything within forty yards.'); },
  async elsie() { const h = G.F.hob; if (h === 'took') await say('elsie', G.F.ch1 ? 'They came for Da in the night. Not a wagon. A crate. Why would they bring a CRATE?' : 'Walk on, tallyman.'); else if (h) await say('elsie', "Da's singing to the vegetables again. I blame you. Thank you."); else await say('elsie', "If you're here about the debt, talk to my father. If you're here about me, I'm twenty-six, I have a pitchfork, and I'm busy."); },
  async cottage() { await say('local', 'Shh! My wife thinks I\'m at the bank. The bank thinks I\'m dead. It\'s the best month of my life.'); },
  gossip: LINES('dame', "My cousin missed two payments and *poof*. Gone. Bank says she moved to the coast. Without her shoes? Without her HUSBAND, fine. But her shoes?", "Everyone in this village has slept with everyone else, dear. It's not scandal, it's a rota.", 'That Maddock you used to run with, he asked me the way to the vaults once. Years back. White as milk.'),
  drunk: LINES('local', "I'm not drunk. I'm *leaning at speed*.", "Tip for you: braces and swaps. See a big blow coming? Brace, or swap in something that eats it for breakfast. Works in bars, too.", 'Hit a thing where it\'s weak and its guard cracks. Then it just stands there like me at my wedding.'),

  async tavern() {
    const F = G.F;
    if (!F.starter) return say('roz', "We're shut. You're barred. And you owe me for the chandelier. Go to work, handsome disaster.");
    if (F.rozJoined) return rozChat();
    await say('roz', `Well, if it isn't ${G.name}. Banned for life, back by lunchtime.`);
    const a = await ask('Roz Tallow runs the Swollen Goat, and most of what moves through its cellar at night.', ['"I missed the ambience."', '"I missed the barmaid."', '"I need to get into the Ossric barrow."']);
    if (a === 0) await say('roz', "The ambience misses you too. It's still got your trousers.");
    if (a === 1) { love('roz'); await say('roz', "Barmaid? I own the place, you beautiful idiot. But go on. Miss me some more. Use your hands if you run out of words."); }
    if (F.hob === 'took') await say('roz', "I heard about Hob's seed money. I'm pouring you a drink, and I'm charging you double, and you know why.");
    else if (F.hob) { love('roz'); await say('roz', "I heard about Hob. Whole village has. You went soft on a debt. That's the most attractive thing you've ever done, and I've seen you juggle."); }
    await say('roz', "The barrow, then. I used to run brandy through it. The dead don't inform. There's three family coffins that work the gate, and they're fussy about the order.");
    await say('roz', "I'm coming with you. The Baron's got forty thousand crowns' worth of unpaid bills in there and I'm nosy. Also my rent's due.");
    F.rozJoined = true; G.allies.push('roz'); G.ally = 'roz'; sfx('caught');
    toast("Roz joins you. Use her Assist once per battle: it's free and doesn't cost a turn.");
    if (!F.hob) await say('roz', "But finish with old Hob first, will you? Pike counts everything.");
  },
  async needHob() { await say('roz', "You've still got Hob's paper in your pocket. Deal with that first."); },
  async roadGate() { await say('guard', "Bank checkpoint. Road's closed to tallymen without written orders. I don't make the rules. I don't understand them, either."); },
  roadGuard: LINES('guard', "Nice beast. Funny, isn't it, how they always look sad on payday?", "I'm not allowed to sit down. There's a form for it. I'm not allowed to ask for the form."),

  async coffin(e) {
    const F = G.F, order = ['odile', 'fenwick', 'barnaby'];
    if (F.barrowGate) return say(null, 'The coffin is snoring.');
    const text = { odile: 'GREAT-GRANDMOTHER ODILE. Born 1021. "She was right, and she let you know."', fenwick: 'UNCLE FENWICK. Born 1064. "Died as he lived: in the wrong bed."', barnaby: 'COUSIN BARNABY. Born 1099. "He said he could jump it."' }[e.id];
    await say(null, text);
    if (!F.rozJoined) return say(null, 'The lid will not budge. Someone at the Swollen Goat might know the trick of these.');
    if (await ask('Knock on the lid?', ['Knock', 'Leave it be'])) return;
    F.coffins = F.coffins || [];
    if (F.coffins.includes(e.id)) return say(null, 'Already awake. It grumbles at you.');
    if (order[F.coffins.length] === e.id) {
      F.coffins.push(e.id); sfx('open'); await say(null, `A dry voice says, "${['Finally. Some manners.', "Is she up? Then I'd better be.", 'Did I make it?'][F.coffins.length - 1]}" Somewhere, a bolt slides back.`);
      if (F.coffins.length === 3) { F.barrowGate = true; sfx('gate'); toast('The barrow gate grinds open.'); }
    } else { F.coffins = []; await say(null, 'A chorus of outraged coughing. "BEFORE me? Before ME?" The family starts over, and sends something out to teach you etiquette.'); await fight({ foes: [['wispwick', 7]], wild: true }); }
  },
  async barrowGate() { await say(null, 'Iron bars. A plaque: THE FAMILY MUST BE UP FIRST. ELDEST TO YOUNGEST. WE ARE NOT ANIMALS.'); },
  async ossric() {
    const F = G.F;
    if (F.ossric) return say('ossric', 'Off you go. And hang on to that page. It is worth more than you are. No offence. Some offence.');
    if (!F.hob) return SCENES.needHob();
    await say('ossric', "WHO DISTURBS… oh, it's the bank. Three hundred years, and they send one tallyman and a dog.");
    await say('roz', "It's a very good dog, my lord. The tallyman's a bit of a gamble.");
    await say('ossric', 'I owe NOTHING. That scaly fraud owes ME. I have it in WRITING. And now I shall have you in PIECES.');
    await fight({ foes: [['ossric', 8]], boss: true, bg: 'barrow' });
    F.ossric = true; coins(90); give('sealed', 2);
    await say('ossric', "Ow. OW. All right. You hit like someone with rent due. I respect that.");
    await say('ossric', "Take the page. Read the small print. When that wyrm came begging, it hadn't a coin to its name. Who do you suppose lent it its first hoard?");
    await say(null, 'The page is black, and written in something that is not ink. Half of it is a loan. The other half is a list: names on the left, animals on the right.');
    await say('roz', '"Agnes Pell, baker: Wispwick." "Tom Wick, chandler: Tattlecrow." What is this? Pet names?');
    await say('ossric', 'Oh, you poor lambs. You really don\'t know what you\'re holding the leash of, do you?');
    await say(null, `${starterName()} presses against your leg. It is shaking.`);
    healAll(); toast('Your beasts are restored. Report back to Pike in Mossgate.');
  },

  // ---- Chapter two ----
  async crane1() {
    const F = G.F;
    await say('crane', 'Far enough. Sella Crane, Collector-Captain. You\'re the tallyman from Mossgate. I expected someone taller, or at least cleaner.');
    const a = await ask('Her uniform has never known a crease. Her eyes have never known a weekend.', ['"I get that a lot. Usually lying down."', '"I have a letter for the harbour office."', '"Get out of the road."']);
    await say('crane', ['Charming. I\'ll have it carved on something.', 'I know. I wrote the reply already.', 'There it is. A spine. Let\'s see what it\'s attached to.'][a]);
    await say('crane', 'Bank policy: any tallyman carrying sealed post gets tested. Beasts out.');
    await fight({ foes: [['gildmoth', 11], ['barristacean', 12], ['tattlecrow', 12]], smart: true, boss: true });
    F.crane1 = true; coins(80); give('balm', 1);
    await say('crane', '…Adequate. My own beast wouldn\'t fight you, did you notice? Gryphault. He just sat there and looked at yours.');
    await say('crane', "He's never done that. Four years I've had him. Since the month my husband left. …Why am I telling you this? Move along.");
  },
  async harbour() {
    const F = G.F;
    if (F.letterDone) return say('clerk', 'Office is closed for a private foreclosure. Take a number. No, not that one. That one\'s Greg.');
    await say('clerk', 'Letter from Pike? Lovely. Let me just… oh. Oh dear. It says here I\'m supposed to have you killed.');
    if (F.letter === 'opened') await say(null, '"Yes, I read it," you say. "The heart was a nice touch."'); else await say('roz', 'I TOLD you to open it. Did I not say? I said.');
    await say('clerk', "Look, I do shipping manifests. I've got a bad hip and a book club. Can we say you overpowered me?");
    const a = await ask('The clerk lies down on the floor, carefully, and closes his eyes.', ['Tip a chair over for realism', 'Ask what is in the manifests']);
    if (a === 0) await say('clerk', 'Oh, that\'s good. That\'s very good. I\'d believe that.');
    await say('clerk', "While I'm unconscious: check the manifests. Crates go up to Auric empty. They come back with beasts in. Same number as folk who've defaulted. Every month. Same. Number.");
    await say('clerk', 'Abbess Maren at St. Undine\'s hides defaulters. She\'d know. But the causeway\'s sunk, and the only knight who could take you is drinking himself flat on the west dock.');
    F.letterDone = true;
  },
  async bram() {
    const F = G.F;
    if (!F.letterDone) return say('bram', "Go away. I'm having a very serious conversation with this fish.");
    await say('bram', "If you're here to repossess the armour, you'll have to help me out of it. It's been a week.");
    const a = await ask('Sir Bram Holloway, lately of the Order of St. Undine, is sitting on a barrel. He is built like a door, and about as open.', ['"I could help you out of it."', '"I need to get into the abbey."', '"What did the fish say?"']);
    if (a === 0) { love('bram'); await say('bram', "Hah! …Oh. You're not joking. Right. I'm going to need to be a lot more sober for that sentence."); }
    if (a === 2) { love('bram'); await say('bram', "He says I'm a coward, and that he's a haddock. He's right on both counts."); }
    await say('bram', "I stood guard at that abbey nine years. When the bank came to collect, my order voted to step aside. I stepped. Maren didn't.");
    await say('bram', "She flooded the place behind her. There's forty people in there living in the bell tower. And I'm out here. With a fish.");
    const b = await ask('He looks at the water for a while.', ['"So come and do it over."', '"You were following orders."']);
    if (b === 0) { love('bram'); await say('bram', '…Aye. Aye, all right. Mind yourself, Gerald, I\'m getting up.'); } else await say('bram', "That's what it says on the bottle, yes. Didn't help there either. …Come on. Before I think about it.");
    F.bramJoined = true; G.allies.push('bram'); G.ally = 'bram'; sfx('caught');
    toast('Bram joins you. Change who assists from the menu. The causeway south of the mire is open.');
  },
  async causeway() { await say(null, 'The causeway is under four feet of angry water and reeds. You would need someone who knows where the stones are. The harbour office at Port Grievance may know who.'); },
  async hut() {
    const F = G.F;
    if (F.vesperJoined) return vesperChat();
    await say('vesper', 'No solicitors, no missionaries, no… oh. You have a sad animal and a page you shouldn\'t have. Come in. Wipe everything.');
    await say(null, 'The hut is full of jars. Several of the jars are looking at you. Vesper is tall and pale, and has the look of someone who has been awake since a Tuesday some years ago.');
    await say('vesper', `That ${starterName()} of yours. Do you know what it is? It's a—`);
    await say(null, 'They stop, gag, and politely cough a gold coin into a handkerchief. There is a whole bowl of them on the table.');
    await say('vesper', 'Contracted silence. I used to draft for the bank. Whenever I try to say what I drafted, I pay a penalty clause. It is disgusting, but it does cover the groceries.');
    const a = await ask('Vesper wipes their mouth and watches you, amused.', ['"Is there anything else that mouth does?"', '"Blink twice if it\'s terrible."', '"Can the contracts be broken?"']);
    if (a === 0) { love('vesper', 2); await say('vesper', "Goodness. Straight past the skull collection and into my personal affairs. …Several things, as it happens. Ask me again when it isn't raining."); }
    if (a === 1) { love('vesper'); await say('vesper', '*blink* *blink* *blink* *blink* *blink*'); }
    if (a === 2) await say('vesper', 'Anything signed can be unsigned. It only depends who bleeds.');
    await say('vesper', "Maren isn't bound the way I am. Get into that abbey, let her say it out loud, and I'll come and do something about it. I'm so tired of being complicit. It gives me indigestion.");
    F.vesperJoined = true; G.allies.push('vesper'); G.ally = 'vesper'; sfx('caught');
    toast('Vesper joins you. Change who assists from the menu.');
  },
  async mermaid() {
    const F = G.F; coins(0);
    const a = await ask('The Barnacled Mermaid. The sign has been repainted by someone with strong opinions about mermaids.', ['Order a drink (5 crowns)', 'Listen to the room', 'Leave']);
    if (a === 0 && G.coin >= 5) { coins(-5); const w = G.ally; if (w) love(w, F['drink_' + w] ? 0 : 1); if (w) F['drink_' + w] = 1; await say(w || null, { roz: "This is swill. It's MY swill; I sold it to them. Bottoms up. No, YOUR bottom. There we go.", bram: 'One. I\'ll have one. And you\'re going to sit there and be nice to look at while I don\'t have the second.', vesper: 'I don\'t drink. I steep. But I do enjoy watching you get gradually more honest.' }[w] || 'It tastes like a boat.'); }
    if (a === 1) await say('dame', F.ch2 ? 'They\'re saying the abbey fell. They\'re saying a tallyman did it, or stopped it. Depends who\'s buying.' : 'So I said, "That\'s not my husband, that\'s a crab in a wig." And do you know, it OBJECTED?');
  },
  async widow() { await say('dame', "My Peter defaulted in the spring. Next morning there was a Slickeel in the bath. It won't leave. It… it hums his song. I haven't told anyone. You'd think I was mad."); },
  async fishhut() { await say(null, 'Fish. So many fish. You close the door and pretend this did not happen.'); },
  fishwife: LINES('dame', "Finest eels on the coast! Long as your arm, wet as your sister!", 'North road\'s shut by order of the bank. They want everyone where they can count them.', "Abbey water's cursed, they say. There's a saint in there with too many eyes and no sense of humour."),
  sailor: LINES('local', "I've got a girl in every port. We all meet up at Midwinter. They like each other better than me.", 'Drowned things hate briars and lightning. Fire just makes them steam at you.'),
  oldsalt: LINES('hob', 'I was swallowed by a whale once. Best sleep I ever had.', 'Leave the big lad be. He\'s been apologising to a haddock since Thursday.'),
  async northGate() { await say('guard', 'North road is closed until the abbey matter is settled. Captain Crane\'s orders. Have you considered staying here and despairing?'); },

  async valve(e) {
    const F = G.F, n = +e.id;
    if (F['valve' + n]) return say(null, 'The valve is already open. It gurgles smugly.');
    if (n > 1 && !F['valve' + (n - 1)]) return say(null, 'It won\'t budge. There is still too much pressure from the last chamber.');
    F['valve' + n] = true; sfx('gate'); redrawMap(); await say(null, ['The east passage drains with a noise like a giant finishing soup.', 'Water falls away from the undercroft stairs. Something down there coughs.', 'The last of the flood slides out of the sanctum. In the quiet, somebody is singing.'][n - 1]);
  },
  async saint() {
    const F = G.F;
    await say(null, 'She hangs in the air above the drained altar, water pouring upward from her sleeves. St. Undine, dead six hundred years, and still on duty.');
    if (G.allies.includes('bram')) await say('bram', 'Holy Lady. It\'s Holloway. I… I came back. Please don\'t make me watch you do this.');
    await say('saint', 'NONE SHALL COLLECT HERE.');
    await fight({ foes: [['saint', 17]], boss: true, bg: 'drowned' });
    F.saint = true; coins(140); give('sealed', 2); healAll();
    await say(null, 'The saint folds in on herself like a wet letter. Behind her, a door opens, and an old woman steps out holding a lantern and a boat hook.');
    await SCENES.maren();
  },
  async maren() {
    const F = G.F;
    if (F.ch2) return say('maren', F.abbey === 'register' ? 'You have what you came for. Go and be worth it.' : 'We\'re packing. Go north. Finish it.');
    await say('maren', "A tallyman, and she let you live. Then she saw something in you. She had the eyes for it. Sit down, friend. You'll want to be sitting.");
    await say('maren', "When a debtor defaults, the bank takes the collateral. People never read what the collateral is. It's them. All of them. It folds them up small, puts fur on them, and hands the leash to someone like you.");
    await say(null, 'Nobody says anything. Your beasts have all gone very still. They are watching to see what your face does.');
    await say('maren', 'May I see its contract? The one leaning on your leg.');
    await say(null, 'She holds the paper to the lantern. The bank\'s ink fades, and there is older writing underneath.');
    await say('maren', '"Maddock Fenn. Defaulted, five years past, on a debt of nine hundred crowns. Taken out by another party. Co-signed by himself."');
    await say(null, 'Nine hundred crowns. The winter your mother was ill, you borrowed nine hundred crowns. You always wondered why the bank stopped asking.');
    await say(null, `He never ran off with your money. He went to the vaults to pay your debt with everything the two of you had, and it wasn't enough. ${starterName()} puts its head in your lap. Five years you've been cursing him. He has been trying to get back to you the whole time.`);
    F.truth = true;
    const a = await ask('You put your hand on his head.', ['"You idiot. You stupid, stupid idiot."', '"I\'m going to burn that bank to the ground."', 'Say nothing. Hold on to him.']);
    await say(null, [`${starterName()} thumps against you, once, exactly the way he used to punch your shoulder.`, 'He growls. You know that growl. It is the one that used to mean "I\'ll get my coat".', 'He lets you, for as long as it takes.'][a]);
    if (G.allies.includes('vesper')) await say('vesper', 'I drafted the template. I told myself it was theoretical. I\'m not asking you to forgive me. I\'d just like to be there when it burns.');
    sfx('boom'); shake(12);
    await say(null, 'A boom from above. Dust. Boots on wet stone, a great many of them.');
    await say('bram', "Crane's people. They must have followed us down. That door'll hold two minutes. There's forty souls in the bell tower and one way out.");
    await say('maren', "And there's my register. Every name they ever took. It's proof, and it's in the tower, under forty frightened people. You can't carry everything.");
    const b = await ask('Two minutes. Bram draws his sword. His hands have stopped shaking.', ['Hold the door beside Bram (a hard fight, with no rest first)', 'Get the people out while Bram holds the door alone', 'Take the register and run. It could save thousands']);
    if (b === 0) {
      F.abbey = 'door'; love('bram', 2);
      await say('bram', "You could just go, you know. …No. 'Course you couldn't. Left side's mine.");
      const r = await fight({ foes: [['repossessor', 15], ['gryphault', 16, .9]], smart: true, boss: true, canLose: true, bg: 'drowned' });
      if (r === 'win') { F.held = true; await say('crane', 'Fall back. FALL BACK. Gryphault! What is WRONG with you? He\'s crying. Why is he crying?'); await say('bram', "We held it. We actually… ha! I'd kiss you, but I've got somebody's tooth in my beard."); await say(null, 'Forty people walk out into the morning, blinking. Not one of them is missing.'); give('royal', 1); }
      else { F.bramDead = true; await say(null, 'You go down. The last thing you see is Bram stepping over you, filling the doorway, shoulder to shoulder with nobody.'); await say(null, 'You wake outside, in the reeds, among forty living people. They tell you he held it for eleven minutes. They tell you he was laughing.'); healAll(); }
    } else if (b === 1) {
      F.abbey = 'flee'; F.bramDead = true; await say('bram', "Good. That's the right answer. I'd have been cross with you otherwise."); await say('bram', "Tell Gerald he was wrong about me. He's the haddock."); await say(null, 'You get them out, all forty. Behind you, for a long time, there is the sound of one man refusing to step aside. Then there isn\'t.'); give('royal', 2); give('salts', 2);
    } else {
      F.abbey = 'register'; await say(null, 'The register is heavier than it looks. You do not hear screaming. That is worse. You hear forty people go quiet, one after another, and then the sound of claws.'); await say('bram', "Don't talk to me. I'll walk behind you, because I want to see where this ends. But don't you talk to me."); G.love.bram = -9; F.held = false; G.party.concat(G.box).forEach(u => { u.grace = (u.grace || 0) + .08; }); toast('With every true name in hand, all your current beasts gain 8% to health, Attack and Defence.');
    }
    if (F.bramDead) { G.allies = G.allies.filter(a => a !== 'bram'); if (G.ally === 'bram') G.ally = G.allies[0]; }
    F.ch2 = true; G.F.forgiven = G.F.forgiven || 0;
    await say('maren', `Go north. Auric. The Counting Deep. And ${G.name}: at any shrine, you can tear a beast's contract and let them rest. It will cost you a fighter. They'll thank you anyway.`);
    toast('New at shrines: Forgive a beast. The others grow stronger for it. The north road from Port Grievance is open.');
  },

  // ---- Chapter three ----
  async tooDark() { await say(null, 'Night is coming down fast, and the pass drops away on both sides. There was a fire pit back to the west. Camp first.'); },
  async camp() {
    const F = G.F;
    if (F.camp) return say(null, 'The ashes are still warm.');
    if (await ask('Make camp here? Tomorrow is Auric.', ['Make camp', 'Not yet'])) return;
    await fade(true); healAll(); await fade(false); music('camp');
    await say(null, `The fire catches. ${starterName()}, who is Maddock, who is snoring, has taken the best blanket. He always did.`);
    await say('roz', 'So. Dragon tomorrow. Anyone want to confess anything? I\'ll start. I water the beer.');
    if (!F.bramDead) await say('bram', F.abbey === 'register' ? 'I\'ve nothing to say to anyone at this fire.' : 'I named a haddock after my commanding officer. It was an insult to the haddock.');
    else await say(null, 'Someone has set out a fourth cup. Nobody mentions it.');
    if (F.vesperJoined) await say('vesper', "I once wrote a love letter with an indemnity clause. She signed it. We lasted a week. The clause is still in force.");
    const names = { roz: 'Go and sit with Roz', bram: 'Go and sit with Bram', vesper: 'Go and sit with Vesper' };
    const c = G.allies.filter(a => (G.love[a] || 0) > -5), i = await ask('The others drift off, one by one. The night is wide, and full of stars nobody owns.', [...c.map(a => names[a]), 'Stay by the fire with Maddock']);
    if (i < c.length) await campNight(c[i]); else await say(null, 'You sit with your back against his ribs and tell him five years of news. He is a very good listener now. He was a terrible one before.');
    F.camp = true; await fade(true); music(MAPS[G.map].music); redrawMap(); await fade(false);
    await say(null, 'Morning. The road north is clear.'); toast('Your beasts are fully rested. The bridge north is open.');
  },
  smiler: LINES('dame', 'Isn\'t it lovely here? I\'m so happy. I\'m contractually so happy.', 'Blink? No, we don\'t do that on weekdays.'),
  smiler2: LINES('local', "I've been smiling since Marchtide. My face hurts. Welcome to Auric!", "Pike went down into the vault for his promotion. We heard him shouting 'thank you'. Then it was just shouting."),
  citizen: LINES('clerk', 'The gild rots hexes and grounds storms. But fire? Fire melts it. So do curses. You didn\'t hear that from me.', 'When it stops being gold, stop treating it like gold. That\'s all I\'ll say. My grandmother saw it molten, once. She said: bring water.'),
  async auricHouse() { await say(null, 'Through the window: a family at dinner, smiling, with empty plates.'); },
  async auricHouse2() { await say(null, 'A gold plaque: THIS HOME OWNS YOU.'); },
  async gilded() {
    await say(null, 'The Gilded Lily. Velvet ropes, velvet chairs, a velvet pianist.');
    const w = G.ally, a = await ask('The drinks have no prices listed. That is never good.', ['Buy the house a round (100 crowns)', 'Leave']);
    if (a === 0) { if (G.coin < 100) return say('dame', "Oh, sweetheart. No."); coins(-100); if (w) love(w, 1); G.F.round = true; await say(w || null, { roz: 'You just paid a hundred crowns to watch rich people drink. I\'ve never been so angry or so into someone.', bram: 'To the ones who aren\'t here. …And to you. You daft, generous sod.', vesper: 'You realise that was tactically meaningless. Do it again.' }[w] || 'They cheer. Some of them even mean it.'); }
  },
  async craneFinal() {
    const F = G.F;
    await say('crane', `End of the road, ${G.name}. Nobody goes into the Deep without a claim number.`);
    await say(null, 'Gryphault is beside her. He looks at Maddock, then at you, then at her. He makes a small, awful noise.');
    const opts = ['"Captain, when exactly did your husband leave?"', '"Move, or I move you."'];
    const a = await ask('Her hand is on her whistle. It is not quite steady.', opts);
    if (a === 0) {
      await say('crane', 'Four years ago. The same month I was assigned… why?');
      const b = await ask('She already knows. You can see her not wanting to.', ['Tell her the truth, gently', 'Lie. She is about to face something worse than you']);
      if (b === 0) {
        if (F.abbey === 'register') await say(null, 'You open Maren\'s register to the right page and turn it round. "Tobias Crane, clockmaker. Gryphault."');
        else await say(null, '"Beasts are people who defaulted," you tell her. "You\'ve had him four years. Ask him something only Tobias would know."');
        await say('crane', '…Toby. What did I say to you, the morning before you went?');
        await say(null, 'The gryphon lifts one huge claw and, with terrible care, straightens her collar.');
        await say('crane', 'I said, "Fix your own collar, I\'m late." That was the last… I was LATE. I was late for THEM.');
        F.crane = 'told'; sfx('caught'); await say('crane', 'Take my keys. Take everything in the guardroom. We won\'t stop you. We\'re… I\'m going to sit down here for a while. With my husband.');
        give('royal', 2); give('balm', 3); give('tonic', 3); give('salts', 2); coins(200); return;
      }
      await say(null, 'You say it was nothing. She nods, too quickly, and blows the whistle.');
    }
    await fight({ foes: [['barristacean', 19], ['basalisk', 19], ['gryphault', 21]], smart: true, boss: true, bg: 'gold' });
    await say(null, 'Gryphault falls, and the contract on his collar burns away. For a breath there is a man lying there in a clockmaker\'s apron. He is looking at her.');
    await say('crane', 'Toby? …Toby. No. No no no no.');
    F.crane = 'broken'; coins(150); give('balm', 1); await say(null, 'She doesn\'t look up when you go past. You take the keys off her belt. She doesn\'t notice that either.');
  },
  async vaultDoor() { if (!G.F.crane) return say(null, 'The great doors of the bank. Captain Crane has the only keys.'); if (await ask('Stairs lead down, a very long way. Warm air comes up, and it smells of pennies.', ['Go down into the Counting Deep', 'Not yet']) === 0) await travel('vault', 17, 41); },
  async ledger(e) {
    const F = G.F; F['led_' + e.id] = true; sfx('open');
    await say(null, { west: 'DEPOSITS, LAST YEAR: WIDOWS AND WIDOWERS. Total: 1,204. Underneath, in a neat hand: "a good crop".', east: 'DEPOSITS, LAST YEAR: SOLDIERS, SAILORS, LABOURERS. Total: 2,377. Underneath: "sturdy, but they bite".', hall: 'DEPOSITS, LAST YEAR: CLERKS OF THIS BANK. Total: 19. Underneath: "ungrateful".' }[e.id]);
    if (e.id === 'hall' && !F.hallNote) { F.hallNote = true; await say(null, 'It takes you a moment. The totals are not in crowns. There is no column for crowns.'); }
  },
  async sumGate() {
    const F = G.F, i = await ask('A brass lock in the shape of a dragon\'s mouth. It speaks: "STATE THE TOTAL DEPOSITED LAST YEAR."', ['3,581', '3,600', '3,620', '"I haven\'t read everything yet."']);
    if (i === 3) return;
    if (i === 1) { F.sum = true; sfx('gate'); await say(null, '"CORRECT," says the lock. "HAVE A PROFITABLE DAY." Three thousand six hundred people. The gate opens.'); }
    else { await say(null, '"INCORRECT. A PENALTY HAS BEEN APPLIED."'); await fight({ foes: [['repossessor', 18]], wild: true }); }
  },
  async hobFight() {
    G.F.hobFight = true;
    await say(null, 'A Tolltroll sits among the shelves, holding something tiny in one enormous hand. It is a turnip seed.');
    await say(null, 'It has a straw hat on. The hat does not fit any more. It looks up, and it knows you.');
    await fight({ foes: [['tolltroll', 21, 2, 'Hob, in arrears']], smart: true, boss: true });
    await say(null, 'He doesn\'t get up. The seed rolls to a stop against your boot. You put it in your pocket. It weighs more than a hundred and twenty crowns.'); G.F.hobSeed = true;
  },
  async pike2() {
    const F = G.F;
    await say('pike', `${G.name}! You got my letter! Obviously not in the intended sense.`);
    await say(null, 'Half of Fennimore Pike is gold now. It has gone in under the skin, like damp. One of his hands is a claw, and he keeps trying to hold a pen with it.');
    await say('pike', "They promoted me! It turns out there's a FORM. It turns out I'd been in debt since my first day. For the UNIFORM. Can you imagine? I sold them the uniform!");
    const a = await ask('He is still smiling. It looks as if he can\'t find the way to stop.', ['"Pike. Come with us. We can undo it."', '"It suits you."']);
    await say('pike', a === 0 ? "That's… do you know, nobody has ever said that to me. 'Come with us.' It's too late, though. I've seen my performance review. It's got TEETH." : 'Doesn\'t it? DOESN\'T IT? I had to pay for that, too!');
    await fight({ foes: [['pike', 23]], boss: true, bg: 'vault' });
    F.pike = true; coins(200); give('balm', 2); give('salts', 1); healAll();
    await say('pike', "Oh. That's better. That's… quiet. Would you put down that I was… punctual? I was always…"); await say(null, 'You put it down. In the big ledger, in pen. "F. Pike. Punctual."');
    toast('Your beasts are restored. Save at the shrine before going on.');
  },
  async pikeGate() { await say(null, 'Barred. The only way on is past Pike.'); },

  async dragon() {
    const F = G.F;
    if (!F.dragonMet) { F.dragonMet = true;
      await say(null, 'The hoard goes back further than your lantern does. Then part of it opens an eye.');
      await say('auremaw', `AH. ${G.name.toUpperCase()}. NINE HUNDRED CROWNS, CO-SIGNED. I DO REMEMBER EVERY ACCOUNT. IT IS MY ONE VANITY. THAT, AND THE GOLD.`); }
    await say('auremaw', "YOUR KINGS BEGGED ME FOR PEACE. I GAVE THEM FOUR CENTURIES OF IT. DO YOU KNOW WHAT PEACE COSTS? I DO. I ITEMISE.");
    await say('auremaw', 'WITHOUT ME, THE BORDERS BURN. THREE THOUSAND A YEAR IS A BARGAIN, LITTLE COLLECTOR. WARS COST MORE. SHALL WE DISCUSS IT AS PROFESSIONALS?');
    const golden = F.page === 'kept' && F.pageRead && (F.forgiven || 0) >= 3;
    const opts = ['"No. We\'re closing your account."', 'Step back. Prepare first', ...(golden ? ["Unfold Baron Ossric's black page"] : [])];
    const a = await ask('Every coin in the hall is humming.', opts);
    if (a === 1) return;
    if (a === 2) {
      await say(null, '"It says here," you tell the dragon, "that in the year 1121 you borrowed forty thousand crowns from Ambrose, Baron Ossric. As start-up capital."');
      await say('auremaw', '…WHERE DID YOU GET THAT.'); if (F.vesperJoined) await say('vesper', "It's valid. I checked the clauses. Secured against the borrower's person. Witnessed by three free debtors. And I'm afraid you never made a single payment.");
      await say('auremaw', 'THE BARON IS DEAD. THE DEBT IS VOID. THE DEBT IS— STAY BACK. STAY BACK FROM ME WITH THAT.'); await say(null, '"I\'m a tallyman," you say. "I\'m here to collect." The page starts to glow. The dragon does the only thing it can think of.');
    }
    await fight({ foes: [['auremaw', a === 2 ? 22 : 23, a === 2 ? .9 : 1]], boss: true, bg: 'vault' });
    F.dragon = true; music('camp');
    await say('auremaw', 'ENOUGH. ENOUGH. YOU HAVE… YOU HAVE COST ME A GREAT DEAL.');
    await say(null, 'It lies among its money, breathing like a broken bellows. In front of it, on a lectern of bone, is the Ledger. Every name. Every beast. Yours is in there too.');
    if (a === 2) return ending('foreclose');
    if (G.allies.includes('vesper')) await say('vesper', "Burn it, and every contract ends. But the old ones… anyone under more than a year has nothing human left to go back to. They'd be free. They'd be gone. Maddock's been five.");
    await say(null, 'Vesper\'s hand, or something in the page itself, shows you the other clause: one person may assume the whole debt. Four hundred years of it. Everyone else walks free.');
    await say('auremaw', "OR SIT DOWN. THE CHAIR IS WARM. KEEP YOUR FRIEND. KEEP THE PEACE. SOMEBODY MUST HOLD THE PEN, AND YOU ALWAYS DID LIKE BEING OWED.");
    const c = await ask('Maddock leans against your leg, exactly as he did on the first day.', ['Burn the Ledger', 'Sign for all of it yourself', 'Take the chair']);
    return ending(['burn', 'sign', 'chair'][c]);
  },

  async shop1() { await shop('merchant', "Welcome, welcome! Everything's legal and most of it's mine.", ['salve', 'writ', 'tonic', 'salts']); },
  async shop2() { await shop('merchant', "Oh, it's you again! No? My brother in Mossgate, then. Handsome devil. Buy something.", ['salve', 'balm', 'sealed', 'writ', 'tonic', 'salts']); },
  async shop3() { await shop('merchant', 'Triplets, actually. Mother was very tired. Prices are the same. Morals are worse.', ['balm', 'royal', 'sealed', 'tonic', 'salts']); },
};

async function rozChat() {
  const F = G.F, k = F.ch2 ? 'c' : F.ossric ? 'b' : 'a';
  if (F['roz' + k]) return say('roz', "Drink, bed, or trouble? I'm out of two of those. Guess.");
  F['roz' + k] = true;
  if (k === 'a') return say('roz', "Barrow's north off the King's Road. Bring something that isn't scared of ghosts. Storm and gild do nicely. And wear clean pants, in case we're identified.");
  if (k === 'b') { const a = await ask('Roz is staring at the list of names. "Agnes Pell used to do our bread," she says.', ['"We\'ll find out what it means."', 'Put a hand over hers']); if (a) love('roz'); return say('roz', a ? "…Careful. Do that again and I'll have to stop pretending I only like you for your debt." : 'Aye. We will. And then I\'m going to hurt somebody.'); }
  await say('roz', 'I keep thinking about the ones I turned away. No coin, no bed. That\'s business. I didn\'t know what was coming for them.');
}
async function vesperChat() {
  const F = G.F;
  if (F.page === 'kept' && F.truth && !F.pageRead) {
    F.pageRead = true; love('vesper');
    await say('vesper', "You KEPT it? You lied to a bank officer's face and KEPT it? I need to sit down. I need to sit down on something other than you.");
    await say('vesper', 'It\'s a loan agreement. The dragon is the BORROWER. Forty thousand, secured against its own person, never repaid. This could be called in. Tomorrow. By any licensed tallyman.');
    await say('vesper', 'But it wants witnesses. Three debtors, freely released. You\'d have to forgive three beasts of your own before you showed it this.');
    toast('Forgive 3 beasts at shrines before you face the dragon.'); return;
  }
  if (!F.vesA) { F.vesA = true; const a = await ask('Vesper is feeding a jar. "Ask me something that won\'t cost me a coin," they say.', ['"What do you do for fun?"', '"Why did you quit?"']); if (a === 0) { love('vesper'); return say('vesper', 'I read other people\'s wills aloud in different voices. …I do also have a bath. It\'s large. I mention it in passing.'); } return say('vesper', 'I met one. Afterwards. She had been a schoolteacher. She was trying to hold the chalk.'); }
  return say('vesper', F.truth ? 'If you kept a certain black page, bring it to me. If you didn\'t… well. We burn things the ordinary way.' : 'Mind the third jar. He\'s in a mood.');
}
async function campNight(w) {
  const F = G.F, pts = G.love[w] || 0;
  if (w === 'roz') { await say('roz', "Budge up. …You know, I've had offers. Smugglers. A viscount. A very persuasive pair of twins. And I'm sat in a ditch with a tallyman and a dog that used to be a man."); await say('roz', "If I die tomorrow I'll be furious. So I'm going to say this quick. I like you. It's extremely inconvenient."); }
  if (w === 'bram') { await say('bram', "I used to pray, nights like this. Now I mostly just count who's still breathing. It came out higher than I expected. That's you, that is."); await say('bram', "I'm not good at… look. I've got big hands and small words. But if you wanted me to stay sitting here, I'd stay sitting here."); }
  if (w === 'vesper') { await say('vesper', "I've been composing a speech. It has footnotes. I've thrown it on the fire. It burned a rather nice blue."); await say('vesper', "I'm very old for my age, and I have done one unforgivable thing. You look at me as though there might be a second page. I find I want to read it."); }
  const opts = pts >= 2 ? ['Kiss them', '"I just want the company tonight."'] : ['"I\'m glad you\'re here."'];
  const a = await ask('The fire pops. They are close enough that you can feel them deciding something.', opts);
  if (pts >= 2 && a === 0) {
    F.lover = w;
    await say(w, { roz: "Oh, finally. I was about to start charging you for the waiting. …Come here. Mind the elbow. That's not my elbow.", bram: 'Oh. …Right. Help me with this buckle, then. No, the other one. Saints, there\'s nine of them. Don\'t laugh. All right, laugh.', vesper: "Verbal agreement, then. No clauses. …Take your boots off, they're filthy. The rest I'll manage. I have extremely good penmanship." }[w]);
    await say(null, 'Maddock, without opening his eyes, gets up, sighs like a man who has seen this coming for weeks, and goes to sleep behind a rock.');
    await fade(true); await wait(1200); await fade(false);
    await say(w, { roz: "Well. If the dragon doesn't kill me, my back will. Best night's work I never got paid for.", bram: "Morning. You snore. It's… no, it's nice. It's how I knew you were still there.", vesper: "I've slept. Actually slept. Don't be smug. …All right, be a little smug." }[w]);
  } else { await say(w, { roz: "Sap. …Me too. Pass the bottle.", bram: "Aye. Same. Get some sleep, I'll keep the watch. I'm good at it now.", vesper: "And I you. Look at us. Two consenting adults, expressing a sentiment. Horrible. Goodnight." }[w]); }
}

async function ending(kind) {
  const F = G.F, n = starterName(), L = F.lover, slides = [];
  if (kind === 'burn') slides.push('You hold your lantern to the corner of the Ledger. It burns the way dry leaves do: all at once, as if it had wanted to.', 'Across Aldermere, leashes go slack. The newest of them stumble and are suddenly standing on two feet, naked, furious, and alive. The older ones simply stop, and look up, and are gone like breath off a window.', `${n} stays longer than he should be able to. For a moment there he is: Maddock, terrible beard and all. "Nine hundred crowns," he says. "You had better have been worth it." He looks at you. "Yeah," he says. "All right." Then you are holding nothing.`);
  if (kind === 'sign') slides.push('You sign. It takes a long time; there is a lot of it. Four hundred years of other people\'s bad winters, in your handwriting.', 'Everyone wakes up. All of them. The baker, the chandler, the schoolteacher. They walk up out of the dark in a line that takes three days to pass.', `Maddock is the last. He is shouting before he has finished having a mouth. He is still shouting when the fur reaches your wrists. "I do NOT," he yells, "pay off your debts so you can do THIS—"`, 'They say there is a tallyman on the King\'s Road these days who collects nothing at all. He has a beast with him. There is no leash on it. He argues with it constantly, and saves it the best blanket.');
  if (kind === 'chair') slides.push('The chair is warm. The dragon is right about that. The dragon, it turns out, is right about a number of things, until you have it melted down.', 'You are a better master than it was. You lower the rate. You knock before you take them. Everybody says how much fairer it is now.', `${n} still sleeps at the foot of the chair. He doesn't lean on you any more. You could order him to. One winter, you do.`);
  if (kind === 'foreclose') slides.push('"Forty thousand crowns," you read, "at four per cent, compounded for three hundred years." You show it the number. It is a very long number. The dragon looks at it the way Hob Arrowsmith once looked at you.', 'It defaults. The Ledger turns on it like a dog that has finally remembered who kicked it. The great wings fold, and fold, and fold. When the light goes out, there is a small gold lizard on the floor, blinking. It bites you. It has no teeth.', 'And the hoard was never the dragon\'s to spend, so neither was anyone it bought with it. Every contract is void from the very first page. All of them. They wake up. All of them wake up.', 'Maddock Fenn sits up on a pile of coins, five years late and without a stitch on. "Right," he says. "First of all: you have been scratching my belly." You both agree never to speak of it. Then he hugs you so hard that something clicks.', 'Baron Ossric is paid in full. He has the invoice framed, and hung in his tomb, where he can see it.');
  if (F.hob === 'took') slides.push(kind === 'sign' || kind === 'foreclose' ? 'Hob Arrowsmith goes home. He walks past you without a word. You put the seed in his hand. He plants it.' : 'You plant the seed yourself, on an empty farm outside Mossgate. Elsie watches from the road. She does not come any closer, but she stays until you have finished.');
  else if (F.hob) slides.push(`Hob Arrowsmith names a turnip after you. It wins second place at the fair. He is still angry about it.`);
  if (F.held) slides.push('Forty people from the abbey put a plank over a tavern door in Port Grievance. It says THE LEFT SIDE\'S MINE. Bram drinks there free. Bram drinks water.'); else if (F.bramDead) slides.push('There is a stone on the west dock at Port Grievance. It reads: SIR BRAM HOLLOWAY. HE CAME BACK. Every Thursday, someone leaves a haddock.'); else if (F.abbey === 'register') slides.push(kind === 'sign' || kind === 'foreclose' ? 'The forty from the bell tower come home. Bram counts them off the cart himself, twice. Afterwards he nods at you. It is not forgiveness. It is a nod.' : 'Bram takes the register and leaves without a goodbye. He spends the rest of his life visiting every family in it. He tells them the truth, including your part.');
  if (F.crane === 'told') slides.push(kind === 'burn' ? 'Sella Crane had four minutes with her husband, there at the end. She says it was enough. She says it every day.' : kind === 'chair' ? 'Sella Crane and a gryphon were seen flying west, over the border, and did not come back. You signed the warrant. You never sent it.' : 'Sella Crane resigned by post. Her husband has opened a clock shop. All the clocks run late, on purpose.'); else slides.push('Sella Crane was never seen in uniform again. Sometimes, in the clockmakers\' quarter, a woman stands at a shuttered window and straightens a collar that isn\'t there.');
  const fg = F.forgiven || 0; if (fg) slides.push(`You had already torn up ${fg} contract${fg > 1 ? 's' : ''} by your own hand, before anybody made you. ${fg > 1 ? 'They were' : 'It was'} the first line in the new book.`);
  if (L) slides.push(kind === 'sign' ? { roz: 'Roz keeps a stool at the end of the bar with a rug under it. If anyone asks, she says it is for the dog. If anyone laughs, she breaks their nose.', bram: 'Bram walks the King\'s Road on his days off. He brings a brush. He talks the whole way there, and all the way back.', vesper: 'Vesper is drafting something. It is nine hundred pages so far. The first line is: "In the matter of getting you back."' }[L] : kind === 'chair' ? { roz: 'Roz left you a note. It says, "You owe me a chandelier." It does not say anything else.', bram: 'Bram stood in front of your chair for a long time. Then, at last, he stepped aside.', vesper: 'Vesper read the terms of your rule twice, coughed up one last coin, and set it on your desk. "For your trouble," they said.' }[L] : { roz: 'The Swollen Goat has a new sign, a new chandelier, and two names over the door. You are still, technically, barred. It doesn\'t seem to stop you getting upstairs.', bram: 'You and Bram took a house by the water. It has one bed, nine buckles on the hook by the door, and a haddock in a bowl who is treated with great respect.', vesper: 'Vesper\'s bath, it turns out, is extremely large. The jars have been moved to another room. They kept making remarks.' }[L]);
  const title = { burn: 'Ending: Paid in full', sign: 'Ending: The co-signer', chair: 'Ending: Under new management', foreclose: 'Ending: Foreclosure' }[kind];
  await showEnding(title, slides);
}
