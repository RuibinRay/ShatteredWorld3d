// portraits.js: the hero pictures of the select screen, the fight bar and the talk panel. A hero in HD has a generated
// high-resolution portrait (assets/portraits/<id>.jpg, and <id>_face.jpg for small places; logged in docs/asset_log.csv);
// everyone else keeps the pixel portrait from the 2D game. ?oldart shows the pixel portraits for all.
const OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('oldart');
export const HD = new Set(OLD ? [] : ['kael', 'isolde', 'jax', 'vega']);
export const pixelArt = (id) => `assets/heroes/hero_${id}.png`;
export const faceArt = (id) => HD.has(id) ? `assets/portraits/${id}_face.jpg` : pixelArt(id);
export const fullArt = (id) => HD.has(id) ? `assets/portraits/${id}.jpg` : null;
// a drawn picture must be smoothed when it is made smaller; a pixel one must not
export const setFace = (img, id, src) => { img.style.imageRendering = HD.has(id) ? 'auto' : 'pixelated'; img.src = src || faceArt(id); };
