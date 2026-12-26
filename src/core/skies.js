/* The weather's symbols, small and in outline, for one line of words: on a reel's opening (studio/reel.js) and under where a match was
   played (src/screens/ReelPlace.js). Each is one path on a 24-point grid, its strokes 1.8 with round ends. And the Apple logo,
   Apple's own shape as its App Store badge has it (studio/badge.js): drawn, so that it is there whatever the type, as the credit Apple asks for
   wherever its weather shows is the logo and the word Weather. */
const LOW = 'M9.4 19.6h8a3.7 3.7 0 0 0 .5-7.35A5 5 0 0 0 8.5 11.7a4 4 0 0 0 .9 7.9z'; // with something behind it
const HIGH = 'M7 14.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 5.6 4.5 4.5 0 0 0 7 14.5z'; // with something under it
export const SKIES = {
  sun: 'M12 2.6v2.2M12 19.2v2.2M3.4 12h2.2M18.4 12h2.2M5.9 5.9l1.5 1.5M16.6 16.6l1.5 1.5M5.9 18.1l1.5-1.5M16.6 7.4l1.5-1.5M16.4 12a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 1 1 8.8 0z',
  suncloud: `${LOW}M5.4 10.3A3.5 3.5 0 1 1 11.3 6.8M8.2 1.4v1.3M1.6 7.9h1.3M3.5 3.2l.95.95M12.9 3.2l-.95.95`,
  moon: 'M19 14.3A7.5 7.5 0 1 1 9.7 5a6 6 0 0 0 9.3 9.3z',
  mooncloud: `${LOW}M4.9 11.1A5 5 0 0 1 8 2.4a4.4 4.4 0 0 0 3.6 5`,
  cloud: 'M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.5 4.5 0 0 0 7 18.5z',
  rain: `${HIGH}M8.6 17.6l-1 2.9M12.7 17.6l-1 2.9M16.8 17.6l-1 2.9`,
  snow: `${HIGH}M8 18h.01M12 18h.01M16 18h.01M10 21.2h.01M14 21.2h.01`,
  storm: `${HIGH}M12.8 14.5l-2.4 4h3l-2 4`,
  wind: 'M3 9.4h10.2a2.7 2.7 0 1 0-2.6-3.5M3 13.2h15.1a2.7 2.7 0 1 1-2.6 3.5M3 17h7',
  fog: `${HIGH}M5.5 17.8h13M7.5 21.2h9`,
  cold: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.6 4.4L12 6.6l2.4-2.2M9.6 19.6L12 17.4l2.4 2.2',
};
export const APPLE = {
  box: [9.97, 8.72, 17.72, 21.78], // x, y, width, height
  path: 'M24.76888,20.30068a4.94881,4.94881,0,0,1,2.35656-4.15206,5.06566,5.06566,0,0,0-3.99116-2.15768c-1.67924-.17626-3.30719,1.00483-4.1629,1.00483-.87227,0-2.18977-.98733-3.6085-.95814a5.31529,5.31529,0,0,0-4.47292,2.72787c-1.934,3.34842-.49141,8.26947,1.3612,10.97608.9269,1.32535,2.01018,2.8058,3.42763,2.7533,1.38706-.05753,1.9051-.88448,3.5794-.88448,1.65876,0,2.14479.88448,3.591.8511,1.48838-.02416,2.42613-1.33124,3.32051-2.66914a10.962,10.962,0,0,0,1.51842-3.09251A4.78205,4.78205,0,0,1,24.76888,20.30068ZM22.03725,12.21089a4.87248,4.87248,0,0,0,1.11452-3.49062,4.95746,4.95746,0,0,0-3.20758,1.65961,4.63634,4.63634,0,0,0-1.14371,3.36139A4.09905,4.09905,0,0,0,22.03725,12.21089Z',
};
