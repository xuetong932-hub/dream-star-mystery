// Seams between the walk-in rooms and the mystery story. The rooms call these;
// the story (story/game.js) fills them in when a case is being played. With no
// story running they keep the rooms exactly as they were (free exploring).
export const hooks = {
  active: false,
  npcVisible: (_key) => true,               // hide the NPC the player is playing, or the dead
  lineFor: (_key) => null,                  // speech-bubble line override
  decorate: (_roomId, _g, _ctx) => null,    // → { items: [{anchor, reach, label, onUse}], tick?(t) }
  canTalk: (_key) => true,                  // story mode: may this NPC be talked to now?
  onTalk: (_key, _title) => {},             // E / click on an NPC
  freeAct: (_key) => null,                  // free exploring: button label if this NPC offers something (a minigame)
  seatAct: (_tag) => null,                  // free exploring: {label, onUse} offered while sitting on a tagged seat
  silent: () => false,                      // a minigame with its own music is open: the BGM fades out
  game: () => null,                         // a minigame with its own BGM track is open ('kitchen')
  modal: () => false,                       // a story panel is open: freeze movement & keys
  memory: () => '',                         // a memory flash for the loading screen
  playerBody: () => null,                   // NPC model key the player walks around as (null = sailor)
  focus: (_f) => {},                        // set by the rooms: {pos, look} close-up camera, or null
  project: (_v) => ({ x: 0, y: 0, behind: true }), // set by the rooms: world point → screen px
  chapter: () => 0,                         // the story's current chapter (0 = no case running), for the music
  titleOpen: () => false,                   // the story's title / role screen is showing
  replay: () => false,                      // a memory replay is running: doors, the map and Esc are off
};
