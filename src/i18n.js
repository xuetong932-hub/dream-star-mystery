// Language of the whole game: 中文 (default) or English. Chosen on the title
// screen / HUD and kept in localStorage; switching reloads the page so every
// module (rooms, props, story data, canvas textures) is built in that language.
export const LANG = (() => { try { return localStorage.getItem('dreamship.lang') === 'en' ? 'en' : 'zh'; } catch { return 'zh'; } })();
export const EN = LANG === 'en';
// T('中文', 'English') → the string for the current language
export const T = (zh, en) => (EN ? en : zh);
export function setLang(l) {
  try { localStorage.setItem('dreamship.lang', l); } catch { /* private mode */ }
  location.reload();
}
// handwriting fonts for the notes, ledgers and cards painted on canvas
export const HAND_FONT = EN ? '"Segoe Print","Bradley Hand","Comic Sans MS",cursive' : '"KaiTi","STKaiti","Kaiti SC",serif';
document.documentElement.lang = EN ? 'en' : 'zh-CN';
