// English text for 《竖琴弦上的血》 — "Blood on the Harp String". Everything
// that is not text (positions, chapters' rooms, who contradicts what…) comes
// from data_zh.js; only the words are replaced here.
import * as Z from './data_zh.js';

const merge = (base, over) => Object.fromEntries(Object.entries(base).map(([k, v]) => [k, over[k] ? { ...v, ...over[k] } : v]));

export const CONSPIRATORS = Z.CONSPIRATORS, SUSPECTS = Z.SUSPECTS, WITNESSES = Z.WITNESSES, VOYAGE_START = Z.VOYAGE_START;

export const CAST = merge(Z.CAST, {
  npc_bartender: { name: 'Zhe', role: 'Bartender' },
  npc_saree: { name: 'Priya', role: 'SPA regular' },
  npc_mariachi: { name: 'Carlos', role: 'Musician' },
  npc_piper: { name: 'Ian', role: 'Piper' },
  npc_elder: { name: 'Hamid', role: 'Photographer' },
  npc_wine: { name: 'Ella', role: 'The owner\'s fiancée' },
  npc_captain: { name: 'Edward', role: 'Captain' },
  npc_business: { name: 'Arthur', role: 'Travel writer' },
  npc_chef: { name: 'Marco', role: 'Head chef' },
  npc_africa: { name: 'Ama', role: 'Young traveller' },
  npc_qipao: { name: 'Xiaoman', role: 'Young traveller' },
  npc_kimono: { name: 'Sakura', role: 'Young traveller' },
  npc_egypt: { name: 'Nafi', role: 'Young traveller' },
});

export const PROFESSIONS = merge(Z.PROFESSIONS, {
  tourist: { name: 'Passenger', roleName: 'Detective',
    pitch: 'An ordinary passenger. You received an invitation to the maiden voyage signed by the shipowner himself — yet you cannot remember why you were invited.',
    reveal: ['You turn the invitation over and find a faded line in fountain pen: "See this ship clearly, for the forty-seven of the Morning Star."', 'The man who wrote it investigated that shipwreck twenty years ago — your father. That is why you are here: to find the truth.'] },
  bartender: { name: 'Bartender · Zhe', roleName: 'Mastermind (memory sealed)',
    pitch: 'The bartender of the Starlight Lounge. You mix a fine drink and you are a good listener — but lately you get headaches, and part of your memory is blank.',
    reveal: ['You remember now. You took that G string off your father\'s harp with your own hands.', 'The drugged glass of red wine — you carried it up yourself, with the late-supper tray from the kitchen. In those ninety seconds of darkness you stood behind him in the owner\'s dressing gown. The whole plan was yours.'] },
  captain: { name: 'Captain · Edward', roleName: 'Killer in the second case · next target of the five',
    pitch: 'Captain of the Dream Star, once second officer on a ship that sank twenty years ago. You command the whole ship, yet you always feel someone watching you from the shadows.',
    reveal: ['The page torn from the logbook has been in the inside pocket of your uniform all along.', 'On the night of the storm, it was you who pushed Arthur over the rail of the box. And the plan in the message bottle tells you: the next life they want is yours.'] },
  musician: { name: 'Musician · Carlos', roleName: 'Accomplice',
    pitch: 'The resident singer of the lounge. You carry a guitar and a colourful serape, and sewn into the serape is a photo of a girl nobody has ever seen.',
    reveal: ['The girl in the photo was your fiancée. She died on the Morning Star.', 'That night you played song after song without a single break — so that no one would notice one person missing from behind the bar.'] },
});

const CH = [null,
  { title: 'Chapter 1 · The Boarding Banquet', zone: 'Departure Harbour → Tropical Isles',
    story: ['The maiden night of the Dream Star. The Dome Restaurant blazes with light. The owner, Victor Grey, never appears — he leaves only a welcome card.', 'You move through the crowd. Everyone is smiling — but a few of those smiles look as if they have been rehearsed many times.'],
    goal: 'Read the welcome card in the Dome Restaurant, and talk to 4 passengers' },
  { title: 'Chapter 2 · The Harp in the Bay', zone: 'Mermaid Reef Bay',
    story: ['The ship sails into Mermaid Reef Bay. In the dusk, someone mentions the Morning Star, which sank here twenty years ago.', 'In the Starlight Lounge stands a harp left by the Morning Star\'s musician. Tonight it has been polished to an unusual shine.', 'An announcement crackles: "Ladies and gentlemen, at around nine tonight we pass through Whirlpool Strait. As our regulations require, the main circuit switches to backup power in the strait, and the ship will be dark for about ninety seconds. Please stay where you are — there is no cause for alarm."'],
    goal: 'Look at the harp in the Starlight Lounge, and hear the captain tell the story of the Morning Star on the bridge' },
  { title: 'Chapter 3 · Ninety Seconds of Darkness', zone: 'Whirlpool Strait',
    story: ['20:52 — the hull lurches as the Dream Star enters Whirlpool Strait. Just as the evening announcement said, the main circuit switches to backup power and the whole ship goes dark.', 'The darkness lasts ninety seconds. When the lights come back, a scream rings out from the owner\'s suite: Victor Grey lies on his bed, a thin line of blood across his throat. On the bedside table sits a half-eaten late supper.'],
    goal: 'Search the owner\'s suite and find 5 suspicious details — was he strangled, or poisoned?' },
  { title: 'Chapter 4 · Seven Statements', zone: 'Rock Maze → Lighthouse Isle',
    story: ['The captain orders a news blackout. No passenger may leave the ship.', 'Everyone has an alibi, and every alibi is as perfect as if it had been rehearsed. Your job is to question them one by one — and take them apart one by one.'],
    goal: 'Collect at least 6 clues (don\'t forget the ship\'s galley), and "present evidence" to the witnesses to break their statements — get 5 valid testimonies' },
  { title: 'Chapter 5 · The Night of the Storm', zone: 'Whale Trench → Sunken City',
    story: ['After dark a storm blows up, and the ship groans in the waves.', 'At midnight a dull "thud" echoes through the empty Grand Theatre. Ian the piper, rehearsing backstage, gathers his courage and gropes his way over in the dark — Arthur the travel writer lies beside the tall grandfather clock, clutching a few sodden pages of manuscript.'],
    goal: 'Examine the body and the manuscript by the clock, ask Ian who found him and the chef who brought him a late drink, then go to the bridge and the bow pool to find the real connection' },
  { title: 'Chapter 6 · The Kraken Strikes', zone: 'Kraken\'s Lair',
    story: ['The main engine suddenly dies, and the Dream Star drops anchor in the thick fog of the kraken\'s lair. On the radar, a huge shadow is closing in.', 'In the chaos, someone sees a mermaid push something up onto the bow deck.'],
    goal: 'Find what the mermaid brought, at the bow pool' },
  { title: 'Finale · Showdown on the Ice', zone: 'Glacier Waters',
    story: ['Ice floes slap against the hull, and snow falls on the water of the bow pool.', 'Everyone has been asked to gather by the pool. You know the answer is in your notebook — now, name the killers.'],
    goal: 'Go over your clues, then press "Accuse" in any room' },
];
export const CHAPTERS = Z.CHAPTERS.map((c, i) => (c ? { ...c, ...CH[i] } : c));

export const CLUES = merge(Z.CLUES, {
  welcome: { name: 'The Owner\'s Welcome Card', text: '"Welcome aboard the Dream Star. May the glory of the Morning Star live on in this ship. — Victor Grey." Beside the signature, someone has gouged a deep line into the card with a fingernail.' },
  harp: { name: 'The Morning Star\'s Harp', text: 'A golden harp with a plaque: "Relic of the Morning Star\'s musician · From the collection of shipowner Victor". Forty-seven strings, not one missing, polished spotless — someone loves it dearly. They say it was raised from the wreck in the bay.' },
  legend: { name: 'The Story of the Morning Star', text: 'The captain says: twenty years ago the Morning Star sank in Mermaid Reef Bay and 47 people died. The lifeboat release gear "failed by accident". He never once looked you in the eye as he said it.' },
  neck: { name: 'The Mark on the Neck', text: 'A very thin, very deep ligature mark with a spiral imprint along its edges — not a rope, but a metal string. There is fresh bruising all around it: he was still alive when it was pulled tight.' },
  tray: { name: 'The Unfinished Late Supper', text: 'A room-service tray on the bedside table: the seafood chowder only half eaten, the wine glass empty, a ring of fine white powder left at the bottom that smells faintly bitter. The order slip reads "20:30 Owner\'s Suite · Head chef Marco". There is no sign of a struggle on Victor at all — he was drugged first.' },
  bath: { name: 'The Bath at Full Heat', text: 'The bath is full of scalding water, and the steam reaches the bed. The room is several degrees warmer than outside — the body will cool more slowly.' },
  petals: { name: 'Rose Petals on the Rug', text: 'A few fresh red rose petals, the same kind scattered around the spa pool. Someone came here straight from the spa.' },
  safe: { name: 'The Empty Safe', text: 'The safe stands open and the pearl that was inside, the "Mermaid\'s Tear", is gone. The lock was not forced — whoever opened it knew the code.' },
  string: { name: 'A Missing String', text: 'On the Morning Star\'s harp, the thirty-second string — the G string — is gone. The ends are clean: it was removed with a tool, not snapped.' },
  ledger: { name: 'The Bar Ledger', text: 'Zhe\'s ledger runs to 20:40, and the next entry is 21:00. In the twenty minutes between, not a single drink was sold — and at that time Carlos was playing and the lounge was packed.' },
  clock: { name: 'The Theatre Clock', text: 'The theatre\'s grandfather clock runs a full 15 minutes ahead of ship\'s time. On the adjusting knob behind the pendulum there is a fresh fingerprint.' },
  score: { name: 'The Altered Score', text: 'On Ian\'s performance score, the start time "21:00" has been crossed out and changed to "20:45". The handwriting is Ian\'s own.' },
  photo: { name: 'Hamid\'s Photograph', text: 'Timestamped 21:10: a figure in a dressing gown stands at the window of the owner\'s suite. He wears his watch on his right wrist — but Victor always wore his on the left.' },
  ama: { name: 'What Ama Saw', text: 'Ama says that shortly before the blackout she saw a man in a dressing gown run down the corridor: "He walked really fast, and he had work shoes on, not slippers."' },
  log: { name: 'The Ship\'s Log', text: '"20:52 Entered Whirlpool Strait; main circuit cut to backup power per regulations. 20:53:30 Power restored." — The real blackout came eight minutes earlier than the "nine o\'clock" everyone remembers.' },
  sample: { name: 'The Chowder Sample', text: 'By ship\'s rules, a sample of every dish is kept chilled for 48 hours. The sample of the 20:30 seafood chowder is intact and the poison test strip did not change colour — the soup was clean when it left the kitchen. The drug was in something else.' },
  ticket: { name: 'The Room-Service Log', text: '"20:42 Owner\'s Suite late supper · Seafood chowder ×1 — Collected by: Zhe (plus one glass of red wine, from the lounge)". The tray was not taken up by the kitchen — the bartender carried it himself.' },
  letter: { name: 'The Crumpled Dismissal Letter', text: 'A letter from Victor to head chef Marco, screwed into a ball and stuffed under a cloth on the prep island: "When the maiden voyage is over, you and your miserable menu can get off my ship." — Marco had a motive to kill.' },
  keycard: { name: 'The Keycard in the Oil Pouch', text: 'In Priya\'s essential-oil pouch there is a crew master keycard. The magnetic strip has fresh scratches — it was used tonight.' },
  pearl: { name: 'The "Mermaid\'s Tear"', text: 'Ella admits: during the blackout she opened the safe with the code Victor had once told her and stole the pearl. "But when I went in, he was already… he wasn\'t moving."' },
  body2: { name: 'The Body by the Clock', text: 'Arthur fell from a box high above and landed beside the theatre clock. Caught between his fingers is a gold button engraved with an anchor and laurels — a button from a captain\'s uniform. His lips are a normal colour, and the gold paint of the box rail is under his nails: he was awake and fought back, nothing like the drugged Victor.' },
  cocoa: { name: 'The Chef\'s Late-Night Testimony', text: 'Marco says: at 23:50 he took a hot chocolate up to Arthur\'s box himself and made it in front of him; Arthur drank some and praised it, wide awake, and said he was "meeting someone tonight — after that my job here is done". On his way down, Marco passed the captain at the foot of the stairs. — Two murders, done in completely different ways.' },
  manuscript: { name: 'The Sodden Manuscript', text: 'Arthur was no writer at all, but an insurance investigator. The last page of the manuscript reads: "The false witness at the Morning Star hearing: the then second officer, Edward." Below it, a freshly added line: "Grey is dead — the old case can\'t stay buried now. See Edward tonight: either he testifies, or when we dock this manuscript goes to the police."' },
  tornlog: { name: 'The Torn-Out Page', text: 'In the ship\'s log, the page for the night of the storm has been torn out. On the stub that remains is half a line: "0:10 Captain leaves the bridge on rounds".' },
  memorial: { name: 'The Morning Star Memorial Photo', text: 'Set into the pedestal is the brass plate of the Morning Star\'s lifeboat No. 3. Beside it is a yellowed photo from the first memorial after the wreck: five people on a pier, each holding a white lily — Zhe, Priya, Carlos, the boy Ian, and a middle-aged Hamid. Every one of them lost something on the Morning Star.' },
  bottle: { name: 'The Mermaid\'s Message Bottle', text: 'Inside the bottle is a plan that was never sent: "One, Victor — ninety seconds of darkness. Two, Edward — the glacier waters: get his confession on tape; if he won\'t talk, an \'accidental fall\'." It is signed with five initials: Z, P, C, I, H. On the back, in small writing: "Before the last day for a retrial. For the forty-seven."' },
});

const talk = (zh, en) => ({ ...zh, ...en, ...(en.testimony ? { testimony: { ...zh.testimony, ...en.testimony } } : {}) });
const TALK_EN = {
  npc_captain: {
    1: ['Welcome aboard. I\'m Captain Edward. I\'ve sailed these waters for twenty years.', 'Enjoy the banquet — the owner is unwell tonight and won\'t be coming.'],
    2: ['The Morning Star? …That was twenty years ago. She sank right here in this bay. Forty-seven people never came back.', 'The lifeboat release gear failed. The hearing called it an accident. (He turns to the radar and says no more.)'],
    3: ['I\'ve sealed off the suite. No one leaves the ship until we dock.', 'During the blackout I was on the bridge the whole time. My first mate can vouch for me.'],
    5: ['I was on the bridge all through the night of the storm.', 'Mr Arthur… a terrible shame. The seas must have been too rough — he must have lost his footing.'],
    6: ['The main engine has died and we\'re stuck in the fog. Stay away from the rails — that thing on the radar is no whale.'],
    7: ['Everyone is here. Go on — tell us what you found.'],
    testimony: { text: 'I was on the bridge throughout the blackout, and I never left the bridge on the night of the storm either.' },
    confront: {
      body2: ['That button… (Without thinking he touches his cuff — one button is missing there.) Plenty of the crew wear the same uniform.'],
      tornlog: ['The log… the spray soaked it, so I tore the page out to rewrite it. That\'s all.'],
      manuscript: ['(A long silence.) Twenty years. I thought that business had sunk to the bottom of the sea.', 'While Victor was alive, no one dared reopen that case. Now that he\'s dead… (He doesn\'t finish.)'],
      cocoa: ['…I was only doing my rounds. The stairs are open to everyone. (He doesn\'t look you in the eye.)'],
    },
  },
  npc_bartender: {
    1: ['Good evening. Care for a "Deep-Sea Starlight"? It\'s the maiden voyage — on me.'],
    2: ['The harp? Beautiful, isn\'t it. It belonged to a musician on the Morning Star. I polish it every day.'],
    3: ['I was behind the bar all night and never left it once. Ask the guests if you don\'t believe me.'],
    testimony: { text: 'I was at the bar all night and never left it once.' },
    confront: {
      ledger: ['Twenty minutes without a sale? At that time… everyone was listening to Carlos sing. Nobody ordered.'],
      string: ['The string? (His hand pauses on the glass.) Maybe some curious guest took it off to play with.'],
      ticket: ['…I just took a tray up for the kitchen on my way. I set it down and left — less than two minutes in all.', '(He hides his left hand under the bar.)'],
      tray: ['The red wine was the owner\'s own order. I only poured it. How would I know what was in the glass?'],
      memorial: ['(He sets the glass down, very softly.) That photo… where did you find it? My father played the harp on the Morning Star.'],
    },
  },
  npc_saree: {
    1: ['The spa on this ship is first class. They say the spring water is shipped in from a glacier.'],
    3: ['During the blackout? I was soaking in the spa, so hot I was nearly asleep.'],
    testimony: { text: 'Before and after the blackout I was soaking in the spa and never left it.' },
    confront: {
      keycard: ['A master keycard? One of the spa staff must have dropped it. I only picked it up.'],
      petals: ['Rose petals? There are roses all over this ship — not just in the spa.'],
      tray: ['(Her fingers pause on her gold bangle.) Herbs for sleep? The spa is full of them… but I never gave any to anyone.'],
      memorial: ['My sister was a nurse on the Morning Star. She gave the last life jacket to someone else.'],
    },
  },
  npc_mariachi: {
    1: ['¡Hola! What would you like to hear? I\'m here all night.'],
    3: ['Before the blackout I played in the lounge for a whole hour. Everyone saw me.'],
    testimony: { text: 'Before the blackout I played in the lounge for a whole hour, and everyone saw me.' },
    confront: {
      ledger: ['I kept playing… the longer I played, the less anyone looked at the bar. (He lowers his head and tunes a string.) I was only doing my job.'],
      memorial: ['(He touches his serape.) The girl in the white dress in that photo was going to marry me the day the Morning Star reached port.'],
    },
  },
  npc_piper: {
    1: ['At nine sharp I\'ll be playing a pipe tune in the theatre. Come and listen.'],
    3: ['I started on stage at nine sharp. The whole audience can vouch for me.'],
    5: ['I was the one who found him… he was lying beside the big clock.'],
    testimony: { text: 'I started on stage at nine sharp, and the whole audience can vouch for me.' },
    confront: {
      clock: ['The clock is fast? …Maybe I set it wrong.'],
      score: ['(He closes the score.) The start time was changed at the last minute. Someone told me to change it.'],
      memorial: ['I was fourteen that year. The lifeboat latches were locked shut. I swam out through a gap.', 'My father pushed me through that gap. He was the bosun; the owner told him to lock them. The hearing called it his "poor maintenance" — he has lain on the seabed with that name for twenty years.'],
    },
  },
  npc_elder: {
    1: ['The sunsets on this sea are beautiful. I\'ve taken photos all my life — and the most important one, nobody believed.'],
    3: ['At 21:10 I photographed the owner from the restaurant window, standing at the window of his suite. The photo is on the table — have a look.'],
    testimony: { text: 'At 21:10 I photographed the owner standing at his suite window — he was still alive then.' },
    confront: {
      photo: ['His watch on the right wrist? …I\'m old, my eyes aren\'t what they were. I didn\'t notice.'],
      log: ['The blackout was at 20:52? But my camera… (He glances at the camera, then puts it down.)'],
      memorial: ['Twenty years ago I photographed the locked lifeboats at the dock. The court said the photo was a fake.'],
    },
  },
  npc_wine: {
    1: ['Victor says when this maiden voyage is over, we\'re getting married. (She twists her ring.) He never lets me near his safe.'],
    3: ['I was drinking in the lounge all night. I never set foot in the suite.'],
    testimony: { text: 'I was drinking in the lounge all night and never set foot in the suite.' },
    confront: {
      safe: ['…Fine! I went in during the blackout and took the pearl. But when I went in, he wasn\'t moving any more! I swear I didn\'t kill him!'],
    },
  },
  npc_chef: {
    1: ['Welcome to the Dream Star\'s galley! Tonight\'s seafood chowder is my speciality — the owner has a bowl every night as his late supper.'],
    3: ['I made the owner\'s late supper… I never imagined anything like this could happen.'],
    4: ['You all suspect me, don\'t you? Fine — search the kitchen all you like!'],
    5: ['Last night Mr Arthur ordered a hot chocolate, and I took it up to his box… he was perfectly fine then.'],
    6: ['The main engine\'s dead — the cold store won\'t last long. Everyone, have something hot first.'],
    7: ['I\'m here too. I hope you\'ve found the right person.'],
    testimony: { text: 'The owner and I worked together for ten years and got on very well. I made that late supper myself and took it up myself — it never passed through anyone else\'s hands.' },
    confront: {
      letter: ['(He clenches his apron.) …Yes, he was going to fire me. But I\'m a cook, not a killer!', 'If I wanted to poison him, would I be stupid enough to do it in my own soup? Go and look in the sample fridge!'],
      ticket: ['…All right, Zhe came for the tray. He said he was taking the owner his red wine anyway.', 'I was busy with the desserts, so I let him take it. It\'s against the rules — I was afraid of losing my job, so I said I took it myself.'],
      sample: ['See? My soup was clean when it left the kitchen.', 'The problem wasn\'t the soup — it was the glass of wine that went up with the tray.'],
      tray: ['I made the soup, yes. But that wine glass isn\'t one of the kitchen\'s.'],
    },
  },
  npc_business: {
    1: ['I\'m writing a travelogue of this route. (He leafs through his notebook.) Have you heard of the Morning Star?'],
    3: ['A murder? …Well, now my book has plenty to write about. I\'m looking into some old business too — once I\'ve got to the bottom of it, I\'ll tell you.'],
  },
  npc_africa: {
    1: ['We\'re racing to see who finds the gold coin in the fountain first!'],
    4: ['I saw it! Just before the blackout, a man in a dressing gown ran down the corridor, really fast.', 'He had work shoes on, not slippers!'],
  },
  npc_qipao: { 1: ['Come and make a wish at the fountain too~'], 4: ['What Ama said is true — that man nearly bumped into me.'] },
  npc_kimono: { 1: ['The show\'s about to start — we came early for good seats!'], 4: ['That day, before the show, Uncle Ian kept staring at the big clock.'] },
  npc_egypt: { 1: ['I heard there\'s a Scottish bagpipe show tonight. I can\'t wait!'], 5: ['The wind was so strong last night… I saw the captain going towards the boxes all by himself.'] },
};
export const TALK = Object.fromEntries(Object.entries(Z.TALK).map(([k, v]) => [k, TALK_EN[k] ? talk(v, TALK_EN[k]) : v]));

export const DIARY = {
  tourist: {
    1: 'The invitation is signed Victor Grey. I don\'t know him — but he seems to know me.',
    3: 'Someone is dead. There seems to be something written on the back of the invitation in my pocket.',
    5: 'My father investigated the Morning Star. At last I understand why I am on this ship.',
  },
  bartender: {
    1: 'Another headache. I remember polishing that harp, and then… then it was morning.',
    3: 'There are water stains on the soles of my work shoes. But I was at the bar all night. Wasn\'t I?',
    4: 'The ledger is blank from 20:40 to 21:00, and my signature is in the kitchen\'s room-service log. Where was I for those twenty minutes?',
    5: 'I remember now. All of it.',
  },
  captain: {
    1: 'The owner insisted the maiden voyage pass through Mermaid Reef Bay. He wants to remind me of what I owe him.',
    3: 'He\'s dead. For twenty years he kept the Morning Star case buried for me — now no one can. Why are my hands shaking?',
    5: 'Arthur came to me tonight: testify, or the moment we dock the manuscript goes to the police. That manuscript… no one must ever see it.',
    6: 'My name is written in that message bottle.',
  },
  musician: {
    1: 'I dreamed of her again, in her white dress, standing on the deck of the Morning Star.',
    3: 'That night I played for an hour, until my fingers bled. Why did I play for so long?',
    5: 'Her photo is still in my serape. I know now why I had to keep playing.',
  },
};
export const MEMORY = {
  bartender: { 2: '…the cold of a harp string slides across your fingertips…', 3: '…the tray is heavy; white powder slowly dissolves in the red wine…', 4: '…the dressing gown is huge; its cuff covers your watch…' },
  captain: { 3: '…at the hearing, you raise your right hand and swear…', 5: '…the wind is strong, the rail is wet, he grabs your cuff…' },
  musician: { 3: '…keep playing, don\'t stop, don\'t stop…', 4: '…behind the bar, that spot stands empty for twenty minutes…' },
};

export const ENDINGS = {
  law: { title: 'The Law Ending · The Whole Truth',
    text: ['You named Zhe as the mastermind, and the captain too.', 'As Zhe was led away, the other four stepped forward one by one. The five avengers do not resist. They ask for only one thing: that the Morning Star case be heard again. Their own trial becomes the first time in twenty years the Morning Star comes before a court. Half a year later, the verdict of twenty years ago is overturned, Ian\'s father\'s name is cleared, and 47 names are carved anew on the memorial.'] },
  poirot: { title: 'The Poirot Ending · Two Answers',
    text: ['You hand over only the captain, and announce: "The owner was killed by an intruder, who has since jumped overboard."', 'The five stand by the pool for a long time without speaking. Hamid raises his camera and takes a photo of them together — the first in twenty years in which they are smiling.'] },
  fail: { title: 'The Failure Ending · Lost Beneath the Sea',
    text: ['You accused the wrong people.', 'At dawn the next day, the captain "accidentally falls overboard" in the glacier waters. Both cases, and the old Morning Star case with them, sink to the bottom of the icy sea.'] },
};
export const EPILOGUE = {
  tourist: { law: 'You hand your father\'s investigation report to the court.', poirot: 'You tear your father\'s report in two: one half you hand over, the other you throw into the sea.', fail: 'You will never know what your father wanted you to see clearly.' },
  bartender: { law: 'You hand the last string of your father\'s harp to the police, and give yourself up.', poirot: 'You go back to the bar and restring that harp, one string at a time.', fail: 'Your companions look at you as if at a stranger.' },
  captain: { law: 'You hand over the page from your uniform pocket. Twenty years of lies are finally over.', poirot: 'You are taken away when the ship docks by the glacier. The five watch you go, and no one says a word.', fail: 'On the deck in the glacier waters, you hear footsteps behind you.' },
  musician: { law: 'You lay the photo from your serape on the evidence table: "Her name was Maria."', poirot: 'That night you play a new song in the lounge, for the girl in the photo.', fail: 'You play alone at the stern until dawn, and no one comes to listen.' },
};
