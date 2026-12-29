/* How a reel is told (Francisco, 26 December 2026: "add options for the narrator, like, serious, movie, funny, sarcastic. You
   pick some frameworks"). The voice is always The Tennis Broker's; a style is what it is given to say and how it is asked to
   say it. Whatever the style, a line is held to the same check (story.js checked): true, and kind to whoever lost.

     id, title, line   as they are chosen
     how               the delivery asked of the voice for each tone a line can have (story.js TONES)
     write, ways       what whoever writes is told of it, and where its tellings start from (brief.js)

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
    write: `Tell it as a film trailer that is about these people:
- Open on a promise or a doubt, hold something back, and let the ending answer it.
- Plain, spare sentences, past or present. One idea a line, and each leaves something for the next.`,
    ways: ['Dry. Say less than you know.', 'Tender. These are friends, and it mattered.', 'Suspicious of the scoreboard, as if it were hiding something.', 'As if it had happened a long time ago.', 'Built on one number that comes back at the end meaning something else.', 'Built on the one thing that nearly happened.'],
  },
  {
    id: 'record', title: 'Documentary', line: 'Exact, as if it were history.',
    how: {
      plain: '[calm] [measured] [authoritative]', building: '[measured] [serious]', still: '[calm] [measured] [slow]',
      struck: '[firm] [measured]', warm: '[warm] [calm]', wry: '[measured] [calm]',
    },
    write: `Tell it as a serious historical documentary, as if this match between friends were an event that scholars still discuss:
- Whole sentences, plain and formal. Past tense. One thing leading to another.
- The comedy, if there is any, is that it never lets on. No jokes and no winks.`,
    ways: ['As an archivist who has read every page.', 'As a historian correcting the popular version.', 'As a case being made, one piece of evidence after another.', 'As an account of causes: what led to what.', 'With the restraint of someone who was moved, and won’t say so.'],
  },
  {
    id: 'wild', title: 'Nature Film', line: 'Unhurried, and rather amazed.',
    how: {
      plain: '[curious] [unhurried]', building: '[fascinated] [measured]', still: '[calm] [unhurried]',
      struck: '[amazed]', warm: '[warm] [unhurried]', wry: '[amused] [measured]',
    },
    write: `Tell it as a wildlife film whose animals are tennis players:
- Patient, and full of wonder. You are watching a species you love and only half understand, and following two of them through one encounter.
- Territory, instinct, ritual: whatever fits what really happened in this match. Affectionate: never make anyone look foolish.
- Don’t imitate or name any real presenter.`,
    ways: ['As the first person ever to see this species.', 'As if you had waited all season for this encounter.', 'About territory: who held it, and when it changed hands.', 'About survival: who was nearly caught, and got away.', 'About how strange it is that they part as friends.'],
  },
  {
    id: 'dry', title: 'Dry Wit', line: 'Unimpressed, or so it says.',
    how: {
      plain: '[deadpan]', building: '[deadpan] [measured]', still: '[deadpan] [slow]',
      struck: '[deadpan] [firm]', warm: '[warm] [amused]', wry: '[sarcastic]',
    },
    write: `Tell it as the sarcastic friend who watched the whole thing from the next court:
- Understatement, never insult. The joke is on tennis, on taking it this seriously, and on you for having watched; never on how anyone played.
- Tease both sides alike. Whoever lost should laugh first.
- You know exactly what happened, and it shows. Near the end it nearly shows that you cared.`,
    ways: ['As if you had somewhere better to be.', 'As an expert nobody asked.', 'As a complaint that turns into praise.', 'Increasingly invested, and denying it.', 'As if you’d predicted all of it, badly.'],
  },
  {
    id: 'live', title: 'Live Commentary', line: 'Loving every single point.',
    how: {
      plain: '[excited]', building: '[excited] [dramatic]', still: '[measured] [excited]',
      struck: '[ecstatic]', warm: '[happy]', wry: '[amused] [excited]',
    },
    write: `Tell it as someone who saw it and can’t wait to tell a friend:
- Quick, spoken, delighted. An exclamation mark on two or three lines at most, for the moments that earn it: on every line it is shouting.
- You’re excited about what happened, so say what happened: who, when, what it meant. Being excited about nothing is noise.
- Joy for both sides alike.`,
    ways: ['Trying to tell it in order, and nearly giving the best bit away.', 'As if it were the biggest match on earth.', 'To someone who left early.', 'To someone who only saw the score.', 'Convinced of the wrong ending until the turn.'],
  },
  {
    id: 'tale', title: 'Storybook', line: 'Once upon a match.',
    how: {
      plain: '[warm] [unhurried]', building: '[warm] [curious]', still: '[warm] [calm] [slow]',
      struck: '[delighted]', warm: '[warm] [happy]', wry: '[playful]',
    },
    write: `Tell it as a story read aloud to children and to the grown-ups pretending not to listen:
- Past tense, simple words, a teller who loves these people.
- One simple picture to hold it together (a road, a wood, a bridge, a door), and what really happened in the match told through it.
- A happy ending for everybody, whoever won.`,
    ways: ['As a fairy tale.', 'As a bedtime story that is meant to be calming, and isn’t.', 'As a book somebody has read a hundred times.', 'As a tale about friendship with some tennis in it.', 'As an adventure with a map.'],
  },
];
export const USUAL_STYLE = 'trailer';
export const styleOf = (id) => STYLES.find((s) => s.id === id) || STYLES[0];
