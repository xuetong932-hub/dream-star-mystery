// 《竖琴弦上的血》 — the story data in the language in use.
// Chinese: data_zh.js (the original); English: data_en.js (same data, English text).
import * as ZH from './data_zh.js';
import * as EN_DATA from './data_en.js';
import { EN } from '../i18n.js';

const D = EN ? EN_DATA : ZH;
export const { CAST, CONSPIRATORS, SUSPECTS, WITNESSES, PROFESSIONS, VOYAGE_START, CHAPTERS, CLUES, TALK, DIARY, MEMORY, ENDINGS, EPILOGUE } = D;

// the four extra playable roles (chef, fiancée, Priya, Hamid) — see roles_extra.js
import { PROFESSIONS_X, DIARY_X, MEMORY_X, EPILOGUE_X } from './roles_extra.js';
Object.assign(PROFESSIONS, PROFESSIONS_X);
Object.assign(DIARY, DIARY_X);
Object.assign(MEMORY, MEMORY_X);
Object.assign(EPILOGUE, EPILOGUE_X);
