/* How a reel is told (Francisco, 26 December 2026: "add options for the narrator, like, serious, movie, funny, sarcastic. You
   pick some frameworks"). The voice is always The Tennis Broker's; a style is what it is given to say and how it is asked to
   say it. Whatever the style, a line is held to the same check (story.js checked): true, and kind to whoever lost.

     id, title, line   as they are chosen
     how               the delivery asked of the voice for each tone a line can have (story.js TONES)
     write, ways       what Claude is told of it, and where its tellings start from (brief.js)

   A delivery is each of its directions in brackets of its own, as The Tennis Broker's calls have theirs, and only such as leave
   the voice whole. Francisco, 26 December 2026, of the first ("[low, slow, cinematic]", "[hushed, close, slow]"): "The narrator's
   voice sounded like a whisper". Measured, those lines were voiced a third as much as the umpire's calls beside them; "[measured]
   [calm] [authoritative] [slow]" is not. So nothing here asks for low, hushed, soft or close (test/styles.test.mjs). */
export const STYLES = [
  {
    id: 'trailer', title: 'Film Trailer', line: 'Slow. Gives nothing away.',
    how: {
      plain: '[measured] [authoritative] [slow]', building: '[authoritative] [dramatic]', still: '[measured] [calm] [slow]',
      struck: '[firm] [dramatic]', warm: '[warm] [measured]', wry: '[deadpan] [slow]',
    },
    write: `Write a film trailer, not a match report. A report explains the figures. A trailer makes people want the ending:
- Say what the figures feel like, what they hide, or what is coming.
- One idea a line. Fragments are good. Let the full stops do the work.
- Withhold. Make them wait for the thing they want to know.`,
    ways: [
      'Dry. Say less than you know.', 'Tender. These are friends, and it mattered.', 'Suspicious of the scoreboard, as if it were hiding something.', 'As if it had happened a long time ago.',
      'Built on one word that comes back at the end meaning something else.', 'In questions, until the turn. Then none.', 'Very few words. Several pages with three or fewer.',
    ],
  },
  {
    id: 'record', title: 'Documentary', line: 'Exact, as if it were history.',
    how: {
      plain: '[calm] [measured] [authoritative]', building: '[measured] [serious]', still: '[calm] [measured] [slow]',
      struck: '[firm] [measured]', warm: '[warm] [calm]', wry: '[measured] [calm]',
    },
    write: `Write a serious historical documentary about it, as if this match between friends were an event that scholars still discuss:
- Whole sentences, plain and formal. Past tense. Never excited.
- The comedy, if there is any, is that it never lets on. No jokes and no winks.
- Treat the scoreboard as a document, and the match as a matter of record.`,
    ways: ['As an archivist who has read every page.', 'As a historian correcting the popular version.', 'As the opening of a very long series.', 'As evidence, laid out in order.', 'With the restraint of someone who was moved, and won’t say so.'],
  },
  {
    id: 'wild', title: 'Nature Film', line: 'Unhurried, and rather amazed.',
    how: {
      plain: '[curious] [unhurried]', building: '[fascinated] [measured]', still: '[calm] [unhurried]',
      struck: '[amazed]', warm: '[warm] [unhurried]', wry: '[amused] [measured]',
    },
    write: `Write the commentary of a wildlife film, with tennis players as the animals:
- Present tense, patient and full of wonder. You are watching a species you love and only half understand.
- Territory, instinct, ritual, the herd, the season. Affectionate: never make anyone look foolish.
- Don’t imitate or name any real presenter.`,
    ways: ['As the first person ever to see this species.', 'As if waiting all season for this moment.', 'About territory, and who holds it.', 'About ritual, and why they do it.', 'About how strange it is that they part as friends.'],
  },
  {
    id: 'dry', title: 'Dry Wit', line: 'Unimpressed, or so it says.',
    how: {
      plain: '[deadpan]', building: '[deadpan] [measured]', still: '[deadpan] [slow]',
      struck: '[deadpan] [firm]', warm: '[warm] [amused]', wry: '[sarcastic]',
    },
    write: `Write it as the sarcastic friend who was watching from the next court:
- Understatement, never insult. The joke is on tennis, on taking it this seriously, and on you for watching; never on how anyone played.
- Tease both sides alike. Whoever lost should laugh first.
- Underneath, you were rooting for them, and once, near the end, it nearly shows.`,
    ways: ['As if you had somewhere better to be.', 'As an expert nobody asked.', 'As if reading the terms and conditions.', 'Increasingly invested, and denying it.', 'As if you’d predicted all of it, badly.'],
  },
  {
    id: 'live', title: 'Live Commentary', line: 'Loving every single point.',
    how: {
      plain: '[excited]', building: '[excited] [dramatic]', still: '[measured] [excited]',
      struck: '[ecstatic]', warm: '[happy]', wry: '[amused] [excited]',
    },
    write: `Write live commentary by someone who can’t believe their luck:
- Present tense, short bursts, exclamation marks where they are earned. You are seeing each page as it comes up.
- React; don’t explain. Joy for both sides alike.
- You can’t see the play itself, only the scoreboard, so be amazed by that.`,
    ways: ['Trying to stay professional, and failing.', 'As if it were the biggest match on earth.', 'Talking to someone sitting next to you.', 'Losing your voice by the end.', 'Convinced of the wrong ending until the turn.'],
  },
  {
    id: 'tale', title: 'Storybook', line: 'Once upon a match.',
    how: {
      plain: '[warm] [unhurried]', building: '[warm] [curious]', still: '[warm] [calm] [slow]',
      struck: '[delighted]', warm: '[warm] [happy]', wry: '[playful]',
    },
    write: `Write it as a story read aloud to children and to the grown-ups pretending not to listen:
- Past tense, simple words, a teller who loves these people.
- The match is a journey: a road, a wood, a bridge, a way home. Keep it light.
- A happy ending for everybody, whoever won.`,
    ways: ['As a fairy tale.', 'As a bedtime story that is meant to be calming, and isn’t.', 'As a book somebody has read a hundred times.', 'As a tale about friendship with some tennis in it.', 'As an adventure with a map.'],
  },
];
export const USUAL_STYLE = 'trailer';
export const styleOf = (id) => STYLES.find((s) => s.id === id) || STYLES[0];
