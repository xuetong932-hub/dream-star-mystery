// English version of dialogue.js — the same character sheets and
// conversations, step for step (same choices, same trust values).
const N = (t) => ({ k: 'n', t });
const P = (t) => ({ k: 'p', t });
const X = (t) => ({ k: 'x', t });
const C = (...opts) => ({ k: 'c', opts });
const O = (t, then = [], fx = {}) => ({ t, then, ...fx });
const T = (n, then) => ({ k: 't', n, then });
void P;

export const PROFILE_EN = {
  npc_bartender: { age: '28', from: 'Shanghai', look: 'red velvet waistcoat, black bow tie, an old scar on his left wrist', trait: 'Warm and chatty, remembers every guest\'s drink; hums a harp tune without noticing while he polishes glasses', likes: 'classic cocktails, rainy nights, quiet guests', secret: 'He is the son of the Morning Star\'s harpist. He was eight when his father went down with the ship. The harp was later raised from the wreck — and became part of Victor\'s "collection".' },
  npc_saree: { age: '34', from: 'Mumbai', look: 'a wine-red sari with gold trim, an old gold bangle on her wrist', trait: 'A former aromatherapist; soft-spoken, never angry — and somehow hard to get close to', likes: 'sandalwood, hot water, the half hour before sunset', secret: 'The bangle belonged to her sister, a nurse on the Morning Star, who gave the last life jacket to a child. There were enough lifeboats on that ship — they were only locked.' },
  npc_mariachi: { age: '43', from: 'Guadalajara, Mexico', look: 'black embroidered stage suit, wide sombrero, a colourful serape', trait: 'Warm and full of jokes, yet he drifts off every time he plays one particular slow song', likes: 'spicy margaritas, old love songs, stars', secret: 'Sewn into his serape is a photo of his fiancée Maria. She was sailing on the Morning Star to marry him the day it reached port; he waited all night on the pier with flowers, and got a list of the dead.' },
  npc_piper: { age: '34', from: 'Islay, Scotland', look: 'red-and-green kilt, bagpipes, red hair forever tangled by the sea wind', trait: 'Taciturn and afraid of water, yet he has spent his life at sea; nearly deaf in his left ear', likes: 'peaty whisky, foggy days, punctuality', secret: 'He is the only one who swam out from beside the Morning Star\'s locked lifeboats. He was fourteen. The locks were fastened by his father, the bosun, on the owner\'s orders — and the hearing then laid the wreck at his father\'s door.' },
  npc_elder: { age: '68', from: 'Dubai', look: 'black-and-gold robe, red-and-white keffiyeh, an old camera on his chest, a walking cane', trait: 'A retired news photographer, kind and funny, who loves telling the children stories', likes: 'sunsets, the smell of film, very sweet dates', secret: 'Twenty years ago he photographed the locked lifeboats at the dock. The court ruled the photo a fake, and he never worked again.' },
  npc_wine: { age: '24', from: 'Vienna', look: 'a bohemian maxi dress, golden curls, a glass of rosé always in hand', trait: 'Lively, loves to show off, holds her drink astonishingly well, and twists her ring when she lies', likes: 'jewellery, champagne, being noticed', secret: 'She owes a fortune in gambling debts. Victor\'s pearl is her only way out.' },
  npc_captain: { age: '52', from: 'Portsmouth, England', look: 'a crisp captain\'s uniform; he keeps touching the gold buttons on his cuff', trait: 'Strict and commanding, twenty years without a single accident; never stops in Mermaid Reef Bay', likes: 'punctuality, sea charts, the night watch alone', secret: 'At the Morning Star hearing, the second officer who gave false testimony was him.' },
  npc_business: { age: '45', from: 'London', look: 'blue three-piece suit, round glasses, sunglasses hanging at his chest, an old sea chart in hand', trait: 'Calls himself a travel writer; asks so many questions it makes people suspicious; never lets go of his notebook', likes: 'old newspapers, archives, other people\'s secrets', secret: 'He is really an insurance investigator, here to dig up the old accounts of the Morning Star.' },
  npc_chef: { age: '38', from: 'Naples, Italy', look: 'a tall white toque, a white chef\'s jacket with gold epaulettes, a long navy apron with a towel tucked in', trait: 'Loud and quick-tempered, always grumbling — but he always saves a bowl of hot soup for the crew who finish late', likes: 'tomatoes, sea salt, plates that come back licked clean', secret: 'The owner had already written his dismissal letter: when the maiden voyage ends, he is off the ship.' },
  npc_africa: { age: '7', from: 'Ghana', look: 'a colourful African-print dress, a head full of beaded braids', trait: 'A little detective fan bursting with curiosity, with very sharp eyes', likes: 'gold coins, puzzles, grown-ups\' secrets', secret: '' },
  npc_qipao: { age: '6', from: 'Suzhou', look: 'a pale-green qipao, a red Chinese-knot hair clip', trait: 'Quiet, loves drawing, and draws everything she sees', likes: 'coloured pencils, mermaid stories', secret: '' },
  npc_kimono: { age: '8', from: 'Kyoto', look: 'a pink cherry-blossom kimono and wooden geta', trait: 'Loves the theatre and remembers the time of every show', likes: 'the stage, the sound of bagpipes, dango', secret: '' },
  npc_egypt: { age: '7', from: 'Cairo', look: 'a blue-and-white dress, a turquoise headpiece', trait: 'Loves telling stories and sneaks out of her room when she cannot sleep', likes: 'stars, ancient legends, adventures', secret: '' },
};

export const DIALOGUE_EN = {
  npc_bartender: {
    1: [
      N('Good evening, and welcome to the Starlight Lounge. It\'s the maiden voyage — the first drink is on me.'),
      N('Let me guess — your first time on a ship this big?'),
      C(O('How can you tell?', [N('You looked at the sea before the drinks menu when you came in. Old hands only look at the menu.'), N('Try a "Deep-Sea Starlight": blue curaçao, rum and a pinch of sea salt — like tonight\'s sea.')], { trust: 1 }),
        O('Give me the strongest thing you\'ve got.', [N('The strongest… that\'d be the "Whirlpool". But take it slow — on some stretches of this route, it pays to keep a clear head.')]),
        O('I don\'t drink, thanks.', [N('Then I\'ll make you an alcohol-free "Mermaid" — coconut milk and butterfly-pea flower. It changes colour.'), X('The drink in the glass slowly turns from blue to purple.')], { trust: 1 })),
      N('By the way, the golden harp in the lounge is from the owner\'s collection. Have a look when you can — I polish it every day.'),
    ],
    2: [
      N('Come to see the harp too?'),
      N('It belonged to a musician on the Morning Star. They say on the night she sank, he played on deck until the very end.'),
      C(O('You seem to know a lot about it.', [N('…Bartenders hear a lot of stories.'), X('His hand pauses on the glass he is polishing.')]),
        O('Did the musician have a family?', [N('A son, I heard.'), N('(He sets the glass back on the shelf, very gently.) What became of the boy, nobody knows.')], { trust: 1 })),
      T(2, [N('You\'re a good listener. If anything… happens on this voyage, remember — the lounge lights are always on.')]),
    ],
    3: [
      X('Zhe looks pale. The glasses on the bar are lined up perfectly, as if they have just been rearranged.'),
      N('I heard about the owner… it\'s so sudden.'),
      C(O('Where were you during the blackout?', [N('Behind the bar all night. I never left it once. Ask the guests.')]),
        O('Are you all right? Your hand is shaking.', [N('…When the lights went out I broke a glass and cut my hand. It\'s nothing.'), X('He hides his left hand under the bar.')], { trust: 1 })),
    ],
    5: [
      N('The writer too… is this ship cursed?'),
      T(2, [N('If… if one day you find out certain things, could you hear a whole story first, before you decide what to think of a person?')]),
      C(O('What story?', [N('An eight-year-old waiting all night at the dock for a ship that was never coming back.'), N('…Never mind. I\'ve had too much to drink.')]),
        O('I will.', [N('Thank you.')], { trust: 1 })),
    ],
    7: [N('You\'ve called everyone here.'), N('Whatever you\'re going to say — I\'m ready.')],
  },

  npc_saree: {
    1: [
      N('Shh… listen. The sound of the water.'),
      N('This ship has the best spa I\'ve ever seen. They say the spring water is shipped in from a glacier, and kept at 41 degrees.'),
      C(O('Do you come to places like this often?', [N('I used to be an aromatherapist. Now I\'m an aromatherapist\'s guest.'), N('(She laughs softly.) Sometimes you have to change places to see clearly what you\'ve done.')], { trust: 1 }),
        O('That gold bangle is lovely.', [N('…It was my sister\'s.'), N('She said once she\'d saved enough, she\'d take me on a real big cruise ship.'), X('She turns away and scatters a handful of rose petals on the water.')], { trust: 1 }),
        O('I\'m just passing by.', [N('Then pass by slowly. Nobody on this ship is really just passing by.')])),
    ],
    3: [
      N('How awful… When the lights went out I was soaking in the hot spring, almost asleep from the heat.'),
      C(O('Can anyone confirm that?', [N('I was alone in the spa. Hot water, steam and me.')]),
        O('The hem of your sari is wet.', [N('This is a spa, darling. There\'s water everywhere.'), X('Her smile is perfect — perfect like a mirror that has just been wiped.')])),
    ],
    5: [
      N('Another one…'),
      T(2, [N('You know, when some people die, the whole world weeps for them. When others die, no one even remembers their names.'), N('My sister was one of the second kind.')]),
      C(O('How did your sister die?', [N('A shipwreck. Twenty years ago.'), N('She gave the last life jacket to a child she didn\'t even know.')], { trust: 1 }),
        O('What are you hinting at?', [N('I\'m not hinting at anything. I\'m just enjoying my hot spring.')])),
    ],
    7: [N('We\'re all here.'), N('Go on. I want to hear what you\'ve seen clearly.')],
  },

  npc_mariachi: {
    1: [
      N('¡Hola, amigo! Want a song? Tonight it\'s one after another, and free!'),
      C(O('Something lively!', [N('¡Claro!'), X('Carlos strikes the strings, and the whole lounge starts clapping along.')], { trust: 1 }),
        O('Something slower.', [N('A slow one…'), X('He plays a very tender song, and halfway through he suddenly stops.'), N('Sorry. I can never finish this one.')], { trust: 1 }),
        O('Your serape is unusual.', [N('This? My mother wove it.'), N('(He presses a corner of the serape without thinking.) My lucky charm is sewn inside.')])),
    ],
    3: [
      N('Before the blackout I played here for a whole hour — my fingers were nearly raw! Everyone saw me.'),
      C(O('Why play so long?', [N('Because… everyone loves listening!'), X('He laughs a little too loudly.')]),
        O('While you played, did you notice the bar?', [N('The bar? I play with my eyes closed, amigo. You listen to music with your heart.')])),
    ],
    5: [
      T(2, [N('Do you want to see my lucky charm?'), X('From his serape he takes a faded photo: a girl in a white dress standing on the deck of a big white ship.'), N('Her name was Maria. The ship was the Morning Star.')]),
      N('The wind is too strong tonight. My strings won\'t stay in tune.'),
      C(O('Are you all right?', [N('Not really. But I\'ll keep playing.')], { trust: 1 }),
        O('Where were you the night of the storm?', [N('Right here, playing alone till dawn. Nobody listened.')])),
    ],
    7: [N('If this is the last song…'), N('I hope it\'s sung for the right people.')],
  },

  npc_piper: {
    1: [
      N('…'),
      X('Ian is polishing his bagpipes. It takes him a while to look up.'),
      N('Nine o\'clock sharp, the Grand Theatre. Don\'t be late.'),
      C(O('Are you always this punctual?', [N('At sea, only the punctual survive.')], { trust: 1 }),
        O('Bagpipes are so loud.', [N('…My left ear doesn\'t hear well. If I play loud, at least I can hear myself.')], { trust: 1 }),
        O('You don\'t seem to like the sea.', [N('I hate the sea.'), N('But I can\'t leave it.')])),
    ],
    3: [
      N('I started on stage at nine sharp. The whole audience can vouch for me.'),
      C(O('Are you sure it was nine sharp?', [N('I went by the big clock.'), X('He doesn\'t look at you as he says it.')]),
        O('It was a wonderful show.', [N('…Thank you.'), N('The tune is called "Homeward". But some ships never come home.')], { trust: 1 })),
    ],
    5: [
      N('…I was the one who found him.'),
      N('The night of the storm I was rehearsing backstage when I heard a "thud" by the big clock — as if something had fallen from the boxes.'),
      N('I\'m afraid of heights. My legs were jelly. But I went over in the dark anyway. Arthur was lying beside the clock, clutching those pages.'),
      X('As he speaks, he glances up at the boxes without meaning to.'),
      T(2, [N('Do you know what it\'s like to be locked beside a lifeboat, watching the water rise inch by inch?'), N('I do. I learned when I was fourteen.'), N('My father locked them himself. He was the bosun; the owner told him to. Then he went back with a spanner, one latch after another — and the first gap he opened, he pushed me through.')]),
      C(O('You were on the Morning Star?', [N('…I didn\'t say anything.')]),
        O('Did you see anyone go up to the boxes?', [N('Someone in uniform. Tall. I only saw his back.')])),
    ],
    7: [N('It\'s time.'), N('This time, I hope the clock is right.')],
  },

  npc_elder: {
    1: [
      N('Young one, come and look at this sunset.'),
      N('I\'ve taken photographs all my life — wars, weddings, tsunamis. The most important one, nobody believed.'),
      C(O('What photograph?', [N('A photograph about a lock.'), N('(He smiles and pats his camera.) When you\'re old you\'ll understand. Some photographs outlive people.')], { trust: 1 }),
        O('Could you take one of me?', [X('Click.'), N('Lovely smile. I\'ll keep this one for you and give it to you when the voyage ends.')], { trust: 1 }),
        O('The children seem to love you.', [N('I tell them stories. Today\'s was about a mermaid and a shipwreck.'), N('Children are always readier than grown-ups to believe the truth.')])),
    ],
    3: [
      N('At 21:10 I photographed the owner from the restaurant window — standing at the window of his suite. The photo is on the table; you can have a look.'),
      C(O('Are you sure it was 21:10?', [N('A camera doesn\'t lie.'), X('He lays a hand on the camera, as if afraid it might say something.')]),
        O('Why were you photographing the owner?', [N('I photograph everything, child. Light, shadows, windows, people.')])),
    ],
    5: [
      N('Two now.'),
      T(2, [N('Twenty years ago, someone at the dock photographed the locked lifeboats. The court said the photo was a fake.'), N('The man who took it was me.')]),
      C(O('Where is that photo now?', [N('At the bottom of the sea. With the Morning Star.')], { trust: 1 }),
        O('Do you hate the owner?', [N('Hatred is a heavy thing. At my age, I can\'t carry it any more.'), N('…At least, I thought I couldn\'t.')])),
    ],
    7: [N('Let the last photograph be taken here.'), N('A picture of what the truth looks like.')],
  },

  npc_wine: {
    1: [
      N('Hi! Did you come on your own?'),
      N('Victor says when the maiden voyage is over, we\'re getting married. See this ring? Three carats!'),
      C(O('Congratulations!', [N('Thanks! Though he gives me everything — except a look inside his safe.'), N('There\'s a pearl in there called the "Mermaid\'s Tear", worth a hundred times my ring.')], { trust: 1 }),
        O('How long have you known each other?', [N('Three months! Isn\'t it romantic?'), X('She keeps twisting the ring on her finger.')]),
        O('Something seems to be on your mind.', [N('Me? Nothing\'s on my mind. (She drains her glass in one go.) Another one!')])),
    ],
    3: [
      N('I-I was drinking in the lounge all night. I never set foot in the suite!'),
      C(O('You seem very nervous.', [N('My fiancé is dead! Of course I\'m nervous!'), X('She twists her ring faster and faster.')]),
        O('Is the pearl still there?', [N('How should I know! I told you I never went in!')])),
    ],
    5: [
      N('Still investigating? Coming after me now, are you?'),
      C(O('I believe you didn\'t kill anyone.', [N('…Thank you. You\'re the first person on this ship to say that.'), N('Before he died I saw someone in a dressing gown in the corridor — but Victor\'s dressing gown… was being washed in my room.')], { trust: 2 }),
        O('Is there anything you haven\'t told me?', [N('No! I\'ve told you everything!')])),
    ],
    7: [N('I\'ve told you all I can.'), N('The rest is up to you.')],
  },

  npc_captain: {
    1: [
      N('Welcome aboard. I\'m Captain Edward. I\'ve sailed these waters for twenty years.'),
      N('The owner is unwell this evening and won\'t be joining the dinner. I hope you enjoy yourself.'),
      C(O('Twenty years? You must have seen a lot of storms.', [N('Storms aren\'t frightening. What\'s frightening is men who think they can control them.')], { trust: 1 }),
        O('Where will this ship be going?', [N('The tropical isles, Mermaid Reef Bay, the Whirlpool Strait… all the way to the glacier waters.'), N('We don\'t stop in Mermaid Reef Bay. Those waters aren\'t peaceful.')]),
        O('You look tired.', [N('A captain is never not tired.'), X('He touches the gold button on his cuff.')])),
    ],
    2: [
      N('The Morning Star? …That was twenty years ago. She sank right here in this bay. Forty-seven people never came back.'),
      C(O('How did she sink?', [N('She struck a reef. The lifeboat release gear failed. The hearing called it an accident.'), X('He turns to the radar and says no more.')]),
        O('Were you on that ship?', [N('…'), N('I was the second officer.'), N('I survived. That\'s all I can tell you.')], { trust: 1 })),
    ],
    3: [
      N('I\'ve sealed off the suite. No one leaves the ship until we dock.'),
      C(O('Where were you during the blackout?', [N('On the bridge. My first mate can vouch for me.')]),
        O('Who do you think did it?', [N('That\'s not for me to guess. My job is to bring this ship safely into port.')])),
    ],
    5: [
      N('Mr Arthur… a terrible shame. The seas must have been too rough — he must have lost his footing.'),
      C(O('Where were you the night of the storm?', [N('On the bridge. The whole time.')]),
        O('There\'s a button missing from your cuff.', [N('…Is there? I must have caught it somewhere.'), X('He puts his hands behind his back.')])),
    ],
    6: [
      N('The main engine has died and we\'re stuck in the fog. Stay away from the rails — that thing on the radar is no whale.'),
    ],
    7: [N('Everyone is here.'), N('Go on. Tell us what you found.')],
  },

  npc_business: {
    1: [
      N('Ah, hello! I\'m Arthur. I\'m writing a travelogue of this route.'),
      N('(He opens his notebook.) Have you heard of the Morning Star? She sank in the bay we pass tomorrow.'),
      C(O('A little.', [N('Really? Do you know the details of the hearing back then? Who testified?'), N('…Sorry, occupational hazard. Writers are always too curious about a story.')], { trust: 1 }),
        O('Never heard of it.', [N('What a pity. There may be quite a few people on this ship who know more about her than you do.')]),
        O('You ask a lot of questions.', [N('Ha, asking questions is my job.'), X('He pushes up his glasses and writes something in his notebook.')])),
    ],
    3: [
      N('A murder? …Well, now my book has plenty to write about.'),
      T(1, [N('Between you and me: I\'m looking into some old business too. Once I\'ve got to the bottom of it, I\'ll tell you.'), N('If anything happens to me — go and read my manuscript.')]),
      C(O('What are you looking into?', [N('A lie from twenty years ago.'), N('With the owner dead, a certain someone has no one left to protect him. I can\'t say who yet.')], { trust: 1 }),
        O('Who do you suspect?', [N('Everyone. Including you.'), N('Don\'t take it badly — it\'s a good habit.')])),
    ],
  },

  npc_chef: {
    1: [
      N('Hey, lost? This is the kitchen — guests don\'t usually come back here.'),
      N('I\'m Marco, head chef of the Dream Star. From Naples.'),
      C(O('Smells wonderful — what are you cooking?', [N('Seafood chowder! The owner\'s rule — every night at half past eight, a bowl of chowder goes up to his room as a late supper. Ten years, never changed.'), N('Here, have a taste. (He offers you a little spoonful.) Well?')], { trust: 1 }),
        O('Can anyone just walk into the kitchen?', [N('By the rules, only kitchen staff. But at delivery time, waiters, bartenders — anyone might come to pick up a tray.'), X('He shrugs.')]),
        O('You look busy.', [N('Maiden-voyage night, six hundred dinners! I wish I had eight hands.')], { trust: 1 })),
      N('(He lowers his voice.) The owner is very particular. How long I\'ll keep this job, who knows.'),
    ],
    3: [
      X('The kitchen is a mess. Marco sits on an upturned stockpot, his toque clutched in his hands.'),
      N('They\'re saying… the owner died after eating my late supper?'),
      C(O('Did you take the chowder up yourself?', [N('O-of course I did. I made it myself and took it up myself.'), X('He answered too quickly.')]),
        O('Calm down. Take it slowly.', [N('The order came in at half eight — seafood chowder, same as every day. I swear there was nothing wrong with that soup.'), N('Every dish from this kitchen has a sample kept. Go and check!')], { trust: 1 })),
    ],
    4: [
      N('You again? The kitchen\'s been turned upside down three times already.'),
      C(O('Is it true the owner was going to fire you?', [N('Wh-who told you that?'), X('He shoots a quick glance at the crumpled cloth on the prep island.')]),
        O('Is that night\'s chowder still in the sample fridge?', [N('Yes! Every dish is kept chilled for 48 hours — that\'s the rule. I want to prove I\'m innocent more than anyone.')], { trust: 1 })),
      T(2, [N('…The truth is, that night it wasn\'t me who took the tray up. But if I say so, I\'m the first one out of a job.')]),
    ],
    5: [
      N('…Mr Arthur\'s gone too. He was fine last night.'),
      N('Close to midnight he phoned down for a hot chocolate, to be brought to a box on the theatre\'s upper level.'),
      N('I made it right in front of him. He drank some, said my hot chocolate beat London\'s, and told me he was waiting for someone.'),
      C(O('Who did you see on your way back down?', [N('At the foot of the stairs… I passed the captain. He was in a hurry, cap pulled down low, didn\'t even say hello.'), X('Marco freezes as soon as he has said it.')], { trust: 1 }),
        O('After the hot chocolate, did he seem odd at all?', [N('No! Wide awake, scribbling away in his notebook.'), N('Not like with the owner — this time you can\'t pin it on my kitchen, can you?')])),
    ],
  },
  npc_africa: {
    1: [N('We\'re racing to see who finds the gold coin in the fountain first!'), C(O('I\'ll help you look!', [X('You search by the fountain for a while, and you find a shiny coin.'), N('Wow! Are you a detective?')], { trust: 1 }), O('Careful you don\'t fall in.', [N('As if I would!')]))],
    4: [
      N('I saw it! Just before the blackout, a man in a dressing gown ran down the corridor, really fast!'),
      C(O('Do you remember what he looked like?', [N('He kept his head down, I couldn\'t see his face.'), N('But he was wearing work shoes — black, shiny ones — not slippers!')], { trust: 1 }),
        O('Are you sure it was a dressing gown?', [N('Sure! With gold stripes, just like the one hanging by the owner grandpa\'s door!')])),
    ],
  },
  npc_qipao: {
    1: [N('Come and make a wish at the fountain too~'), C(O('What did you wish for?', [N('I wish I could see a real mermaid!'), N('I\'ve drawn lots of mermaids — here, you can have one!')], { trust: 1 }), O('If you say your wish, it won\'t come true.', [N('Oh! Then I won\'t say it!')]))],
    4: [N('What Ama said is true — that man nearly bumped into me.'), N('I drew him… but I only drew his back.'), X('The man in the drawing is wearing a pair of black work shoes.')],
  },
  npc_kimono: {
    1: [N('The show\'s about to start — we came early for good seats!'), C(O('You love the bagpipes?', [N('Yes! Uncle Ian plays the best, and he\'s always on time.')], { trust: 1 }), O('How long until it starts?', [N('Nine o\'clock sharp! I\'ve been watching the big clock.')]))],
    4: [N('That day, before the show, Uncle Ian kept staring at the big clock.'), N('But my watch was way behind the big clock… I thought my watch was broken.')],
  },
  npc_egypt: {
    1: [N('I heard there\'s a Scottish bagpipe show tonight. I can\'t wait!'), C(O('Do you like stories?', [N('Yes! Grandpa Hamid\'s mermaid stories are the best.')], { trust: 1 }), O('Go to bed early, OK?', [N('But I can\'t sleep…')]))],
    5: [N('The wind was so strong last night… I couldn\'t sleep, so I sneaked out to look at the sea.'), N('I saw the captain going towards the boxes all by himself, really fast.'), C(O('Are you sure it was the captain?', [N('Sure! His cap had a gold badge on it.')], { trust: 1 }), O('Have you told anyone else?', [N('No… I was scared of getting told off. You\'ll keep it secret, won\'t you?')]))],
  },
};
