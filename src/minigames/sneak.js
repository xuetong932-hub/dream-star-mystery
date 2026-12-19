// 潜行回忆 · a 2D top-down stealth minigame: walk from where you were to where it happened that
// night without being seen. Witnesses walk their rounds and look about; a cone on the floor shows
// what each one sees, and furniture blocks the view. Stand in a cone (in their line of sight) and
// their "?" fills up — full, and they have seen you (once per witness). Hold Shift to creep: you
// move slower but are noticed half as fast.
// Story mode: played as one of the killers inside their memory replay; the first time counts —
// unseen: suspicion −1, each witness who saw you: +1 (at most +2). Replays are practice.
// Free mode: unlocked after any ending and switched on by the player (it gives the story away);
// every level, with 1–3 stars.
import { T } from '../i18n.js';
import { play } from '../sfx.js';
import { startSide, SIDE_CSS, hideLabels } from './sneak_side.js';

const ON_KEY = 'dreamship.sneak.on', BEST_KEY = 'dreamship.sneak.best.v1';
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export const sneakOn = () => localStorage.getItem(ON_KEY) === '1';
export const setSneakOn = (on) => { try { on ? localStorage.setItem(ON_KEY, '1') : localStorage.removeItem(ON_KEY); } catch { /* full */ } };
// unlocked once the player has seen the truth (any ending); until then the title screen doesn't mention it
const UNLOCK_KEY = 'dreamship.sneak.unlocked';
export const sneakUnlocked = () => localStorage.getItem(UNLOCK_KEY) === '1';
export const sneakReady = () => sneakUnlocked() && sneakOn();

// ---------- the levels (a 16 × 10 floor; x right, y down; angles in degrees, 0 = right, 90 = down) ----------
// walls: [x, y, w, h, label?] block both walking and sight.
// wit: { name, icon, path: [[x, y], ...], loop (else back and forth), speed, wait (s at each point),
//        face (when standing), sweep (± degrees while standing), fov, range }
export const LEVELS = {
  zhe: {
    floor: 'floor_corridor.jpg', pt: 'npc_bartender', cover: 'cover_zhe.jpg',
    who: T('阿哲', 'Zhe'), icon: '🍹', room: 'suite_owner', time: '20:52', place: T('断电的走廊', 'The corridor in the blackout'),
    title: T('断电的九十秒', 'Ninety Seconds of Dark'),
    intro: T('灯灭了。九十秒之后，备用电源就会接上。从酒廊后门走到船东套房那扇虚掩的门——走廊里有人举着手电。',
      'The lights are out. In ninety seconds the backup power comes on. Get from the lounge back door to the owner\'s door, left on the latch — and there are torches in the corridor.'),
    ok: T('没有一道光落在你身上。你推开那扇虚掩的门。', 'Not one beam of light fell on you. You push open the door on the latch.'),
    seen: T('黑暗里，有一道手电光，在你身上停了一下。', 'In the dark, a torch beam rested on you for a moment.'),
    dark: true, limit: 90, start: [1.1, 8.9], goal: [14.5, 1.2, T('虚掩的门', 'Door on the latch')],
    // 横版（2.5D）：酒廊后门 → 套房走廊 → 船东套房那扇虚掩的门。x 是走廊上的米数。
    side: {
      len: 34, start: 1.4, goal: [31, T('虚掩的门', 'Door on the latch')], step: 'stepCarpet',
      props: [{ k: 'cart', x: 4.6 }, { k: 'pillar', x: 7.4 }, { k: 'sofa', x: 10.2 }, { k: 'alcove', x: 13.2 }, { k: 'palm', x: 16.4 },
        { k: 'pillar', x: 19.6 }, { k: 'sofa', x: 22.6 }, { k: 'alcove', x: 25.6 }, { k: 'cart', x: 28.2 }],
      wit: [
        { name: T('巡夜乘务员', 'Night steward'), body: 'npc_business', sil: true, light: 'torch', path: [6, 24], at: 11, speed: 1.05, wait: 2.2, look: true, range: 6.2, hear: 2.6 },
        { name: T('举着手机的乘客', 'Passenger with a phone light'), body: 'npc_wine', sil: true, light: 'phone', path: [14.6, 18.4], speed: 0.6, wait: 2.6, look: true, range: 3.0, hear: 2.0 },
        { name: T('值班服务生', 'Duty waiter'), body: 'npc_business', sil: true, light: 'candle', path: [33.2], face: -1, turn: [4.2, 3.4], range: 3.6, hear: 2.4 },
      ],
    },
    walls: [[0, 0, 13.6, 2.4], [15.4, 0, 0.6, 2.4], [2.2, 7.6, 13.8, 2.4],
      [3.2, 4.4, 1.2, 1.0, T('布草车', 'Linen cart'), 'cart'], [6.0, 2.4, 1.0, 1.5, T('立柱', 'Pillar'), 'pillar'], [6.0, 6.1, 1.0, 1.5, T('立柱', 'Pillar'), 'pillar'],
      [8.6, 4.2, 1.6, 1.4, T('沙发', 'Sofa'), 'sofa'], [11.4, 2.4, 0.9, 1.4, T('花架', 'Plants'), 'palm'], [11.4, 6.2, 0.9, 1.4, T('花架', 'Plants'), 'palm'], [13.1, 4.5, 0.9, 0.9, T('灯柱', 'Lamp'), 'lamp']],
    wit: [
      { name: T('巡夜乘务员', 'Night steward'), icon: '🔦', pt: 'crew_steward', path: [[2.6, 5.0], [12.4, 5.0]], speed: 1.2, wait: 1.6, sweep: 60, fov: 50, range: 4.2 },
      { name: T('值班服务生', 'Duty waiter'), icon: '🕯', pt: 'crew_waiter', path: [[15.3, 6.9]], face: 200, sweep: 45, fov: 48, range: 4.4 },
      { name: T('举着手机的乘客', 'Passenger with a phone light'), icon: '📱', pt: 'crew_passenger', path: [[10.6, 7.1], [10.6, 3.0]], speed: 0.8, wait: 2.2, sweep: 50, fov: 60, range: 3.0 },
    ],
  },
  priya: {
    floor: 'floor_spa.jpg', pt: 'npc_saree', cover: 'cover_priya.jpg',
    who: T('普丽娅', 'Priya'), icon: '🪷', room: 'suite_owner', time: '20:50', place: T('套房走廊', 'The suite corridor'),
    title: T('万能房卡', 'The Master Key'),
    intro: T('万能房卡就在你掌心里。从 SPA 那头走到船东套房门口，刷卡、把门虚掩上——别让任何人看见你站在那扇门前。',
      'The master key card is in your palm. Walk from the SPA end to the owner\'s door, swipe it and leave the door on the latch — and let no one see you standing at that door.'),
    ok: T('门锁「嘀」地轻响了一声。走廊里，没有人回头。', 'The lock gives a soft beep. No one in the corridor turns round.'),
    seen: T('有人看见了一个穿纱丽的背影，停在船东的门前。', 'Someone saw a woman in a sari stop at the owner\'s door.'),
    start: [1.1, 0.8], goal: [14.5, 9.2, T('船东套房', "Owner's Suite")],
    // 横版：SPA 那头 → 套房走廊 → 船东套房门口，按住 E 刷卡（要在门前站一会儿）
    side: {
      len: 34, start: 1.4, goal: [30.4, T('船东套房', "Owner's Suite")], swipe: 1.6, step: 'stepConcrete',
      paper: 0x50676a, startDoor: 'door_spa', alcoveDoor: 'door_spa',
      props: [{ k: 'cart', x: 4.4, label: T('毛巾车', 'towel cart') }, { k: 'plant', model: 'birdparadise', x: 7.4 }, { k: 'alcove', x: 10.4 },
        { k: 'pedestal', x: 13.2 }, { k: 'plant', model: 'moneytree', x: 16.0, h: 1.75 }, { k: 'cabinet', x: 19.0 }, { k: 'sofa', x: 22.0 },
        { k: 'alcove', x: 24.8 }, { k: 'palm', x: 27.4 }],
      wit: [
        { name: T('SPA 助理', 'SPA assistant'), body: 'npc_business', h: 1.65, sil: true, light: 'eyes', path: [9.0], face: -1, turn: [3.2, 2.8], range: 3.6, hear: 2.2 },
        { name: T('客房服务员', 'Housekeeper'), body: 'npc_business', h: 1.72, sil: true, light: 'eyes', path: [12, 26], at: 20, speed: 0.85, wait: 1.8, look: true, range: 3.8, hear: 2.4 },
        { name: T('艾拉', 'Ella'), body: 'npc_wine', light: 'eyes', path: [33.0], face: -1, turn: [3.6, 3.4], range: 4.0, hear: 2.2 },
      ],
      player: 'priya',
    },
    walls: [[2.2, 0, 13.8, 1.6], [0, 8.4, 13.6, 1.6], [15.4, 8.4, 0.6, 1.6],
      [4.0, 4.2, 8.0, 1.6, T('中庭花坛', 'Planter'), 'planter'], [2.8, 6.4, 1.0, 1.0, T('毛巾车', 'Towel cart'), 'towelcart'],
      [13.2, 2.6, 1.0, 1.0, T('雕塑', 'Statue'), 'statue'], [8.6, 6.9, 1.2, 1.5, T('展示柜', 'Cabinet'), 'cabinet']],
    wit: [
      { name: T('艾拉', 'Ella'), icon: '💍', pt: 'npc_wine', path: [[11.0, 7.9]], face: -95, sweep: 75, fov: 56, range: 4.0 },
      { name: T('客房服务员', 'Housekeeper'), icon: '🧹', pt: 'crew_housekeeper', path: [[3.0, 3.0], [13.0, 3.0], [13.0, 7.3], [3.0, 7.3]], loop: true, speed: 1.0, wait: 1.0, sweep: 40, fov: 58, range: 3.4 },
      { name: T('SPA 助理', 'SPA assistant'), icon: '🧴', pt: 'crew_spa', path: [[7.6, 2.0]], face: 90, sweep: 80, fov: 52, range: 3.0 },
    ],
  },
  hamid: {
    floor: 'floor_dining.jpg', pt: 'npc_elder', cover: 'cover_hamid.jpg',
    who: T('哈米德', 'Hamid'), icon: '📷', room: 'dining', time: '21:10', place: T('金色穹顶餐厅', 'Golden Dome Restaurant'),
    title: T('那张照片', 'The Photograph'),
    intro: T('21:10，阿哲会穿着船东的睡袍站到窗前。你得在那之前，悄悄走到窗边的拍照位——要是被人看见你在等这一刻，照片就成了笑话。',
      'At 21:10 Zhe will stand at the window in the owner\'s gown. Before that you must slip over to your spot by the window — if anyone sees you waiting for the moment, the photograph is worth nothing.'),
    ok: T('你举起相机。没有人注意到，你早就等在这里。', 'You raise the camera. No one noticed you had been waiting there all along.'),
    seen: T('有人记住了：拍照之前，那个老摄影师一直盯着窗户。', 'Someone remembered: before the photo, the old photographer had been watching that window.'),
    start: [0.7, 5.0], goal: [15.2, 1.0, T('拍照位', 'Your spot')],
    // 横版：餐厅门口 → 一张张宴会桌、喷泉 → 窗边的拍照位，站定等到 21:10（这几秒也不能被看见）
    side: {
      len: 35, start: 1.4, goal: [32.2, T('拍照位', 'Your spot')], wait: 5, waitAt: '21:10', window: true,
      stamina: { walk: 1 / 8, crouch: 1 / 5, regen: 1 / 3.5, rest: 3 },   // 老人家：正常走 8 秒、蹲着走 5 秒就得歇 3 秒 step: 'stepWood',
      paper: 0x5c4630, startDoor: 'door_dining', chandeliers: [10, 22.5],
      props: [{ k: 'table', x: 5.0 }, { k: 'palm', x: 8.2 }, { k: 'table', x: 11.4 }, { k: 'fountain', x: 15.6 }, { k: 'table', x: 20.0 },
        { k: 'pillar', x: 23.2 }, { k: 'table', x: 26.4 }, { k: 'plant', model: 'birdparadise', x: 29.6 }],
      wit: [
        { name: T('亚瑟', 'Arthur'), body: 'npc_business', light: 'eyes', path: [17.9], face: -1, turn: [5.0, 2.6], range: 5.4, hear: 2.0 },
        { name: T('服务生', 'Waiter'), body: 'npc_business', h: 1.76, sil: true, light: 'eyes', path: [3.2, 30.6], at: 25, speed: 1.3, wait: 1.0, look: true, range: 3.6, hear: 2.6 },
        { name: T('阿玛', 'Ama'), body: 'npc_africa', light: 'eyes', path: [12.6, 31.0], at: 14, speed: 1.6, wait: 0.8, look: true, range: 3.0, hear: 2.2 },
      ],
      player: 'hamid',
    },
    walls: [[6.0, 0, 3.0, 0.9, T('自助台', 'Buffet'), 'buffet'],
      [3.0, 2.0, 1.4, 1.4, T('餐桌', 'Table'), 'table'], [3.0, 6.4, 1.4, 1.4, T('餐桌', 'Table'), 'table'], [6.5, 4.2, 1.4, 1.4, T('餐桌', 'Table'), 'table'],
      [9.5, 1.6, 1.4, 1.4, T('餐桌', 'Table'), 'table'], [9.5, 6.6, 1.4, 1.4, T('餐桌', 'Table'), 'table'], [12.6, 4.0, 1.4, 1.4, T('餐桌', 'Table'), 'table']],
    wit: [
      { name: T('阿玛', 'Ama'), icon: '👧', pt: 'npc_africa', path: [[5.2, 8.9], [13.2, 8.9], [13.2, 3.0], [8.2, 3.0]], loop: true, speed: 1.3, wait: 0.8, sweep: 50, fov: 70, range: 3.0 },
      { name: T('服务生', 'Waiter'), icon: '🍽', pt: 'crew_waiter', path: [[2.0, 1.0], [14.0, 1.0], [14.0, 9.2], [2.0, 9.2]], loop: true, speed: 1.4, wait: 0.5, sweep: 30, fov: 58, range: 3.4 },
      { name: T('亚瑟', 'Arthur'), icon: '📖', pt: 'npc_business', path: [[11.3, 5.0]], face: 180, sweep: 100, sweepSpeed: 0.45, fov: 46, range: 5.4 },
    ],
  },
  captain: {
    floor: 'floor_theater.jpg', pt: 'npc_captain', cover: 'cover_captain.jpg',
    who: T('船长', 'The captain'), icon: '🧭', room: 'theater', time: '0:10', place: T('深夜的剧院', 'The theatre at night'),
    title: T('「我去巡视」', '"I\'m Doing My Rounds"'),
    intro: T('你对大副说了一句「我去巡视」，离开了驾驶台。穿过深夜的剧院，走上通往包厢的楼梯——亚瑟在上面等你。',
      'You told the first officer "I\'m doing my rounds" and left the bridge. Cross the theatre at night and take the stairs up to the boxes — Arthur is waiting up there.'),
    ok: T('楼梯在你脚下吱呀了一声。身后，没有人。', 'The stairs creak under your feet. Behind you, no one.'),
    seen: T('有一双眼睛，看见船长一个人往包厢那边走。', 'A pair of eyes saw the captain walking off toward the boxes alone.'),
    dark: true, start: [0.8, 0.9], goal: [15.2, 9.1, T('包厢楼梯', 'Stairs to the boxes')],
    // 横版：风暴夜的剧院，从侧门穿过一排排座椅、舞台前，走到通往包厢的楼梯。闪电一亮，谁都看得很远。
    side: {
      len: 35, start: 1.4, goal: [31.6, T('包厢楼梯', 'Stairs to the boxes')], storm: true, stairs: true, step: 'stepCarpet',
      floor: 'floor_theater.jpg', paper: 0x3a1a22, startDoor: 'door_theater', alcoveDoor: 'curtain', backdrop: [22.6, 28.6],
      props: [{ k: 'seats', x: 5.0 }, { k: 'pillar', x: 8.2 }, { k: 'seats', x: 11.2 }, { k: 'seats', x: 14.6 },
        { k: 'alcove', x: 17.8, label: T('帘子后面', 'behind the curtain') }, { k: 'seats', x: 21.0 }, { k: 'pillar', x: 24.4 }, { k: 'clock', x: 29.0 }],
      wit: [
        { name: T('娜菲', 'Nafi'), body: 'npc_egypt', light: 'eyes', path: [13.0], face: 1, turn: [4.0, 3.0], range: 2.6, hear: 2.8 },
        { name: T('夜班乘务员', 'Night steward'), body: 'npc_business', sil: true, light: 'torch', path: [3.5, 23.5], at: 18, speed: 1.0, wait: 2.0, look: true, range: 6.0, hear: 2.6 },
        { name: T('伊恩', 'Ian'), body: 'npc_piper', light: 'candle', path: [26.6], face: -1, turn: [5.0, 2.6], range: 4.2, hear: 2.4 },
      ],
      player: 'captain',
    },
    walls: [[3.0, 3.0, 9.0, 0.6, T('座椅', 'Seats'), 'seats'], [3.0, 4.7, 9.0, 0.6, T('座椅', 'Seats'), 'seats'], [3.0, 6.4, 9.0, 0.6, T('座椅', 'Seats'), 'seats'],
      [13.0, 1.4, 3.0, 4.2, T('舞台', 'Stage'), 'stage'], [5.0, 8.4, 1.2, 1.6, T('立柱', 'Pillar'), 'pillar'], [9.6, 8.4, 1.2, 1.6, T('立柱', 'Pillar'), 'pillar']],
    wit: [
      { name: T('娜菲', 'Nafi'), icon: '👧', pt: 'npc_egypt', path: [[2.0, 8.7]], face: 0, sweep: 60, fov: 58, range: 3.2 },
      { name: T('夜班乘务员', 'Night steward'), icon: '🔦', pt: 'crew_steward', path: [[1.5, 2.2], [1.5, 7.6], [12.4, 7.6], [12.4, 2.2]], loop: true, speed: 1.1, wait: 1.2, sweep: 50, fov: 50, range: 4.0 },
      { name: T('伊恩', 'Ian'), icon: '🎵', pt: 'npc_piper', path: [[14.4, 3.4]], face: 180, sweep: 80, fov: 56, range: 4.4 },
    ],
  },
  ian: {
    floor: 'floor_theater.jpg', pt: 'npc_piper', cover: 'cover_ian.jpg',
    who: T('伊恩', 'Ian'), icon: '🎶', room: 'theater', time: '20:40', place: T('开演前的剧院', 'The theatre before the show'), freeOnly: true,
    title: T('快了十五分钟', 'Fifteen Minutes Fast'),
    intro: T('开演前，从后台溜到那座大钟旁边，把它拨快十五分钟——剧场里已经坐了人。', 'Before the show, slip from backstage to the big clock and set it fifteen minutes fast — and the seats are already filling.'),
    ok: T('钟摆后面的旋钮转了半圈。没有人看见。', 'The knob behind the pendulum turns half a circle. No one saw.'),
    seen: T('前排有个孩子，一直盯着你和那座大钟。', 'A child in the front row kept watching you, and the big clock.'),
    start: [15.2, 9.1], goal: [0.9, 0.9, T('大钟', 'The clock'), 'clock'],
    // 横版：从舞台后面（右边）溜到观众席左边那座大钟前，按住 E 把它拨快十五分钟——拨的时候钟里会咔哒响
    side: {
      len: 35, start: 32.8, goal: [2.4, T('大钟', 'The clock')], swipe: 2.6, swipeNoise: true, goalClock: true, step: 'stepCarpet',
      floor: 'floor_theater.jpg', paper: 0x3a1a22, startDoor: false, alcoveDoor: 'curtain', backdrop: [26.4, 34.6], chandeliers: [9.5, 20.5], amb: 1.6,
      props: [{ k: 'alcove', x: 5.6, label: T('帘子后面', 'behind the curtain') }, { k: 'seats', x: 8.8 }, { k: 'pillar', x: 12.0 }, { k: 'seats', x: 15.4 },
        { k: 'seats', x: 19.0 }, { k: 'seats', x: 22.6 }, { k: 'palm', x: 25.4 }, { k: 'alcove', x: 30.4, label: T('侧幕后面', 'behind the wings') }],
      wit: [
        { name: T('舞台工作人员', 'Stagehand'), body: 'npc_business', h: 1.72, sil: true, light: 'eyes', path: [28.2, 22.6], at: 26.5, speed: 0.9, wait: 1.6, look: true, range: 3.4, hear: 2.4 },
        { name: T('樱', 'Sakura'), body: 'npc_kimono', light: 'eyes', path: [13.6], face: 1, turn: [3.6, 3.0], range: 3.6, hear: 2.2 },
        { name: T('引座员', 'Usher'), body: 'npc_business', h: 1.78, sil: true, light: 'eyes', path: [3.8, 21.0], at: 10, speed: 1.2, wait: 1.0, look: true, range: 3.6, hear: 2.6 },
      ],
      player: 'npc_piper',
    },
    walls: [[4.0, 3.0, 8.0, 0.6, T('座椅', 'Seats'), 'seats'], [4.0, 4.8, 8.0, 0.6, T('座椅', 'Seats'), 'seats'], [4.0, 6.6, 8.0, 0.6, T('座椅', 'Seats'), 'seats'],
      [13.4, 0, 2.6, 6.0, T('幕布', 'Curtain'), 'curtain'], [2.0, 4.2, 0.9, 0.9, T('立柱', 'Pillar'), 'pillar']],
    wit: [
      { name: T('樱', 'Sakura'), icon: '👘', pt: 'npc_kimono', path: [[8.0, 2.4]], face: -90, sweep: 90, fov: 64, range: 3.8 },
      { name: T('引座员', 'Usher'), icon: '🎟', pt: 'crew_usher', path: [[2.2, 8.6], [12.6, 8.6], [12.6, 2.0], [2.2, 2.0]], loop: true, speed: 1.2, wait: 0.8, sweep: 40, fov: 56, range: 3.6 },
      { name: T('舞台工作人员', 'Stagehand'), icon: '🔧', pt: 'crew_stagehand', path: [[12.6, 6.4], [12.6, 9.4]], speed: 0.9, wait: 1.5, sweep: 60, fov: 56, range: 3.0 },
    ],
  },
};
export const STORY_LEVEL = { bartender: 'zhe', saree: 'priya', elder: 'hamid', captain: 'captain' };
export const SNEAK_ROOMS = Object.entries(LEVELS).reduce((m, [id, L]) => ((m[L.room] ||= []).push(id), m), {});

// ---------- art (小游戏/潜行回忆_提示词.md; cut by 小游戏/工具/cut_sneak.py) — anything missing is drawn in code ----------
const A = 'assets/minigame/sneak/';
const SPR = { cart: 'cart.png', pillar: 'pillar.png', sofa: 'sofa.png', palm: 'palm.png', lamp: 'lamp.png', planter: 'planter.png',
  towelcart: 'towelcart.png', statue: 'statue.png', cabinet: 'cabinet.png', buffet: 'buffet.png', table: 'table.png', clock: 'clock.png',
  seats: 'seats.png', stage: 'stage.png', curtain: 'curtain.png' };
const art = new Map();
function pic(src) {   // the image once it has loaded, else null (and start loading it)
  let i = art.get(src);
  if (!i) { i = new Image(); i.src = src; art.set(src, i); }
  return i.complete && i.naturalWidth ? i : null;
}
const ptSrc = (k) => (k.startsWith('npc_') ? `assets/portraits/${k}.png` : `${A}${k}.png`);
function preload(L) { pic(A + L.floor); pic(A + 'wall.jpg'); pic(A + L.cover); pic(ptSrc(L.pt)); L.wit.forEach((w) => pic(ptSrc(w.pt))); L.walls.forEach((w) => w[5] && pic(A + SPR[w[5]])); if (L.goal[3]) pic(A + SPR[L.goal[3]]); }

// ---------- the game ----------
const W = 16, H = 10, R = 0.3, SPEED = 3.0, CREEP = 0.5, NOTICE = 0.6;
let root = null, st = null, raf = 0;
export const sneakOpen = () => !!root;

const CSS = SIDE_CSS + `
#mg-sneak{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:radial-gradient(ellipse at 50% 40%,#1b2340,#05070f 75%);font-family:"Microsoft YaHei",system-ui,sans-serif;color:#f4ead2;user-select:none}
#mg-sneak .bar{display:flex;align-items:center;gap:10px;width:min(1100px,96vw);font-size:14px}
#mg-sneak .bar .tt{font-size:18px;color:#ffd98a;letter-spacing:2px}#mg-sneak .bar .sp{flex:1}
#mg-sneak .chip{padding:4px 12px;border-radius:999px;background:rgba(20,16,36,.85);border:1px solid rgba(227,181,82,.6)}
#mg-sneak .chip.bad{border-color:#ff7a5a;color:#ffb3a0}
#mg-sneak .chip.prac{border-color:#8fc8ff;color:#bfe0ff}
#mg-sneak .stage{display:flex;gap:12px;align-items:flex-start}
#mg-sneak .side{display:flex;flex-direction:column;gap:6px;align-items:center;color:#e9dcc0;font-size:12px;opacity:.85}
#mg-sneak canvas.mini{border-radius:10px;border:1.5px solid rgba(227,181,82,.8);background:rgba(8,8,20,.82);box-shadow:0 6px 18px rgba(0,0,0,.6);pointer-events:none}
#mg-sneak canvas.main{display:block;border-radius:14px;border:2px solid rgba(227,181,82,.7);box-shadow:0 18px 50px rgba(0,0,0,.6);touch-action:none}
#mg-sneak .help{font-size:13px;opacity:.75;width:min(1100px,96vw)}
#mg-sneak button{font:inherit;font-size:15px;color:#f6ecd8;background:rgba(28,18,44,.92);border:1px solid #e3b552;border-radius:10px;padding:8px 18px;cursor:pointer}
#mg-sneak button:hover{background:#e3b552;color:#2a1a00}#mg-sneak button.go{background:#e3b552;color:#2a1a00;font-weight:700}
#mg-sneak .card{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(3,5,12,.72)}
#mg-sneak .card>div{width:min(620px,92vw);background:linear-gradient(#1d1830,#120e20);border:1px solid #e3b552;border-radius:16px;padding:24px 28px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#mg-sneak .card small{color:#e3b552;letter-spacing:.3em}#mg-sneak .card h2{margin:6px 0 12px;color:#ffd98a;letter-spacing:2px}
#mg-sneak .card p{line-height:1.75;margin:8px 0}#mg-sneak .card .rules{font-size:13.5px;opacity:.85;background:rgba(255,255,255,.04);border-radius:10px;padding:10px 14px}
#mg-sneak .card .row{display:flex;gap:10px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
#mg-sneak .card .res{font-size:20px;font-weight:700;margin:12px 0}#mg-sneak .card .res.ok{color:#9ff0b8}#mg-sneak .card .res.bad{color:#ff9f86}
#mg-sneak .lv{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-top:10px}
#mg-sneak .lv>div{padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.05) var(--cv,none) center/cover;border:1px solid rgba(227,181,82,.35);cursor:pointer;position:relative;overflow:hidden;min-height:64px}
#mg-sneak .lv>div.art{min-height:120px;display:flex;flex-direction:column;justify-content:flex-end;box-shadow:inset 0 -70px 50px -20px rgba(5,4,12,.92)}
#mg-sneak .card .banner{height:170px;margin:-24px -28px 14px;border-radius:16px 16px 0 0;background:center/cover;box-shadow:inset 0 -60px 40px -20px #1d1830}
#mg-sneak .lv>div:hover{border-color:#ffd98a;background:rgba(227,181,82,.12)}
#mg-sneak .lv b{color:#ffd98a}#mg-sneak .lv small{display:block;opacity:.75;margin-top:4px;letter-spacing:0}#mg-sneak .lv i{font-style:normal;float:right;color:#ffd36a}
`;

// opts: { level, story: { practice, onEnd(seenCount) } } — no level in free mode: the level list
// (or opts.only: the levels to list, e.g. the ones in this room)
export function openSneak(opts = {}) {
  if (root) return;
  if (!document.getElementById('mg-sneak-css')) { const s = el('style'); s.id = 'mg-sneak-css'; s.textContent = CSS; document.head.append(s); }
  root = el('div'); root.id = 'mg-sneak'; document.body.append(root);
  st = { story: opts.story || null, only: opts.only || null, keys: new Set(), g: null };
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKeyUp, true);
  if (opts.level) intro(opts.level); else menu();
  const loop = (now) => { if (!root) return; frame(now); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
}
function closeSneak(seen) {
  if (!root) return;
  stopSide();
  removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKeyUp, true);
  cancelAnimationFrame(raf);
  const r = root, story = st.story; root = null; st = null;
  setTimeout(() => r.remove(), 0);
  story?.onEnd?.(seen);
}
function onKey(e) {
  if (!root) return;
  e.stopPropagation();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' && !st.story) { st.g ? intro(st.g.id) : closeSneak(0); return; }
  st.keys.add(e.code);
}
function onKeyUp(e) { if (root) { e.stopPropagation(); st.keys.delete(e.code); } }

const starsOf = (seen, time, L) => (seen === 0 ? (time <= (L.par || 45) ? 3 : 2) : seen === 1 ? 1 : 0);
const levelIds = () => (st.only || Object.keys(LEVELS));

function menu() {
  if (!root) return;   // already closing
  stopSide();
  st.g = null;
  levelIds().forEach((id) => { const L = LEVELS[id]; if (!art.has(A + L.cover)) { pic(A + L.cover); art.get(A + L.cover).onload = () => root && !st.g && st.view === 'menu' && menu(); } });
  st.view = 'menu';
  const best = lsGet(BEST_KEY, {});
  root.innerHTML = `<div class="card" style="position:static;background:none"><div style="width:min(860px,94vw)">
    <small>${T('潜行回忆', 'SNEAK · THAT NIGHT')}</small><h2>${T('🎭 那一晚，他们是怎么走过去的', '🎭 How they got there that night')}</h2>
    <p>${T('以凶手的视角重走案发当晚的路：避开每一个目击者的视线，走到要去的地方。', 'Walk the killers\' routes on the night of the murder: keep out of every witness\'s sight and get where you need to be.')}</p>
    <div class="lv">${levelIds().map((id) => { const L = LEVELS[id], b = best[id]; const cv = pic(A + L.cover); return `<div data-lv="${id}" class="${cv ? 'art' : ''}" style="${cv ? `--cv:url(${A}${L.cover})` : ''}"><i>${b ? '★'.repeat(b.stars) + '☆'.repeat(3 - b.stars) : ''}</i><b>${L.icon} ${L.who} · ${L.title}</b><small>${L.time} · ${L.place}</small></div>`; }).join('')}</div>
    <div class="row" style="display:flex;justify-content:flex-end;margin-top:16px"><button data-x>${T('离开', 'Leave')}</button></div></div></div>`;
  root.querySelectorAll('[data-lv]').forEach((d) => (d.onclick = () => { play('select', { vol: 0.6 }); intro(d.dataset.lv); }));
  root.querySelector('[data-x]').onclick = () => closeSneak(0);
}

function intro(id) {
  if (!root) return;
  const L = LEVELS[id];
  stopSide();
  st.g = null; st.lastId = id;
  const prac = st.story?.practice;
  st.view = 'intro'; preload(L);
  const cv = pic(A + L.cover);
  root.innerHTML = `<div class="card" style="position:static;background:none"><div>
    ${cv ? `<div class="banner" style="background-image:url(${A}${L.cover})"></div>` : ''}<small>${L.time} · ${L.place}${prac ? T(' · 练习', ' · practice') : ''}</small><h2>${L.icon} ${L.title}</h2>
    <p>${L.intro}</p>
    <div class="rules">${L.side ? T('🎯 一路走到目标（⭐）。<br>👁 每个目击者面前有一道光（视野），地上的蓝圈是他的听觉范围。光照到你，头上的「？」会慢慢变满。<br>🛋 按住 Shift 蹲下慢走：几乎没有脚步声，躲在沙发这类矮家具后面别人看不到你；站在柱子、盆栽后面也能藏住。按 E 躲进' + hideLabels(L.side) + '。<br>🏃 被看清了，对方会喊一声追过来——赶快躲好、让他跟丢就不算数；被他走到跟前，就算被看到了。<br>⌨ A / D 或 ← / → 移动。' + (L.side.swipe ? (L.side.goalClock ? '<br>🕰 到了大钟前按住 E，把分针拨快十五分钟。拨的时候钟里会咔哒咔哒响——附近的人听得见。' : '<br>💳 到了门口按住 E 刷卡——刷卡要在门前站一会儿，别让人看见你站在那扇门前。') : '') + (L.side.wait ? `<br>📷 到了拍照位要站定等到 ${L.side.waitAt}（蹲着也行），这几秒里也不能被人看见。` : '') + (L.side.stamina ? '<br>🫁 哈米德上了年纪：走一段路就喘（顶上的体力条），用完了会停下来喘口气，那几秒动不了。蹲着走更累。站着不动、躲着的时候能慢慢回气——找好地方歇脚。' : '') + (L.side.storm ? '<br>⚡ 外面是暴风雨：窗户先闪一下，紧接着就是闪电。闪电亮起的那一瞬间，所有人都看得很远——看到窗户一闪，就赶快躲好。' : ''),
      '🎯 Make your way to the goal (⭐).<br>👁 Each witness has a light in front of them (what they see); the blue ring on the floor is how far they hear. If the light catches you, the "?" over their head fills up.<br>🛋 Hold Shift to crouch: almost silent, and low furniture like a sofa hides you; pillars and plants hide you standing. Press E to hide (' + hideLabels(L.side) + ').<br>🏃 If they make you out, they shout and come after you — hide and let them lose you and it doesn\'t count; if they reach you, you have been seen.<br>⌨ A / D or ← / → to move.' + (L.side.swipe ? (L.side.goalClock ? '<br>🕰 At the clock, hold E to move the minute hand fifteen minutes on. The works click as you turn it — anyone close by can hear.' : '<br>💳 At the door, hold E to swipe the card — it takes a moment, and no one must see you standing at that door.') : '') + (L.side.wait ? `<br>📷 At your spot, stand still until ${L.side.waitAt} (crouching is fine) — and no one may see you in those seconds either.` : '') + (L.side.stamina ? '<br>🫁 Hamid is old: walking wears him out (the breath bar at the top). When it runs out he stops to catch his breath and cannot move for a few seconds. Crouching is harder still. Standing still or hiding, he gets his breath back — pick your resting places.' : '') + (L.side.storm ? '<br>⚡ There is a storm outside: the windows flicker, then the lightning comes. While it flashes everyone sees a long way — when the windows flicker, get into cover.' : '')) : T('🎯 走到金色的目标点。<br>🔦 四周一片漆黑，只有你手里的手电筒照亮前方一小片——鼠标指到哪儿，手电筒就照向哪儿。<br>🗺 右上角的小地图标出了目击者在哪、朝哪边看（扇形），家具会挡住视线；被人盯上时，你头上的「？」会慢慢变满，满了就是被看到了。<br>⌨ WASD / 方向键移动，按住 Shift 蹑手蹑脚：走得慢，但不容易被注意到。也可以按住鼠标，往鼠标的方向走。',
      '🎯 Reach the gold marker.<br>🔦 It is dark: only your torch lights a little way ahead — it points wherever your mouse points.<br>🗺 The little map at the top right shows where each witness is and which way they look (the cone); furniture blocks their view. When someone is watching you the "?" over your head fills up — full, and they have seen you.<br>⌨ WASD / arrow keys to move; hold Shift to creep: slower, but harder to notice. Or hold the mouse button to walk toward the pointer.')}
    ${st.story ? (prac ? T('<br>📝 这是练习：结果不会再影响你的嫌疑。', '<br>📝 Practice: the result no longer changes your suspicion.') : T('<br>⚖ 这一次会算数：没被任何人看到，嫌疑 −1；每被一个人看到，嫌疑 +1（最多 +2）。', '<br>⚖ This one counts: seen by no one, suspicion −1; each person who sees you, +1 (at most +2).')) : ''}
    ${L.limit ? T(`<br>⏱ 只有 ${L.limit} 秒，灯一亮，所有人都会看见你。`, `<br>⏱ You have ${L.limit} seconds; when the lights come on, everyone sees you.`) : ''}</div>
    <div class="row">${!st.story ? `<button data-back>${T('← 选关', '← Levels')}</button>` : ''}<button class="go" data-go>${T('开始', 'Start')}</button></div></div></div>`;
  root.querySelector('[data-go]').onclick = () => start(id);
  root.querySelector('[data-back]')?.addEventListener('click', menu);
}

function stopSide() { if (st?.side) { st.side.dispose(); st.side = null; } }
function start(id) {
  const L = LEVELS[id];
  stopSide();
  if (L.side) {
    st.keys.clear(); st.view = 'game'; st.cx = null;
    st.side = startSide(root, L, id, { keys: st.keys, practice: !!st.story?.practice, free: !st.story, back: () => intro(id), flash: flashMsg, hud, finish });
    st.g = st.side.g; hud();
    return;
  }
  root.innerHTML = `<div class="bar"><span class="tt">${L.icon} ${L.title}</span><span class="sp"></span>
      ${st.story?.practice ? `<span class="chip prac">${T('练习', 'Practice')}</span>` : ''}
      <span class="chip" data-t></span><span class="chip" data-seen></span>${!st.story ? `<button data-x title="${T('返回（Esc）', 'Back (Esc)')}">✕</button>` : ''}</div>
    <div class="stage"><canvas class="main"></canvas><div class="side"><canvas class="mini"></canvas><span>${T('🗺 目击者 · 🟢 你 · ⭐ 目标', '🗺 witnesses · 🟢 you · ⭐ goal')}</span></div></div><div class="help">${T('WASD / 方向键移动 · 鼠标控制手电筒方向 · 按住 Shift 蹑手蹑脚 · 按住鼠标往指针方向走', 'WASD / arrows to move · the mouse aims your torch · hold Shift to creep · hold the mouse to walk toward the pointer')}</div>`;
  root.querySelector('[data-x]')?.addEventListener('click', () => intro(id));
  const cv = root.querySelector('canvas.main'), mv = root.querySelector('canvas.mini');
  const fit = () => { const mw = Math.max(150, Math.min(230, innerWidth * 0.17)), w = Math.min(1100, innerWidth * 0.96 - mw - 12), h = Math.min(innerHeight * 0.72, w * H / W); const s = Math.min(w / W, h / H); cv.style.width = `${s * W}px`; cv.style.height = `${s * H}px`; cv.width = Math.round(s * W * devicePixelRatio); cv.height = Math.round(s * H * devicePixelRatio); st.px = cv.width / W;
    const ms = mw / W; mv.style.width = `${ms * W}px`; mv.style.height = `${ms * H}px`; mv.width = Math.round(ms * W * devicePixelRatio); mv.height = Math.round(ms * H * devicePixelRatio); st.mpx = mv.width / W; };
  fit(); addEventListener('resize', fit);
  const ptr = (e) => { const r = cv.getBoundingClientRect(); st.ptr = [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  cv.addEventListener('pointerdown', (e) => { ptr(e); st.down = true; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
  cv.addEventListener('pointermove', ptr);
  cv.addEventListener('pointerup', () => { st.down = false; });
  cv.addEventListener('pointerleave', () => { if (!st.down) st.ptr = null; });
  st.mv = mv; st.mx = mv.getContext('2d'); st.cv = cv; st.cx = cv.getContext('2d'); st.keys.clear(); st.down = false; st.view = 'game'; preload(L);
  st.g = {
    id, L, t: 0, done: false, p: { x: L.start[0], y: L.start[1], ang: Math.atan2(L.goal[1] - L.start[1], L.goal[0] - L.start[0]) * 180 / Math.PI }, seen: 0, lightsOn: false,
    wit: L.wit.map((w) => ({ ...w, x: w.path[0][0], y: w.path[0][1], i: 0, dir: 1, pause: w.wait || 0, ang: w.face ?? 0, base: w.face ?? 0, ph: Math.random() * 6, alert: 0, saw: false, stare: 0 })),
  };
  for (const w of st.g.wit) if (w.path.length > 1) { const [nx, ny] = w.path[1]; w.ang = w.base = Math.atan2(ny - w.y, nx - w.x) * 180 / Math.PI; }
  hud();
}
function hud() {
  const g = st.g; if (!g) return;
  const t = root.querySelector('[data-t]'), s = root.querySelector('[data-seen]');
  if (t) t.textContent = g.L.limit ? `⏱ ${Math.max(0, Math.ceil(g.L.limit - g.t))}s` : `⏱ ${g.t.toFixed(1)}s`;
  if (s) { s.textContent = T(`👁 被看到 ${g.seen}`, `👁 Seen ${g.seen}`); s.classList.toggle('bad', g.seen > 0); }
}

// ---------- geometry ----------
const blocked = (L, x, y) => x < R || y < R || x > W - R || y > H - R || L.walls.some(([wx, wy, ww, wh]) => x > wx - R && x < wx + ww + R && y > wy - R && y < wy + wh + R && cornerHit(x, y, wx, wy, ww, wh));
function cornerHit(x, y, wx, wy, ww, wh) {   // circle vs rectangle
  const cx = Math.max(wx, Math.min(x, wx + ww)), cy = Math.max(wy, Math.min(y, wy + wh));
  return (x - cx) ** 2 + (y - cy) ** 2 < R * R;
}
function segHitsRect(ax, ay, bx, by, [x, y, w, h]) {   // Liang–Barsky
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - x], [dx, x + w - ax], [-dy, ay - y], [dy, y + h - ay]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}
const sight = (L, ax, ay, bx, by) => !L.walls.some((w) => segHitsRect(ax, ay, bx, by, w));
const angDiff = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
function sees(L, w, x, y) {
  const dx = x - w.x, dy = y - w.y, d = Math.hypot(dx, dy);
  if (d > w.range + R) return false;
  if (Math.abs(angDiff(Math.atan2(dy, dx) * 180 / Math.PI, w.ang)) > w.fov / 2) return false;
  return sight(L, w.x, w.y, x, y);
}

// ---------- update ----------
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
  if (st?.side) { st.side.update(dt, now / 1000); return; }
  const g = st?.g; if (!g || !st.cx) return;
  if (!g.done) step(g, dt);
  draw(g, now / 1000);
}
function step(g, dt) {
  const L = g.L;
  g.t += dt;
  // you
  let mx = 0, my = 0; const k = st.keys;
  if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1; if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) my -= 1; if (k.has('KeyS') || k.has('ArrowDown')) my += 1;
  if (!mx && !my && st.down && st.ptr) { const dx = st.ptr[0] - g.p.x, dy = st.ptr[1] - g.p.y, d = Math.hypot(dx, dy); if (d > 0.15) { mx = dx / d; my = dy / d; } }
  const creep = k.has('ShiftLeft') || k.has('ShiftRight');
  const len = Math.hypot(mx, my);
  if (len) {
    const v = SPEED * (creep ? CREEP : 1) * dt / len;
    const nx = g.p.x + mx * v, ny = g.p.y + my * v;
    if (!blocked(L, nx, g.p.y)) g.p.x = nx;
    if (!blocked(L, g.p.x, ny)) g.p.y = ny;
  }
  // the torch points at the mouse; with no mouse on the floor, the way you walk
  let aim = null;
  if (st.ptr && Math.hypot(st.ptr[0] - g.p.x, st.ptr[1] - g.p.y) > 0.2) aim = Math.atan2(st.ptr[1] - g.p.y, st.ptr[0] - g.p.x) * 180 / Math.PI;
  else if (len) aim = Math.atan2(my, mx) * 180 / Math.PI;
  if (aim !== null) g.p.ang += angDiff(aim, g.p.ang) * Math.min(1, dt * 12);
  g.creep = creep;
  // witnesses
  for (const w of g.wit) {
    if (w.stare > 0) { w.stare -= dt; w.ang = Math.atan2(g.p.y - w.y, g.p.x - w.x) * 180 / Math.PI; }
    else if (w.path.length === 1 || w.pause > 0) {
      w.pause -= dt; w.ph += dt * (w.sweepSpeed || 0.9);
      w.ang = w.base + Math.sin(w.ph) * (w.sweep || 0);
      if (w.path.length > 1 && w.pause <= 0) {   // set off for the next point
        if (w.loop) w.i = (w.i + 1) % w.path.length; else { if (w.i + w.dir < 0 || w.i + w.dir >= w.path.length) w.dir = -w.dir; w.i += w.dir; }
      }
    } else {
      const [tx, ty] = w.path[w.i], dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy), v = w.speed * dt;
      const want = Math.atan2(dy, dx) * 180 / Math.PI; w.ang += angDiff(want, w.ang) * Math.min(1, dt * 6); w.base = want;
      if (d <= v) { w.x = tx; w.y = ty; w.pause = w.wait || 0.6; w.ph = 0; } else { w.x += dx / d * v; w.y += dy / d * v; }
    }
    if (w.saw) continue;
    if (sees(L, w, g.p.x, g.p.y)) w.alert += dt / NOTICE * (creep ? 0.5 : 1); else w.alert = Math.max(0, w.alert - dt * 0.7);
    if (w.alert >= 1) { w.saw = true; w.stare = 1.4; g.seen += 1; play('wrong', { vol: 0.6 }); flashMsg(T(`${w.name} 看到了你！`, `${w.name} saw you!`)); }
  }
  // the lights come back
  if (L.limit && g.t >= L.limit && !g.lightsOn) { g.lightsOn = true; g.seen += 1; play('wrong', { vol: 0.7 }); finish(g, true); return; }
  if (Math.hypot(g.p.x - L.goal[0], g.p.y - L.goal[1]) < 0.65) finish(g, false);
  hud();
}
function flashMsg(text, kind) {
  root.querySelectorAll('.flash').forEach((f) => f.remove());   // one message at a time
  const m = el('div', 'flash', text);
  m.style.cssText = `position:absolute;top:16%;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:${kind === 'warn' ? 'rgba(120,70,10,.92)' : 'rgba(120,20,20,.9)'};border:1px solid ${kind === 'warn' ? '#ffcf70' : '#ff9f86'};font-weight:700;pointer-events:none;transition:opacity .5s;z-index:5`;
  root.append(m); setTimeout(() => { m.style.opacity = '0'; }, 1100); setTimeout(() => m.remove(), 1700);
}

function finish(g, timeUp) {
  g.done = true; hud();
  const L = g.L, seen = g.seen, story = st.story, prac = story?.practice;
  let res;
  if (story && !prac) {
    const d = seen === 0 ? -1 : Math.min(2, seen);
    res = d < 0 ? T('嫌疑 −1', 'Suspicion −1') : T(`嫌疑 +${d}`, `Suspicion +${d}`);
  } else if (story) res = T('练习结束', 'Practice over');
  else {
    const stars = timeUp ? 0 : starsOf(seen, g.t, L), best = lsGet(BEST_KEY, {});
    if (!best[g.id] || stars > best[g.id].stars || (stars === best[g.id].stars && g.t < best[g.id].time)) { best[g.id] = { stars, time: +g.t.toFixed(1) }; lsSet(BEST_KEY, best); }
    res = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
  }
  play(seen ? 'wrong' : 'trust', { vol: 0.7 });
  const card = el('div', 'card', `<div><small>${L.time} · ${L.place}</small><h2>${seen ? T('被看见了', 'Seen') : T('没有人看见', 'Unseen')}</h2>
    <p>${timeUp ? T('九十秒到了——灯亮了。', 'Ninety seconds — the lights came on.') + ' ' : ''}${seen ? L.seen : L.ok}</p>
    <p>${T(`用时 ${g.t.toFixed(1)} 秒 · 被 ${seen} 个人看到`, `${g.t.toFixed(1)} s · seen by ${seen}`)}${g.wit.some((w) => w.saw) ? T('：', ': ') + g.wit.filter((w) => w.saw).map((w) => w.name).join(T('、', ', ')) : ''}</p>
    <div class="res ${seen ? 'bad' : 'ok'}">${res}</div>
    <div class="row">${!story ? `<button data-menu>${T('选关', 'Levels')}</button><button data-again>${T('再来一次', 'Again')}</button><button class="go" data-x>${T('离开', 'Leave')}</button>` : `<button class="go" data-x>${T('继续', 'Continue')}</button>`}</div></div>`);
  setTimeout(() => {
    if (!root) return;
    root.append(card);
    card.querySelector('[data-x]').onclick = () => closeSneak(seen);
    card.querySelector('[data-again]')?.addEventListener('click', () => intro(g.id));
    card.querySelector('[data-menu]')?.addEventListener('click', menu);
  }, 700);
}

const TORCH_FOV = 64, TORCH_RANGE = 4.2;   // the player's torch: degrees, floor tiles
// ---------- drawing ----------
function draw(g, t) {
  const c = st.cx, s = st.px, L = g.L, cv = st.cv;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  c.setTransform(s, 0, 0, s, 0, 0);
  // floor
  const fl = pic(A + L.floor);
  if (fl) { c.drawImage(fl, 0, 0, W, H); if (!L.dark) { c.fillStyle = 'rgba(18,12,30,.22)'; c.fillRect(0, 0, W, H); } }
  else {
    c.fillStyle = L.dark ? '#2a2f44' : '#cdb58a'; c.fillRect(0, 0, W, H);
    c.strokeStyle = L.dark ? 'rgba(255,255,255,.04)' : 'rgba(80,50,20,.12)'; c.lineWidth = 0.02;
    for (let x = 1; x < W; x++) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 1; y < H; y++) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  }
  // walls / furniture
  const wt = pic(A + 'wall.jpg');
  if (wt && st.wallImg !== wt) { st.wallPat = c.createPattern(wt, 'repeat'); st.wallPat.setTransform(new DOMMatrix().scale(2.4 / wt.width)); st.wallImg = wt; }
  for (const [x, y, w, h, lab, kind] of L.walls) {
    const sp = kind && pic(A + SPR[kind]);
    if (sp) { sprite(c, sp, x, y, w, h, kind === 'seats'); continue; }
    if (!kind && st.wallPat) {
      c.fillStyle = st.wallPat; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(255,214,140,.55)'; c.lineWidth = 0.05; c.strokeRect(x + 0.03, y + 0.03, w - 0.06, h - 0.06);
      continue;
    }
    c.fillStyle = L.dark ? '#151826' : '#6b4a2e'; c.fillRect(x, y, w, h);
    c.strokeStyle = L.dark ? '#3a3f5a' : '#3e2a18'; c.lineWidth = 0.05; c.strokeRect(x, y, w, h);
    if (lab && w > 0.8) { c.fillStyle = L.dark ? 'rgba(220,220,240,.55)' : 'rgba(255,240,215,.85)'; c.font = '0.32px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab, x + w / 2, y + h / 2); }
  }
  // goal (Ian's: the clock itself)
  const gs = L.goal[3] && pic(A + SPR[L.goal[3]]);
  if (gs) sprite(c, gs, L.goal[0] - 0.55, L.goal[1] - 0.55, 1.1, 1.1);
  const pulse = 0.55 + Math.sin(t * 4) * 0.1;
  c.fillStyle = 'rgba(255,211,106,.28)'; c.beginPath(); c.arc(L.goal[0], L.goal[1], pulse + 0.15, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#ffd36a'; c.lineWidth = 0.08; c.beginPath(); c.arc(L.goal[0], L.goal[1], pulse, 0, Math.PI * 2); c.stroke();
  // darkness: you only see a little way round yourself (and the glow of the goal)
  {
    const dk = st.dark ||= document.createElement('canvas');
    if (dk.width !== cv.width || dk.height !== cv.height) { dk.width = cv.width; dk.height = cv.height; }
    const d = dk.getContext('2d'); d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, dk.width, dk.height);
    d.fillStyle = 'rgb(3,3,10)'; d.fillRect(0, 0, dk.width, dk.height);
    d.setTransform(s, 0, 0, s, 0, 0); d.globalCompositeOperation = 'destination-out';
    const beam = { x: g.p.x, y: g.p.y, ang: g.p.ang, fov: TORCH_FOV, range: (L.dark ? TORCH_RANGE - 0.6 : TORCH_RANGE) + Math.sin(t * 2.3) * 0.05 };
    const bg = d.createRadialGradient(beam.x, beam.y, 0.2, beam.x, beam.y, beam.range);
    bg.addColorStop(0, 'rgba(0,0,0,1)'); bg.addColorStop(0.6, 'rgba(0,0,0,.9)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    cone(d, L, beam, bg, null, 0.45);
    for (const [x, y, r, k] of [[g.p.x, g.p.y, 0.75, 0.7], [L.goal[0], L.goal[1], 1.0, 0.75]]) {
      const gr = d.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(0.55, `rgba(0,0,0,${k * 0.85})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr; d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill();
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(dk, 0, 0); c.setTransform(s, 0, 0, s, 0, 0);
  }
  // being watched: the edges glow red
  const watch = Math.min(1, Math.max(0, ...g.wit.map((w) => (w.saw ? 0 : w.alert))));
  if (watch > 0.02) {
    const gr = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); gr.addColorStop(0, 'rgba(255,40,30,0)'); gr.addColorStop(1, `rgba(255,40,30,${0.45 * watch})`);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  }
  // goal label
  c.fillStyle = '#ffe7a8'; c.font = 'bold 0.34px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
  label(c, L.goal[2], Math.min(W - 1, Math.max(1, L.goal[0])), L.goal[1] - 0.75 > 0.4 ? L.goal[1] - 0.75 : L.goal[1] + 1.15);
  // you
  c.fillStyle = 'rgba(120,255,190,.22)'; c.beginPath(); c.arc(g.p.x, g.p.y, R + 0.22, 0, Math.PI * 2); c.fill();
  token(c, g.p.x, g.p.y, R + 0.08, pic(ptSrc(L.pt)), L.icon, g.creep ? '#9fd8bd' : '#c8ffe0', g.creep ? '#3a6b55' : '#2f8a63');
  if (watch > 0.02) {   // the "?" over your head filling up
    const y0 = g.p.y - 0.85;
    c.fillStyle = 'rgba(0,0,0,.65)'; c.beginPath(); c.arc(g.p.x, y0, 0.26, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(g.p.x, y0); c.arc(g.p.x, y0, 0.26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * watch); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 0.32px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', g.p.x, y0 + 0.01);
  }
  drawMini(g, t);
}
// the little map: no walls — only where everyone is, which way the witnesses look, and the goal
function drawMini(g, t) {
  const c = st.mx, s = st.mpx, L = g.L, mv = st.mv; if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, mv.width, mv.height); c.setTransform(s, 0, 0, s, 0, 0);
  c.strokeStyle = 'rgba(227,181,82,.12)'; c.lineWidth = 0.04;
  for (let x = 2; x < W; x += 2) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
  for (let y = 2; y < H; y += 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  for (const w of g.wit) cone(c, L, w, w.saw ? 'rgba(160,160,170,.28)' : w.alert > 0 ? `rgba(255,${Math.round(160 - 120 * w.alert)},70,${0.45 + 0.3 * w.alert})` : 'rgba(255,214,110,.4)');
  // goal
  c.save(); c.translate(L.goal[0], L.goal[1]); c.rotate(t); c.fillStyle = '#ffd36a'; c.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.28 : 0.62, a = i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fill(); c.restore();
  for (const w of g.wit) { c.fillStyle = w.saw ? '#ff5a4a' : '#ffe2a0'; c.strokeStyle = '#1a1424'; c.lineWidth = 0.1; c.beginPath(); c.arc(w.x, w.y, 0.42, 0, Math.PI * 2); c.fill(); c.stroke(); }
  const pr = 0.5 + Math.sin(t * 6) * 0.08;
  c.fillStyle = '#5dffb0'; c.strokeStyle = '#0c2a1c'; c.lineWidth = 0.12; c.beginPath(); c.arc(g.p.x, g.p.y, pr, 0, Math.PI * 2); c.fill(); c.stroke();
}
// a piece of furniture from above: a soft shadow, then the picture fitted into its box
// (a row of seats repeats the picture along its length)
function sprite(c, img, x, y, w, h, tile = false) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 0.25 * st.px; c.shadowOffsetY = 0.08 * st.px;
  if (tile) {
    const pw = h * img.width / img.height, n = Math.max(1, Math.round(w / pw)), each = w / n;
    for (let i = 0; i < n; i++) c.drawImage(img, x + i * each, y, each, h);
  } else {
    const k = Math.min(w / img.width, h / img.height) * 1.08, dw = img.width * k, dh = img.height * k;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
  c.restore();
}
// a round portrait token (the top middle of the picture: the face), else the emoji
function token(c, x, y, r, img, icon, ring, fill) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 0.2 * st.px; c.shadowOffsetY = 0.05 * st.px;
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore();
  if (img) {
    c.save(); c.beginPath(); c.arc(x, y, r - 0.03, 0, Math.PI * 2); c.clip();
    const sw = img.width * 0.62, sx = (img.width - sw) / 2, sy = img.height * 0.04;
    c.drawImage(img, sx, sy, sw, sw, x - r, y - r, r * 2, r * 2); c.restore();
  } else { c.font = `${r * 1.1}px "Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(icon, x, y + 0.02); }
  c.strokeStyle = ring; c.lineWidth = 0.07; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}
function cone(c, L, w, fill, edge = null, bleed = 0) {   // bleed: carry on a little into what blocks it (so a torch lights the furniture's face)
  // the view, cut short by walls: cast a fan of rays
  const n = 28, a0 = (w.ang - w.fov / 2) * Math.PI / 180, a1 = (w.ang + w.fov / 2) * Math.PI / 180;
  c.fillStyle = fill; c.beginPath(); c.moveTo(w.x, w.y);
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, ex = w.x + Math.cos(a) * w.range, ey = w.y + Math.sin(a) * w.range;
    let best = 1;
    for (const r of L.walls) { const h = rayRect(w.x, w.y, ex, ey, r); if (h < best) best = h; }
    const k = best < 1 ? Math.min(1, best + bleed / w.range) : 1;
    c.lineTo(w.x + (ex - w.x) * k, w.y + (ey - w.y) * k);
  }
  c.closePath(); c.fill();
  if (edge) { c.save(); c.strokeStyle = edge; c.lineWidth = 0.045; c.setLineDash([0.16, 0.1]); c.stroke(); c.restore(); }
}
// text with a dark outline, readable on any floor
function label(c, text, x, y) { c.save(); c.lineJoin = 'round'; c.lineWidth = 0.09; c.strokeStyle = 'rgba(12,8,22,.88)'; c.strokeText(text, x, y); c.fillText(text, x, y); c.restore(); }
function rayRect(ax, ay, bx, by, [x, y, w, h]) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - x], [dx, x + w - ax], [-dy, ay - y], [dy, y + h - ay]]) {
    if (p === 0) { if (q < 0) return 1; continue; }
    const r = q / p; if (p < 0) { if (r > t1) return 1; if (r > t0) t0 = r; } else { if (r < t0) return 1; if (r < t1) t1 = r; }
  }
  return t0;
}

// ---------- switching it on (free mode) ----------
export function askEnable(onDone) {
  const o = el('div', '', `<div style="width:min(520px,92vw);background:linear-gradient(#1d1830,#120e20);border:1px solid #e3b552;border-radius:16px;padding:22px 26px;color:#f4ead2;font-family:'Microsoft YaHei',system-ui,sans-serif;line-height:1.75">
    <div style="color:#e3b552;letter-spacing:.3em;font-size:12px">${T('设置', 'SETTINGS')}</div><h2 style="margin:6px 0 10px;color:#ffd98a">${T('🎭 开启「潜行回忆」？', '🎭 Turn on "Sneak · That Night"?')}</h2>
    <p>${T('潜行回忆会以凶手的视角，重走案发当晚的路线——谁在什么时候、从哪里走到了哪里，全都一清二楚。', 'Sneak · That Night replays the night of the murder through the killers\' eyes — who went where, and when, laid bare.')}</p>
    <p style="color:#ffb3a0">${T('⚠ 这里包含两桩案子的全部真相。开启后，甲板地图上会标出关卡所在的房间。', '⚠ It gives away the whole truth of both cases. Once on, the deck map marks the rooms where the levels are.')}</p>
    <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px"><button data-no style="font:inherit;color:#f6ecd8;background:rgba(28,18,44,.92);border:1px solid #e3b552;border-radius:10px;padding:8px 18px;cursor:pointer">${T('取消', 'Cancel')}</button><button data-yes style="font:inherit;font-weight:700;color:#2a1a00;background:#e3b552;border:1px solid #e3b552;border-radius:10px;padding:8px 18px;cursor:pointer">${T('开启', 'Turn on')}</button></div></div>`);
  o.style.cssText = 'position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(3,5,12,.72)';
  document.body.append(o);
  const end = (yes) => { o.remove(); if (yes) setSneakOn(true); onDone?.(yes); };
  o.querySelector('[data-yes]').onclick = () => end(true);
  o.querySelector('[data-no]').onclick = () => end(false);
}

// ---------- the unlock: cards fan out, then fly into the title-screen button ----------
const UCSS = `
#sk-unlock{position:fixed;inset:0;z-index:95;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%,rgba(40,28,64,.8),rgba(3,4,12,.95) 70%);font-family:'Microsoft YaHei',system-ui,sans-serif;color:#f4ead2;opacity:0;transition:opacity .5s}
#sk-unlock.on{opacity:1}
#sk-unlock .fan{position:relative;width:min(760px,94vw);height:230px;margin-bottom:14px}
#sk-unlock .fan div{position:absolute;left:50%;top:50%;width:min(260px,34vw);aspect-ratio:16/9;margin:calc(min(260px,34vw)*-.28) 0 0 calc(min(260px,34vw)*-.5);border-radius:12px;border:2px solid #e3b552;background:#120e20 center/cover;box-shadow:0 14px 40px rgba(0,0,0,.7);transform:translateY(60px) scale(.6) rotate(0);opacity:0;transition:transform .9s cubic-bezier(.2,.9,.3,1.2),opacity .6s}
#sk-unlock .k{letter-spacing:.5em;color:#e3b552;font-size:13px;opacity:0;transform:translateY(10px);transition:all .6s .9s}
#sk-unlock h2{margin:8px 0 6px;font-size:34px;color:#ffd98a;text-shadow:0 0 24px rgba(255,200,90,.55);opacity:0;transform:scale(.8);transition:all .7s 1.1s}
#sk-unlock p{max-width:520px;text-align:center;line-height:1.8;margin:4px 16px;opacity:0;transition:opacity .6s 1.5s}
#sk-unlock button{margin-top:16px;font:inherit;font-weight:700;color:#2a1a00;background:#e3b552;border:0;border-radius:10px;padding:9px 26px;cursor:pointer;opacity:0;transition:opacity .5s 1.9s}
#sk-unlock.on .k,#sk-unlock.on h2,#sk-unlock.on p,#sk-unlock.on button{opacity:1;transform:none}
#sk-unlock.fly .fan,#sk-unlock.fly .k,#sk-unlock.fly h2,#sk-unlock.fly p,#sk-unlock.fly button{transition:all .7s ease-in;opacity:0}
.sk-new{animation:skNew 1.6s ease-out 2}
@keyframes skNew{0%{box-shadow:0 0 0 0 rgba(255,214,120,.9);transform:scale(1.12)}60%{box-shadow:0 0 0 18px rgba(255,214,120,0);transform:scale(1)}100%{box-shadow:0 0 0 0 rgba(255,214,120,0)}}`;
export function playUnlock(onDone) {
  if (!document.getElementById('sk-unlock-css')) { const s = el('style'); s.id = 'sk-unlock-css'; s.textContent = UCSS; document.head.append(s); }
  const ids = ['zhe', 'priya', 'hamid', 'captain', 'ian'];
  const o = el('div', '', `<div class="fan">${ids.map((id) => `<div style="background-image:url(${A}${LEVELS[id].cover})"></div>`).join('')}</div>
    <div class="k">${T('新玩法', 'UNLOCKED')}</div><h2>🎭 ${T('潜行回忆 · 已开启', 'Sneak · That Night — unlocked')}</h2>
    <p>${T('你已经知道了那一晚的真相。现在，换成凶手的眼睛，打着手电筒，再走一遍他们走过的路。', 'You know the truth of that night now. This time, see it through the killers\' eyes — torch in hand, walk the way they walked.')}</p>
    <p style="font-size:13.5px;opacity:.8">${T('自由游览时，甲板地图上会标出关卡；标题页上可以随时关掉。', 'In free exploring the deck map marks the levels; you can switch it off on the title screen.')}</p>
    <button>${T('好', 'OK')}</button>`);
  o.id = 'sk-unlock'; document.body.append(o);
  try { localStorage.setItem(UNLOCK_KEY, '1'); } catch { /* full */ }
  setSneakOn(true);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    o.classList.add('on');
    o.querySelectorAll('.fan div').forEach((c, i) => {   // fan the five covers out
      const k = i - 2;
      setTimeout(() => { c.style.opacity = '1'; c.style.transform = `translate(${k * 118}px, ${Math.abs(k) * 16}px) rotate(${k * 7}deg)`; c.style.zIndex = String(10 - Math.abs(k)); }, 150 + i * 110);
    });
  }));
  play('trust', { vol: 0.8 });
  let done = false;
  const close = () => {
    if (done) return; done = true;
    o.classList.add('fly');
    setTimeout(() => { o.style.opacity = '0'; }, 350);
    setTimeout(() => { o.remove(); onDone?.(); }, 900);
  };
  o.querySelector('button').onclick = close;
}

// for testing
export const _sneak = { get st() { return st; }, LEVELS, sees, blocked };
