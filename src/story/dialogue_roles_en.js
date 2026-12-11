// English version of dialogue_roles.js — how the passengers and crew talk to
// the captain, the bartender or the musician. Same structure, step for step.
const N = (t) => ({ k: 'n', t });
const X = (t) => ({ k: 'x', t });
const C = (...opts) => ({ k: 'c', opts });
const O = (t, then = [], fx = {}) => ({ t, then, ...fx });

export const ROLE_DIALOGUE_EN = {
  // ======================= you are the captain =======================
  captain: {
    npc_chef: {
      1: [N('Captain! Come down to the kitchen yourself?'), N('Six hundred dinners tonight and not one will go wrong — and the owner\'s late supper goes up at half past eight on the dot.'),
        C(O('Good work, Marco.', [N('Hearing that from you is enough!')], { trust: 1 }), O('Has the owner had complaints about you lately?', [N('…You\'ve heard too?'), X('He scrubs hard at the stove and says nothing more.')]))],
      5: [N('Captain…'), N('Last night, when I took Mr Arthur his hot chocolate, I ran into you at the foot of the stairs on my way down.'),
        C(O('I was only doing my rounds.', [N('…Yes, yes. Rounds.'), X('He lowers his head and won\'t look at you.')]), O('Who have you told about this?', [N('N-no one yet…'), X('He clutches his apron and takes half a step back.')]))],
    },
    npc_bartender: {
      1: [
        N('Good evening, Captain. First night of the maiden voyage — it\'s rare to see you down here.'),
        N('The usual? Black coffee, no sugar — you never drink before the night watch.'),
        C(O('I\'ll make an exception tonight. Something light.', [N('Then a "Homeward": gin and tonic with a slice of lemon.'), N('…But Captain, Mermaid Reef Bay — you really won\'t stop the ship there?'), X('His hand pauses on the glass for a moment.')], { trust: 1 }),
          O('The usual.', [N('Of course.'), X('He slides the coffee over. Under the cup is a napkin with a harp doodled on it.')]),
          O('All well in the lounge?', [N('All well. The guests are happy, and Carlos plans to sing till midnight.')], { trust: 1 })),
        N('By the way, that golden harp is from the owner\'s collection. He said he wanted something from the Morning Star to go to sea again with this ship.'),
      ],
      2: [
        N('Come to see the harp too, Captain?'),
        N('It belonged to a musician on the Morning Star. You were… on that ship back then, weren\'t you?'),
        C(O('I was the second officer.', [N('(His hand stops on the glass.) …Then you must remember — in those last minutes, someone on deck was playing.'), X('He sets the glass back on the shelf, very gently.')], { trust: 1 }),
          O('Who told you that?', [N('Guests in the lounge talk about everything.'), N('Bartenders hear a lot of stories.')])),
      ],
    },
    npc_saree: {
      1: [
        N('Captain? You come to the spa too?'),
        N('Spring water kept at 41 degrees, shipped in from a glacier — that\'s what your brochure says. I measured it. Not a degree off.'),
        C(O('If you need anything, just ask the crew.', [N('Thank you. Your crew are very attentive.'), N('(Softly.) Especially the ones who… have been at sea for many years.')]),
          O('That gold bangle is lovely.', [N('…It was my sister\'s. She used to work on a ship too. A nurse.'), N('You must have known a lot of ships\' nurses, Captain?'), X('She holds your gaze for a while before she turns to scatter the petals.')], { trust: 1 }),
          O('Enjoy your voyage.', [N('I will. I\'ve waited many years for this voyage.')])),
      ],
    },
    npc_mariachi: {
      1: [
        N('¡Capitán! You\'ve finally come to hear me sing!'),
        C(O('Something lively.', [N('¡Sí, señor!'), X('Carlos strikes the strings, the whole lounge claps along, and someone raises a glass to you.')], { trust: 1 }),
          O('Something slower.', [X('He plays a very tender song, and halfway through he stops.'), N('Sorry, Captain. I can never finish this one.'), N('It\'s about a ship that never made it to port.')], { trust: 1 }),
          O('Thank you for tonight.', [N('My pleasure! For the Dream Star\'s maiden voyage I could play till dawn.'), X('He presses a corner of his serape without thinking.')])),
      ],
    },
    npc_piper: {
      1: [
        X('Ian straightens up the moment he sees you.'),
        N('Captain. Nine sharp, Grand Theatre. The programme\'s with the purser.'),
        C(O('Are you always this punctual?', [N('Rule of the sea, sir: only the punctual survive.')], { trust: 1 }),
          O('You don\'t seem to like the sea.', [N('I hate the sea, sir.'), N('But I\'ll never be free of it.')]),
          O('Good luck with the show.', [N('Thank you, sir.'), X('He bends over his pipes and doesn\'t look at you again.')])),
      ],
    },
    npc_elder: {
      1: [
        N('Captain. I\'ve heard a great deal about you.'),
        N('Twenty years ago I saw you at a dock — you were second officer then, only two stripes on your cuff.'),
        C(O('You must have me mixed up with someone.', [N('Perhaps. Old men have poor memories.'), N('But photographs don\'t.'), X('He pats the old camera on his chest.')]),
          O('Are you a journalist?', [N('A retired news photographer. Wars, weddings, tsunamis.'), N('The most important one, nobody believed.')], { trust: 1 }),
          O('Enjoy your voyage.', [N('I will. I\'ve waited twenty years for the sunsets on this sea.')])),
      ],
    },
    npc_wine: {
      1: [
        N('Captain! Perfect timing — Victor won\'t come out again, says he\'s unwell.'),
        N('See this ring? Three carats! We\'re getting married as soon as the maiden voyage ends — you\'ll be our witness!'),
        C(O('Congratulations.', [N('Thanks! Though he gives me everything — except the code to his safe.'), N('You\'re the captain, you can open every door, right? Just kidding!'), X('She keeps twisting the ring on her finger.')], { trust: 1 }),
          O('Is the owner seriously ill?', [N('He says he\'s just tired, holed up in his suite on his own.'), N('It\'s his maiden voyage, and he\'s the one hiding away.')], { trust: 1 }),
          O('Go easy on the drink.', [N('Captain, you\'re as much of a killjoy as Victor! Another one!')])),
      ],
    },
    npc_business: {
      1: [
        N('Captain! At last. I\'m Arthur, writing a travelogue of this route.'),
        N('(He opens his notebook.) I hear you served on the Morning Star as a young man? You attended the hearing too, I suppose?'),
        C(O('That was a long time ago.', [N('Yes, twenty years. But some stories — the longer it\'s been, the more people want to know the ending.'), X('He writes something in his notebook.')]),
          O('Are you a writer or a reporter?', [N('Ha, a writer, a writer. Occupational hazard, forgive me.'), X('He pushes up his glasses. The smile doesn\'t reach his eyes.')], { trust: 1 }),
          O('This isn\'t the place to discuss it.', [N('Of course, of course. Another day, when you\'re less busy.')])),
      ],
    },
    npc_africa: {
      1: [N('Wow! The captain! Captain, is there treasure hidden on the ship?'), C(O('There\'s some in the fountain.', [X('You search by the fountain for a while, and she finds a shiny coin.'), N('There really is! Captain, you\'re amazing!')], { trust: 1 }), O('Careful you don\'t fall in.', [N('Aye aye, Captain!'), X('She gives you a wonky sailor\'s salute.')]))],
    },
    npc_qipao: {
      1: [N('Captain, have you ever seen a mermaid?'), C(O('Once.', [N('Really?! What did she look like?'), N('I\'ve drawn lots of mermaids — have one! Will you hang it on the bridge?')], { trust: 1 }), O('That\'s just a legend.', [N('…But Grandpa Hamid says mermaids remember every ship that ever sank.')]))],
    },
    npc_kimono: {
      1: [N('Hello, Captain! The show\'s about to start — we came early for seats!'), C(O('You love the bagpipes?', [N('Yes! Uncle Ian plays the best, and he\'s always on time.')], { trust: 1 }), O('How long until it starts?', [N('Nine o\'clock sharp! I\'ve been watching the big clock.'), N('Is your watch right, Captain?')]))],
    },
    npc_egypt: {
      1: [N('Captain, are there monsters in the sea at night?'), C(O('Not while I\'m here. Don\'t be scared.', [N('OK! Then I\'ll be brave enough to sleep tonight.')], { trust: 1 }), O('Go to bed early, OK?', [N('But I can\'t sleep… the waves are so loud.')]))],
      5: [
        N('The wind was so strong last night… I couldn\'t sleep, so I sneaked out to look at the sea.'),
        N('I saw someone in a uniform, with a gold badge on his cap, going towards the boxes, really fast…'),
        X('She looks up at your cap, then down again.'),
        C(O('Did you see his face?', [N('N-no… only his back.'), N('Captain, that wasn\'t you, was it?')], { trust: 1 }),
          O('Don\'t tell anyone about this.', [N('…OK. I won\'t tell anyone.'), X('She takes a small step back.')])),
      ],
    },
  },

  // ======================= you are the bartender =======================
  bartender: {
    npc_chef: {
      1: [N('Zhe! Borrowing lemons again? Have the bar\'s lemons grown legs?'), N('Take them, take them. Oh — the owner\'s late supper is ready at half eight. If you\'re passing, keep an eye on his glass of red for me, so I don\'t get an earful again.'), X('You take the lemons. Your fingertips go strangely cold.')],
      4: [N('Zhe… that night, it was you who came for the tray, wasn\'t it?'), N('You said you were taking the owner his red wine anyway. I was busy, so I let you take it.'),
        C(O('…I don\'t remember.', [N('Don\'t remember? You signed for it! It\'s right there in the log.'), X('Marco looks at you as if he has never seen you before.')]), O('I only set it down and left.', [N('…I hope so, Zhe. I really hope so.')]))],
    },
    npc_saree: {
      1: [
        N('Zhe? Not busy tonight, coming all the way to the spa?'),
        N('Save me a hot ginger tea. I\'ll come to the lounge after my soak.'),
        C(O('As usual, an extra slice of lemon?', [N('What a memory you have.'), N('(She studies you for a moment.) Have you been… sleeping well lately? That scar on your wrist is red again.')], { trust: 1 }),
          O('That gold bangle is lovely.', [N('You say that every time.'), N('It was my sister\'s. You know that.'), X('You don\'t remember when she ever told you.')], { trust: 1 }),
          O('I\'m just passing by.', [N('Nobody on this ship is just passing by, Zhe.')])),
      ],
    },
    npc_mariachi: {
      1: [
        N('¡Hermano! The bar is yours tonight, the stage is mine!'),
        N('First night of the maiden voyage — we have to make everyone forget the time.'),
        C(O('A lively opener.', [N('¡Claro!'), X('Carlos strikes the strings and the whole lounge starts clapping along.')], { trust: 1 }),
          O('How long are you planning to play tonight?', [N('A long time. A very long time.'), N('(Lowering his voice.) You stay behind the bar and do your thing, calm and easy.'), X('…What thing? For a moment you can\'t remember.')]),
          O('Your serape is unusual.', [N('Forgotten again? My mother wove it. My lucky charm is sewn inside.'), X('He presses a corner of the serape.')])),
      ],
      3: [
        N('Zhe, are you all right? You\'re white as a sheet.'),
        N('Before the blackout I played here for a whole hour — everyone saw, right?'),
        C(O('Why play so long?', [N('Because… everyone loves listening.'), N('Don\'t you know?'), X('He laughs a little too loudly.')]),
          O('Did you see me leave the bar?', [N('…I play with my eyes closed.'), X('He avoids your eyes.')])),
      ],
    },
    npc_piper: {
      1: [
        N('Zhe.'),
        N('Show starts at nine sharp. After it\'s over, the usual: a peaty whisky, no ice.'),
        C(O('I remember.', [N('…You\'ve looked unwell lately.'), N('Don\'t think too much. When it\'s time, the clock will tell us.')], { trust: 1 }),
          O('Are you always this punctual?', [N('You know I am. At sea, only the punctual survive.')])),
      ],
    },
    npc_elder: {
      1: [
        N('Zhe, my boy. A date milk, as sweet as you can make it.'),
        N('I\'ve taken photographs all my life. But the one I most wanted to take was of a little boy waiting for a ship at the dock.'),
        X('He looks at you as if he were looking at someone from long ago.'),
        C(O('You\'ve seen that boy?', [N('(He smiles and pats his camera.) Old men talk too much. Don\'t mind me.')], { trust: 1 }),
          O('Date milk coming right up.', [N('Good lad. I told the children the story of the mermaid and the shipwreck today — my throat\'s parched.')])),
      ],
    },
    npc_wine: {
      1: [
        N('Zhe! Another rosé!'),
        N('See this ring? Three carats! Victor says we\'re getting married when the maiden voyage ends.'),
        C(O('Congratulations. This one\'s on me.', [N('You\'re the best!'), N('Though he gives me everything — except a look inside his safe. The "Mermaid\'s Tear" in there is worth a hundred times my ring.')], { trust: 1 }),
          O('That\'s your fifth tonight.', [N('Are you my bartender or my mother?'), X('She keeps twisting the ring on her finger.')]),
          O('Something seems to be on your mind.', [N('Me? Nothing\'s on my mind. (She pushes the empty glass back.) Fill it up!')])),
      ],
    },
    npc_captain: {
      1: [
        N('Zhe. How is the lounge tonight?'),
        N('First night of the maiden voyage, lots of guests — keep a close eye. If anyone has too much, have the crew see them to their cabin.'),
        C(O('Yes, Captain.', [N('And — that harp is the owner\'s treasure. Don\'t let the guests touch it.')]),
          O('Won\'t you have one tonight, Captain?', [N('Night watch. I don\'t drink.'), X('He touches the gold button on his cuff.')], { trust: 1 }),
          O('Will we stop in Mermaid Reef Bay?', [N('No.'), N('Those waters aren\'t peaceful.')])),
      ],
    },
    npc_business: {
      1: [
        N('You\'re the bartender here? I\'m Arthur, writing a travelogue of this route.'),
        N('Have you heard of the Morning Star? They say a musician on board played right to the very end.'),
        C(O('Guests have mentioned it.', [N('Really? And what do the guests say?'), N('…Sorry, occupational hazard.'), X('He writes something in his notebook, but his eyes stay on your wrist.')]),
          O('What can I get you?', [N('A soda water. I have to keep a clear head — writers need good memories.')], { trust: 1 }),
          O('You ask a lot of questions.', [N('Asking questions is my job.'), X('He pushes up his glasses.')])),
      ],
    },
    npc_africa: {
      1: [N('Mister bartender! Do you have drinks for kids?'), C(O('I\'ll make you one that changes colour.', [X('You pour a butterfly-pea coconut milk. The blue slowly turns purple.'), N('Wow — it\'s magic!')], { trust: 1 }), O('There\'s a gold coin in the fountain.', [N('Really? I\'ll go and find it!')]))],
    },
    npc_qipao: {
      1: [N('Mister bartender, I drew you!'), X('The drawing shows someone polishing a glass, with a golden harp standing beside him.'), C(O('It\'s a lovely drawing.', [N('It\'s for you! Hang it on the bar, OK?')], { trust: 1 }), O('Why did you draw the harp?', [N('Because when you look at the harp, you look like you want to cry.')]))],
    },
    npc_kimono: {
      1: [N('Mister bartender, the show\'s about to start — aren\'t you going?'), C(O('I have to mind the bar.', [N('Then I\'ll watch it for you! It starts at nine sharp — I\'ve been watching the big clock.')], { trust: 1 }), O('You like the bagpipes?', [N('Yes! Uncle Ian plays the best.')]))],
    },
    npc_egypt: {
      1: [N('Mister bartender, do you know the mermaid story?'), C(O('A little.', [N('Grandpa Hamid says mermaids remember every ship that sank, and the name of every person on board.')], { trust: 1 }), O('Go to bed early, OK?', [N('But I can\'t sleep…')]))],
    },
  },

  // ======================= you are the musician =======================
  musician: {
    npc_chef: {
      1: [N('Carlos! Singing till midnight again? I\'ve saved you a bowl of soup — look after that voice.'),
        C(O('Thanks, Marco.', [N('Don\'t mention it. Just sing me a Neapolitan song some time.')], { trust: 1 }), O('No slow songs tonight.', [N('What a shame. Everyone in the kitchen loves that slow song of yours.')]))],
    },
    npc_bartender: {
      1: [
        N('Carlos, tonight\'s opening is all yours.'),
        N('The usual — spicy margarita, salt rim, light ice.'),
        C(O('Tonight I\'ll play one song after another.', [N('…Yes. Play for a long time.'), N('The longer the better.'), X('His hand pauses on the glass, then carries on polishing.')], { trust: 1 }),
          O('You don\'t look well.', [N('Headaches lately. It\'s nothing.'), N('Go on, the guests are waiting for you.')], { trust: 1 }),
          O('Has the harp been polished today?', [N('Every day.'), N('It belonged to a musician on the Morning Star.')])),
      ],
      2: [
        N('Come to see the harp too, Carlos?'),
        N('It belonged to a musician on the Morning Star. The day she sank, he played on deck until the very last moment.'),
        C(O('Musicians are like that.', [N('…Yes. Musicians always play to the end.'), X('You are both silent for a while. For some reason your chest feels tight.')], { trust: 1 }),
          O('Did he have a family?', [N('A son, I think.'), N('(He sets the glass back on the shelf, very gently.) What became of the boy, nobody knows.')])),
      ],
      3: [
        X('Zhe looks rather pale.'),
        N('Carlos… you\'ve heard about the owner, haven\'t you.'),
        C(O('Were you at the bar during the blackout?', [N('Yes. The whole time.'), N('While you were playing… didn\'t you see me?'), X('He looks at you as if waiting for you to say "I did".')]),
          O('What happened to your hand?', [N('I broke a glass when the lights went out. It\'s nothing.'), X('He hides his left hand under the bar.')], { trust: 1 })),
      ],
      5: [
        N('The writer too… is this ship cursed?'),
        N('Carlos, if one day you remember something — come to me first, will you?'),
        C(O('Remember what?', [N('…Nothing. I\'ve had too much to drink.')]),
          O('All right.', [N('Thank you, hermano.')], { trust: 1 })),
      ],
    },
    npc_saree: {
      1: [
        N('Carlos, will you sing that slow song tonight?'),
        N('Every time you sing it, we can hear it over in the spa.'),
        C(O('Only lively ones tonight.', [N('Good. Tonight… we need lively.')], { trust: 1 }),
          O('That gold bangle is lovely.', [N('My sister\'s.'), N('Isn\'t there someone sewn into your serape too?'), X('Without thinking, you press your hand to the serape.')], { trust: 1 }),
          O('I\'m just passing by.', [N('Nobody on this ship is just passing by.')])),
      ],
    },
    npc_piper: {
      1: [
        N('Carlos.'),
        N('I start in the Grand Theatre at nine sharp. Don\'t stop too early on your side — you\'ll keep the guests there.'),
        C(O('That\'s exactly my talent.', [N('…Yes. That\'s how it has to be.'), X('He glances at the big clock, then at you.')], { trust: 1 }),
          O('Shall we play something together?', [N('Bagpipes and guitar? …Next time. When all this is over.')])),
      ],
    },
    npc_elder: {
      1: [
        N('Carlos! The children all say your songs are the best.'),
        N('Come, let me take your picture — the way you look when you play.'),
        C(O('Go ahead — smile!', [X('Click.'), N('A good photo. I\'ll keep this one and give it to you when the voyage ends.')], { trust: 1 }),
          O('Don\'t photograph my serape.', [N('All right, all right. Some things shouldn\'t be photographed.'), N('I understand.')])),
      ],
    },
    npc_wine: {
      1: [
        N('Carlos! Sing me a love song!'),
        N('Victor says we\'re getting married when the maiden voyage ends — look, three carats!'),
        C(O('One for you and the owner.', [X('You play a light love song, and Ella twirls to the beat.'), N('So romantic! Though Victor gives me everything — except a look inside his safe…')], { trust: 1 }),
          O('How long have you known each other?', [N('Three months! Isn\'t it romantic?'), X('She keeps twisting the ring on her finger.')]),
          O('Go easy on the drink.', [N('Since when do singers worry about drinking! Another song!')])),
      ],
    },
    npc_captain: {
      1: [
        N('Mr Carlos. Thank you for tonight\'s performance.'),
        N('First night of the maiden voyage — the lounge\'s mood is in your hands.'),
        C(O('Don\'t worry, Captain, I\'ll play late into the night.', [N('Good.'), N('But after eleven, don\'t let guests linger on deck. The sea is rough around Mermaid Reef Bay.')]),
          O('What would you like to hear, Captain?', [N('…I don\'t listen to songs.'), X('He touches the gold button on his cuff, walks off two steps, then stops.'), N('If I must say — not the one about the shipwreck.')], { trust: 1 })),
      ],
    },
    npc_business: {
      1: [
        N('You\'re the singer? I\'m Arthur, writing a travelogue of this route.'),
        N('Lovely serape — I hear where you come from, people sew someone important into their clothes?'),
        C(O('It\'s just a lucky charm.', [N('A lucky charm. Hm.'), X('He writes something in his notebook.')]),
          O('You ask a lot of questions.', [N('Asking questions is my job.'), N('…Just as singing is yours.')], { trust: 1 })),
      ],
    },
    npc_africa: {
      1: [N('Mister singer! Do you know a treasure-hunting song?'), C(O('Here, I\'ll sing you one.', [X('You play a bouncy tune, and she spins around the fountain to the beat.'), N('I\'m going to find the gold coin in the fountain!')], { trust: 1 }), O('Careful you don\'t fall in.', [N('As if I would!')]))],
    },
    npc_qipao: {
      1: [N('Mister singer, do you know a mermaid song?'), C(O('I know one.', [X('You hum a few lines softly.'), N('I\'ve drawn lots of mermaids — have one!')], { trust: 1 }), O('I\'ll sing it for you next time.', [N('Pinky promise!'), X('She holds out her little finger and waits, very seriously.')]))],
    },
    npc_kimono: {
      1: [N('Mister singer! You sing in the lounge and Uncle Ian plays in the theatre — I want to hear both!'), C(O('Go and hear the pipes first — nine sharp.', [N('OK! I\'ve been watching the big clock.')], { trust: 1 }), O('Let me sing you one first.', [N('Yay!')]))],
    },
    npc_egypt: {
      1: [N('Mister singer, what is that slow song of yours about?'), C(O('About someone waiting for a ship to come back.', [N('Did the ship come back?'), C(O('It did — just many years late.', [N('Good!')]), O('(Say nothing)', [X('You don\'t answer.')]))], { trust: 1 }), O('Go to bed early, OK?', [N('But I can\'t sleep…')]))],
    },
  },
};
