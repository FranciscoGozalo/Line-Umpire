/* The photographs a reel can stand on (Francisco, 27 December 2026: "they must be tennis related… court lines; a racquet on the floor
   with a ball; a court and floodlights"; of these eight, "Images are perfect, deploy"). Each lies under one even layer, the same all over
   the page and from the first moment to the last (studio/photograph.js; Francisco: "It should be a simple layer. So like image, layer to
   blur, and darken a little bit, and then the text"). The files are assets/photographs, 540 by 960; tools/photographs.mjs puts them in
   the app. */
export const PHOTOGRAPHS = [
  { id: 'racquet', name: 'Racquet and Ball' },
  { id: 'line', name: 'On the Line' },
  { id: 'floodlights', name: 'Floodlights' },
  { id: 'rain', name: 'After the Rain' },
  { id: 'chair', name: 'The Umpire’s Chair' },
  { id: 'shadow', name: 'The Chair’s Shadow' },
  { id: 'net', name: 'The Net' },
  { id: 'grass', name: 'Grass' },
];
export const PLAIN = { id: 'plain', name: 'Plain' }; // the reel's own ground, with none
export const BACKGROUNDS = [PLAIN, ...PHOTOGRAPHS];
// The one asked for, as long as it is there; else the first photograph, which a reel has until somebody chooses.
export const backgroundOf = (id) => (BACKGROUNDS.some((b) => b.id === id) ? id : PHOTOGRAPHS[0].id);
