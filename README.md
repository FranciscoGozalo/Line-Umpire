# The Tennis Umpire

An app for Apple Watch that keeps the score of a tennis match, which iPhone calls out loud in The Tennis Broker voice, with
the players' names. Tap the side that won the point: "Fifteen–love." "Advantage Ana." "Game, Ben. Ben leads three games to
two. Change ends." iPhone is its scoreboard, keeps the finished matches and makes a reel of each.

It was Line Umpire, which called the lines from a camera on the back fence. On 23 December 2026 Francisco asked for a
match score with an umpire that calls it, then for that to be an app of its own, for tennis alone, made from this one,
with its technology and its look reworked where needed, and in The Tennis Broker voice and no other. The camera, the
ball tracking, the live link and its site are gone from here and are in this repository's history (3d905f8); the scoring,
the look, the voice's recordings of the game scores and the Watch are what it grew from. On the App Store and in Expo it
is the same app (`com.franciscogozalo.lineumpire`). Its whole name is The Tennis Umpire (Francisco, 27 December 2026: "Name and site like the
tennis broker"), wherever it is given whole (`src/core/brand.js`); under its icon, and where there is room for one word, it is Umpire.

## How it is made

- **The score is kept on the Watch, and nowhere else** (Francisco, 24 December 2026: "The score tracking during the match
  needs to exist only on the watch, not the phone. The phone can be used as a tiny scoreboard instead"). `targets/watch`
  (SwiftUI) has the toss, the match and the words of each call, with no iPhone needed. A match can run as a tennis
  workout, which keeps the app on the screen and going with the wrist down.
- **iPhone** (`src`, Expo and React Native) shows the match as a scoreboard to read from the court, with nothing on it that
  changes the score; keeps the finished matches, 3,000 of them, with their numbers (`src/core/stats.js`), in doubles player by
  player; has a page for each player over all of theirs (`src/core/players.js`); makes the reels; and records names. `modules/umpire` is its native side: the voice, and the link with the Watch.
- **The toss is a silver coin** (Francisco, 26 December 2026: "I like the idea of this one, but skip the hand", "Use the players
  Initials", "Try a silver coin both sides"), flat as the rest of the app is, with a side's initial on each face: flicked up,
  turning over and landing, the same on iPhone (`src/ui/coin.js`) and on the Watch (`targets/watch/TossView.swift`), one set of
  rules for how it moves (`src/core/coin.js` and `Coin.swift`, held together by `test/coin.json`). On iPhone it is heard, and the
  umpire says who won it, in one of many ways ("Add fx sound and audio that announces the winner. Variations so it doesn't
  become repetitive"): the coin's sounds are made by `tools/coin.py`, the words are recordings like any other. A toss on the
  Watch is felt there, and iPhone names who won it where it is calling. It flies as high as the screen is (Francisco, 29 December 2026:
  "The toss animation the coin flies very little and looks to spaced where it lands"): up until its middle is at the very top, past
  whatever is written there, and down by the words that say who won, with nothing between them; the coin, its words and its buttons are
  one group in the middle of whatever room there is (`tossRoom` and `tossOn` in `src/core/coin.js`), on every shape of iPhone and iPhone Duo.
  The Watch's is drawn over its page in the same way, and never given more room than the page has.
- **The toss is part of the match itself** (Francisco, 27 December 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm up is
  before toss"): a match once started has its warm-up, if it is on, then Who Serves First?, by the coin or by a tap on whoever it is, then,
  after a toss, Play, once they are in their places; its first call and its time begin with play, and there is no score, fault or double
  pinch before it. All of it is on the Watch (`targets/watch/Opening.swift`, `TossView.swift`) and on iPhone (`src/screens/Opening.js`)
  alike, whichever is nearer: `waits` in a match says what it waits for (`src/core/match.js`, `Match.swift`), and what is said on iPhone goes to the
  Watch, which does it once (`opens` in `src/core/state.js`, `Opens` in `Start.swift`). In doubles, tapping a pair on the Watch, or a toss, asks
  which of the two; iPhone lists all four. Undo on the Watch goes back to it for as long as no point has been played.
- **Connect a Speaker** (Francisco, 26 December 2026: "add a bluetooth button on the app to remind the user to connect to a
  speaker", "Do the native change a build from the onset") is on the match's page as it opens, and on the scoreboard while there is none and its calls
  are on. It opens iPhone's own list of speakers (`modules/umpire/ios/Speaker.swift`, Apple's AVRoutePickerView lying unseen over
  the button the app draws, `src/ui/speaker.js`), so a Bluetooth speaker already paired is one touch away, and says the name of the
  one connected. A new one is still paired in Settings › Bluetooth first. Its picture is a loudspeaker: Bluetooth's own mark is a
  trademark, and Apple has no symbol of it. From 1.3.0; a build before it has no such button, whatever its update. Beside it, as
  a match opens, a play button says a line as loud as in a match, to set the volume by.
- **The calls go on with iPhone locked**, or with another app in front (the same day: "1 is critical"), so that it can lie in a bag
  beside the speaker. Opening a match's scoreboard starts them, Call the Score on Playing Now turns them off and on, and they end
  two minutes after the match does. One set up on iPhone is called from its start, and so is the next match begun within the hour of
  one that was called, though that one was ended before a point was played (from 1.5.0 (20): until then it was forgotten, and the next was
  silent); any other played on the Watch is never called from a pocket, though the Watch wakes the app and its scoreboard
  opens unseen (`calledOn` in `src/core/state.js`). Between calls iPhone plays a tone nobody can hear, which keeps the app running, as iOS lets
  one that is playing sound (`UIBackgroundModes`), and a Bluetooth speaker from going to sleep; after a quarter of an hour without
  a call it stops, and the Watch's next call wakes the app. Swiped away in the App Switcher, Umpire is silent until it is opened
  again. The call never waits for the JavaScript (`Link.swift` `say`, `Voice.swift`; `calling` and `follow` in `src/umpire.js`).
- **Lengths for an hour's court** (the same day): best of three or one set, both also in short sets to four; a pro set to eight; and
  a match tie-break by itself (`games` in the format: 6, 4, 8 or 0, the same in `score.js` and `Score.swift`). From 1.3.1
  each is called in full (The voice, below); 1.3.0 leaves out a set lost in short sets and says figures past six games.
- **A warm-up as long as they like** counts down on the Watch and on iPhone, among a match's rules, off to begin with (Francisco, 30 December
  2026: "could the warm-up be variable, defined by the user and on start have a line saying it has started as well as one for when it
  finishes"; until 1.5.0 (19) it was five minutes, then "Time."): one minute to twenty, five until they set it (`WARM` and `warmFor` in
  `src/core/score.js`, `Format.warmFor` on the Watch; `warm` stays true or false beside it, as an app from before reads it). The umpire
  calls it as it starts, in five of The Tennis Broker's own lines and recordings, those for one court; and once it is over, felt on the
  wrist too, in six of its own, which say to get ready for the match and come to the net for the toss, as that is what follows. Ended
  early, by End Warm-Up on either, it is called then, and never twice (`Warm.called` in `Umpire.swift`, `opening` in `src/umpire.js`).
  As it runs, − and + take a minute off it or add one, on either, and go on while they are held, as The Tennis Broker's do on iPhone
  (Francisco, the same day: "Allow the warm-up to be increased and reduced after the warm up is already running like the tennis broker does,
  saying when its due to finish (time wise too)"): a minute to go at least, 99 at most, and neither once its time is up (`warmBy`,
  `Warm.can`). Between them is when it ends by the clock on the wall, and on iPhone what they have come to, "2 min added". It is for this
  match alone; the next is as long as its rules say. End Warm-Up is just under them on the Watch, so there it asks first, as The Tennis
  Broker's does. What iPhone tells the Watch of it is the time it is to end (`until`, `asOpened`), which
  heard twice does no harm, and whichever was tapped last is the one that counts (`nudged`).
  New Match on iPhone offers how long it is where the Watch says it has it, and until it has said anything, where this iPhone's own build
  does (`anyWarmUp`); updated before the Watch's, it says to open the latest version there (`warmUpBehind`). Nothing need be tapped or called
  while it lasts, which can be longer than the quarter of an hour the Watch's workout and iPhone's tone go on for with neither: both count
  from its end (`Workout.tapped`, `Voice.next`).
- **What has to come at its time** on the Watch (the end of a warm-up, "Time" at a change of ends, ten and five minutes of the court left)
  waits by a timer that keeps to it (`timer` in `Umpire.swift`). Until 1.5.0 (20) it was `asyncAfter`, which saves power by being late, by up
  to a tenth of the wait and a minute at most, and what is more than half a minute late isn't said: a court booked for an hour could run out
  with no word of it. No simulator shows that. Nor does a photograph show that a view drawn each second (`TimelineView`) stands still until
  its own start has come: a warm-up's is counted from a moment that is past however much is added to it.
- **Umpire on the Watch's face** (`targets/watch-face`, WidgetKit): the umpire's chair, which opens the app, in every place a face
  has for one, and in the Smart Stack. It shows nothing that changes.
- **What a match's page has, from 1.4.0** (Francisco, 27 December 2026: "Build everything except 15. Also add build report like the
  tennis broker… Every match should have a summary paragraph or two written in the same framework from the apple language model, just
  before the stats. Also check for other useful metrics"):
  - *In words* (`src/core/summary.js`, `src/ui/summary.js`): the facts are worked out from the points and said in Umpire's own sentences,
    which stand by themselves. Where the iPhone has Apple's model on it, that is given the sentences to make a paragraph or two of
    (`modules/umpire/ios/Teller.swift`), and what it writes is read against the match and used only where every number and result in it is
    so. It sees no name, place or anything measured, and nothing leaves the iPhone. The page says whose words they are: Apple's start with
    the sparkles (How it looks), Umpire's own, which are there at once, with nothing. Apple's larger model, on its servers,
    can write it too (Francisco, 27 December 2026: "the smarter model should also write the match summary"): `Teller.summariseThere` is asked
    first and the one on iPhone wherever it doesn't answer (`writtenBy` in `src/core/summary.js`), each held to the same check, with a switch
    in Settings (Apple Intelligence › Private Cloud Compute) that is there only in a build with Apple's leave. No build has it yet (The reel,
    below: "It needs Apple's leave"), and a test holds the entitlement and `UmpireServerModel` to being set together or not at all.
  - *Every Number* (`src/core/figures.js`, `src/core/stats.js`): when it mattered, serving under pressure, game by game, in a row, pace, set by set
    and player by player, the same in the app, in the report and on the website.
  - *Match Report* (`src/core/report.js`, `src/report.js`): a PDF of it all, made here by expo-print from pages laid out to fit, with the line
    drawn as on the page. Never what Apple Watch measured. Its cover has its choices (Francisco, 27 December 2026: "The report should have
    options for the cover it should also use pills like the tennis broker does and offer a QR code to see it online on the web"; after 1.4.0 (15),
    JavaScript only): a colour (the reel's seven, `coverColours`), a background (plain, or one of the reel's eight photographs under the colour,
    drawn by the studio as the reel has them, `studio.cover`), and QR Code, a code at the cover's foot that opens the match's own link on the web
    (`src/qr.js`; signed in, a link is made as it's turned on; never there unasked; it's there to be scanned: iOS's print keeps no link in a PDF,
    and the code was read back from a real print at 72 and 150 dots an inch, run 52183623374). Pills as The Tennis Broker's
    report has them: Singles or Doubles and the rules on the cover, Winner beside the name, Break among the games. Share's Report shows the
    cover alone, whole and as large as its room allows, so the code at its foot is seen as it's chosen, and the report is made when Share
    Report is tapped (below, "Made when it's shared").
    iOS prints a page a quarter wider than its paper and at 0.8, so it's laid out with `zoom: 1.25` on true A4, and a fade to nothing prints as a
    disc on black, so nothing on it fades to nothing (both seen on a real print, run 52181578147).
  - *Its cover is the White Border* (`src/core/cover.js`, one match's and several matches' alike; Francisco, 31 December 2026: "Can you mock a
    better cover layout perhaps with bordes or something (you decide)"; of the three drawn beside the one there was, "White Border, build it and
    send the update"): the colour or the photograph is a picture with paper round it, the match in it, each side's sets large at the end of its
    name; and under it, on the paper, the app and its promise, the day, when it began, how long, and the code. A printer at home can't reach the
    edge of a sheet, so nothing of the picture is lost there, and a code is read best on white. Plain, the picture has the fine lines of a ball's
    seam the app's own pages have, in the place of the light it had. Several matches: against one pair or player throughout, the matches each side
    won; else whose report it is and how many of how many they won, every score under it up to twelve. A set or a match lost is a soft white,
    which reads on every colour (three to one, held by a test at every hue); at half its own colour Rose's was 2 to one. A long name takes two
    lines before it is made small. Share shows it as a sheet of paper, in light and in dark.
  - *Coach's Notes* (`src/core/coaching.js`, `coach.js`, `coachpage.js`, `src/coached.js`, `src/ui/coach.js`; Francisco, 31 December 2026:
    "provide something meaningful to the player, as in what can be done, what can be changed… almost like a virtual coach"; "the player would
    like the figures first like the original and the advice after… meaningful like a professional coach would give a professional player"; and, on
    1 January 2027, of notes whose words were Umpire's own, picked by the figures: "The coach notes, on the .pdf report should all be AI, as it
    will need to interpret the data available first"): the last part of a match's report and of one of several, on pages of its own, on from the
    start, with a switch among the report's choices to leave it out of what is sent. One thing to work on, never ten, with its figure in a bar and
    four steps (Find out why · In practice · In the match · How you'll know); a strength and how to use it; what it is too soon to say; and the
    next match in a few lines.
    - *Every word of them is Apple's model's*, which reads before it writes: the one on this iPhone, or the larger one in a build with Apple's
      leave. First it is given every figure, each said of whose serve it is and how far it is from what is usual, and how a coach reads a match;
      it says which three decided it, how it was won or lost, which one thing to work on and why, and what already works. Then it writes from
      that reading a piece at a time: the opening, the thing to work on, the steps, the strength, what it is too soon to say and the plan; a piece
      each, since an answer on iPhone is short and a small model given everything at once recites it. For what to do it has a coach's handbook
      beside it (`KNOWS`, `USES`, `PLANS`), to choose from and put to this player's figures: a model of this size makes advice up where it has
      nothing to go on. The handbook is in one file for a coach to read; a qualified coach's reading of it before the App Store is recommended
      and hasn't been had.
    - *What stays Umpire's* is what can be worked out and not argued with: the figures, the bar, the next aim, and what could be made of them at
      all. Every figure is held against what it would usually be, or against the rest of the same match, by how often chance alone would leave it that
      far away: under one in twenty it can be said outright, under one in four as something to look at, and otherwise it isn't there to be chosen.
      In doubles a player's own serving is what is said where it is known who served. Under 30 points there are no notes.
    - *What it writes is read before it is printed*: every number one it was given, of the right thing and the right way round (a share of the points
      won is never how often a serve went in; what wasn't won was lost); who won; on whose serve it was won or lost, worked out from how far each
      was from usual, as a small model writes "on your serve" of any match that was won; no stroke described and nowhere a ball went, since nobody
      saw either; nothing said to have changed, or to be below one's own usual, which one match can't show; nothing of how anyone felt, no praise;
      and the next aim the one worked out. Talk ("Okay, here's a revised paragraph") and a "mostly" nobody knows are taken out. What is wrong is
      said back to it, three times at most, the last with a coach's rough draft to put in its own words; a sentence at fault is left out where
      the rest stands, and of the four steps each stands by itself, so one slip doesn't lose the others. If a piece still can't be used, or there
      is no model here, all of the notes are Umpire's own (`coach.js`), never some of each. It is never given a name or anything the Watch measured.
    - *Whose words they are* is shown as it is everywhere: the sparkles before the first of them, on the page too, with a line at the foot saying
      they are Apple Intelligence's, that it can make mistakes and that it can't see a stroke. Umpire's own have none. A match's summary that
      Apple's model wrote has them in the report as well. Share says how far the writing is under the switch, and on its button once it is tapped.
    - *Tried* on the two open models the insights were tried on, on eight of the sample matches (1 January 2027). At first three sets of eight
      came out whole, the rest lost to a word ("let's", "mostly") or to one slip in one step; once those are mended, and each step stands by
      itself, five of the seven that were finished did, and one of the two that hadn't did when the last of the rules was put right. Read through, they are
      plain and true, and no better written than a model of that size writes. Apple's own is seen first on Francisco's iPhone.
  - *How several matches went, by Apple's larger model* (`src/core/coached.js`; Francisco, 31 December 2026: "Ensure that the reports can use the
    larger intelligence model once available"): in a build with Apple's leave, where Settings has it on, that model writes the lines at the head of
    a report of several, as it is asked for a match's summary already, with trees for names. Until then nothing is asked, and they are Umpire's own.
  - *Its pages in the cover's colour* (`pageInk` in `src/core/paper.js`; Francisco, 31 December 2026: "Can the report colours use the palette
    selected for the cover?"): whose report it is wears it in every figure, bar, line and pill, and the other side stays grey. Lime's is the app's
    green, as it was; another colour's is the one its cover stands on, deep enough for small words (4.5 to one, held by a test at every hue).
    In doubles with one partner and then another the figures' heading says so: "Morag & partners".
  - *Every game, a line each* (Francisco, 30 December 2026, of a report of doubles: "The games on the last page, its being cropped. Move to
    1 per line. Add total time of the game, etc. Also, the app name is missing its headline"): two sets stood side by side, where a pair's
    names left no room for what they did. Now a set is under a set, each game across the page with its points and how long it took, each
    set's own over its games and the match's beside the heading; neither of games nobody saw. On one page where they fit on one. It is called
    Every game, as Every Number has a part called Game by game. The app's promise is under its name on the cover (`PROMISE`,
    `src/core/brand.js`, the website's own). Names of any length are whole, Full Name's too: on the cover a pair's go one under the other,
    and tables and lines take another line. And a summary that ended with a player's initial had two full stops ("Priya S.."), Umpire's own
    and Apple's alike (`oneStop`, `src/core/wording.js`).
  - *Made when it's shared* (`src/screens/Report.js`, `src/ui/cover.js`, `coverOf` in `src/core/report.js`; Francisco, 28 December 2026: "Bug
    report is not shareable. Its rendering a pdf straight away before options are even chosen and the rendering is bugged, can't be scrolled…
    At most it should show the cover only and when clicked on share it should then become the full document"). Until then the report was
    made as the page opened and again at every choice, and shown page by page in iOS's own PDF view, which took the scrolling for itself.
    And where Apple's model had written the match's summary it could never be shared: the summary kept is read afresh each time it's asked
    for, the page took each reading for new words, and so it made the report again without end, Share Report grey throughout (a match
    summed up by the app's own sentences never met it, which is why no check here had). Now the page shows the cover, the report's own
    first page as a still picture that takes no touch, so the page scrolls under a finger wherever it's put; nothing is made until Share
    Report, which reads Making the Report… for the moment it takes, then iOS's share sheet has the whole of it, on the cover that was
    shown, letter for letter; shared again unchanged, it's the same file. One that can't be made says so, with Try Again. What is shown
    of a kept summary goes by what it says (`useSummary`), and a test holds the page to making its report in one place only. A walk
    shares the report of a match Apple's model wrote up (`summary=apple`), and fails on the page as it was.
  - *Several matches in one, for any of the players* (Francisco, 31 December 2026: "based on my own selection of matches… it could be based on the day. But
    could also be based on the matches that I select from the list from my history… how did I do overall… and also be able to generate reports for the
    players"): the report button at the top of History, on a player's page, and Report on Several Matches under a match's own. `Choose.js` has History
    by day, the latest day ticked already and a whole day a tap; one match ticked is its own report, more are one Overall Report (`Overall.js`,
    `src/core/overall.js`, `overallreport.js`): the matches won and every score on its cover, how it went in words, each match a line, everybody's
    figures, and all their points together. Report for names whose it is, and all of it is then told from their side of the net (`turned` in
    `match.js`); a match's own report has either side's too. A table too long for a page breaks between two rows. Never what Apple Watch measured.
  - *What is sent says what it is* (`src/core/sending.js`; the same day, of WhatsApp: "the mini image is the logo, of the app, and then the text is
    relatable to whatever is being shared"): a match's link goes in one message with a sentence, "Follow Morag v Sam live, point by point:" or
    "Morag won 6–4 against Sam. Here’s the whole match:", with the names as they are to be shared; and a report's file is called by who, what and when,
    "Morag & Ewan, 4 Matches, 22 Dec 2026.pdf", as a chat shows a file by its name. The link's preview is the website's (below).
  - *While a reel is made*, its own pages are drawn in its frame, muted, as they were from the start (Francisco, 28 December 2026: "On
    sharing reel, renove the generating ball bouncing animation, leave the mute rendering of the pages on mute as it was originally"). A
    rally, one ball over a net, was drawn over that frame and over a report's from 27 December ("on the "space" where they'll be add an
    animation like you have here on claude when opening an artefact"), and paced like tennis the same day; it went with this, a report no
    longer having a wait to fill. It's in this repository's history (`src/ui/making.js`, `src/core/rally.js`, at 609e5e7).
  - *Edit Match* (`src/screens/Edit.js`, `editMatch` in `src/core/match.js`): who played, the sets and how it ended. The points seen are kept as far
    as they still fit; games put in have none, and are left out of the numbers (`filled`). On the Watch the score itself can be set (Set Score).
- **Retired**: a match can end because one side couldn't go on, and the other has won it; one Not Finished counts for nobody.
- **Every match has an ending called** (from 1.5.0 (21); Francisco, 30 December 2026, offered it: "Yes"). Ended by hand, on the Watch or on
  iPhone, it is closed aloud where it was being called: "Play ends there, players. Ana leads one set to love. Two games all.",
  or "Ben retires. Game, set and match, Ana.", with no score, as somebody may be hurt or well beaten (`closing` in `src/core/calls.js` and
  `match.js`, and in both of the Watch's). The points of a game nobody won count for nothing, and aren't said. A side behind in sets and ahead in games
  has its games said with its name, or, with no name, not at all: "Ana leads one set to love. Three games to one." would be heard as Ana's
  (`stands`). Nothing is said of a match
  without a point, of one that makes way for another, nor of one nobody has touched for a quarter of an hour: nobody is there to hear it.
  Whichever of the two it is ended on has it said, never both. "Ben retires." is recorded ahead, last of all, once a point has been played.
- **A match tie-break instead of the final set, agreed at the net** (the same day and build): at one set all, until a point of the next is
  played, the page below the score on the Watch has Match Tie-Break first, or Final Set where it is to be one already (`canSettle` and `settle`
  in both twins). It is this match's rule that changes, never the next one's; the change of ends goes on being timed, and Undo takes it
  back. The umpire says which it is and who serves. Nothing asks: at that moment they are drinking, and most play the set. Edit Match on
  iPhone has the same choice for a match already over, with its third set. A fault tapped before they settled it goes with it, and Undo says
  which of the two it is again.
- **The rules changed as it is played, and a match that is over played on** (from 1.5.0 (24); Francisco, 31 December 2026, after four matches: "i need
  to be able to change a match settings during the match itself and also if needed reopen a closed one to continue if changes from 1 set to 3, that
  type of thing, ir short set to normal set, etc"). What has been played stays as it was, and the rules apply from there. On the Watch: *Format* on
  the page below the score, and *Play On* under a result (`RulesView`). On iPhone: *Match Rules* on Playing Now, with Court Time, Raised Arm and Double
  Twist among them, and *Play On* on a match's page (`src/screens/Rules.js`, both). Nothing changes until its button; the line under the rules says where the
  match goes on from, in the umpire's own words, or why it can't be had: a set has been won, so it can't be one set (`src/core/rules.js`
  `rulesLine`, `Match.line`). What a finished one is offered first is its own rules where it was only stopped, else the next longer (`longer`).
  - *How it is kept.* The score is never stored, only who won each point, so a match keeps the rules it began by too: `earlier`, `[{ to, format }]`, each as
    far as so many points, and `setup.format` is how it is played now (`src/core/match.js`; `playUnder`, `whyNot`). Every replay of it goes through them
    (`fromLove`). A match without any is as it always was. One that was won is played from its last point again under the new rules: one short set at 4–2 is
    a set at 4–2, one set at 6–4 the first of three. A tie-break played at four all, in a set that then went on to six, was a game like the others.
  - *Between the two.* The Watch does it, wherever it is asked for. From iPhone it goes as `rules: { id, at, format, until }`, told until the Watch says it has
    taken it in (`ruled`), and with `match` in it where it is one that is over, which then waits ten minutes for the Watch as a new match does and stays in
    History until the Watch plays it (`playOnOf`). It never takes the place of another being played there. One taken up again stands over every copy of it that is
    over, wherever that comes from: its `rev` goes up by a hundred thousand (`AGAIN`). A Watch app from before this never says `ruled`, and iPhone
    then says to open the latest version there.
  - *What is said.* How long it now is, where that has changed, and how it stands: recordings there already, so nothing was recorded for it. Undo on
    the Watch takes the whole of it back, aloud too, and one taken up again is then over as it was, for as long as it had taken.
  - *Held to each other.* `test/rules.json`: 45 matches with their rules changed, taken back, put right, ended and taken up again, 1,100 steps, the same on both
    (`goldenRules`); 1,500 others were played once, 37,000 steps. `test/rules.test.mjs` puts 700 more through every page's figures (`MANY=6000` for more).
- **"Final set."** is called as the set that decides it begins, between the change of ends and who serves (the same day and build).
- **A match left waiting is no longer for it** (the same build; found on 30 December 2026, when a match finished a week after it was
  begun had lasted "168 h 50 min"). Nobody having touched it for a quarter of an hour (`AWAY`), which is when its workout pauses, a match
  taken up again goes on from where it was left: its start of play moves on by the wait, and so does all that is counted from there, the
  time of each point, how long it took, the heart's line (`takenUp` in both twins). What was read of the heart meanwhile is none of it. A
  score put right after a wait is games nobody tapped, which were played, so then only a wait of more than an hour is left out. Matches
  finished before this build are as they were. Its time of day and its weather are still those of the hour it began, and of the hour it ended
  (`src/core/conditions.js`). Play tapped long after the toss begins there and then: until play, a match waits for nobody.
- **A match's line is as long as the match** (the same build; found by a walk on 30 December 2026, in every build before it). With games
  nobody saw in it, a score put right on the Watch or a set put in on iPhone, the line was taken to end at the points that were seen. A best
  of three played to three whole sets had then four ends for three names, and its page couldn't be opened, on iPhone, on the website or as
  a PDF; the heart's line ran off its card. Where a line ends is `lengthOf` in `src/core/chart.js` alone.
- **Of games nobody saw, only their score is said** (the same build; an independent review of it, 30 December 2026). Whose their points were,
  whose serve they went with and in what order they were won is only how the app puts them in. So with any in it, a match has nobody winning it
  "with fewer points", leading all the way or by so much, or holding serve throughout, and no row of games is told of them: not in its
  story, its summary, the reel's telling, what an AI is given, or the figures of service games held.
- **Edit Match keeps every set it is given** (the same build and review): a third set with the score of the last one played was lost on Save,
  and a tie-break put right as 7–5 upset the set after it. What it says of scores that make no match names what is wrong with them
  (`wrongWith` in `src/core/match.js`).
- **Records, months and Your Year** (`src/core/history.js`, `src/core/year.js`, `studio/year.js`): the matches by month, singles or doubles alone, the best
  of each thing, and a year of them as a picture or a reel with music.
- **Seasons** (Francisco, 1 January 2027: "Allow the user to "archive" matches or close/start a season so previous figures don't impact current
  statistics"; `src/core/seasons.js`, `src/seasons.js`, `src/screens/Seasons.js`, `src/ui/season.js`), as The Tennis Broker has them: a name and
  the moment it begins, kept beside the matches, which aren't touched. A match is of the season it was played in, and every figure is of one
  season: Home's card and Played Most, Trends with what Apple Intelligence makes of it, Players and each of their pages, History with its sums
  and Records. Starting one closes the one before it. Any of them can be deleted, from its page or with a swipe to the left among them (Francisco, the
  same day: "I saw no way to remove/delete a season I previously created"; it had said Join to the one before, and the first one couldn't be): its
  matches are then the one before's, or the first one's the next one's, and with one left there are no seasons. No match is ever deleted with one.
  - *Until one is started* nothing says so but the row Seasons in History. From then on the season's name stands over Trends, Players, a player
    and History, and a tap on it gives the others, All Matches, and Seasons…, for all of them at once. Home is always of the one being played,
    and going there puts the others back to it, so nobody is left looking at last year.
  - *New Season* begins with the next match, or with one of the last five days played, for somebody who thinks of it a few matches in. It is
    called by the time of year, as in The Tennis Broker (turned round south of the equator, by iPhone's time zone), and by its year where that is
    taken, which a season begun in January after one in December is; any other name can be given it.
  - *A season nothing has been played in yet* says that it starts with the next match, with the last one a tap away.
  - They go to one's iCloud with the matches, the later change standing between two iPhones; not to the account on the server, which has no
    place for them. The sample matches have none. Your Year and the reports are of the matches they say, whatever their season, and a reel's
    story still knows how the same two have met before.
- **Archived matches** (Francisco, 1 January 2027: "nor a way to archive individual matches. The swiper left deletes perhaps swipe right
  archives?"; `src/core/archive.js`, `src/screens/Archived.js`, `src/ui/swipeRow.js`): a match swiped to the right in History, or Archive Match
  under Every Number, is out of the list and of every figure: Home, Trends, Players, Records, Your Year, the seasons and the report of several. It
  is done at once, as it is undone as easily: the row *Archived* in History, there while there are any, has them, and a swipe to the right puts one
  back. Its own page is as it was, with its reel and its report, and says that it is archived.
  - *What it won stays won*: a patch is sewn on for good, and how the same two have met before is still known to a reel.
  - One played on after all counts again. One deleted is gone from there too.
  - They are kept as when each was archived or put back, so of two iPhones' the later word on each match stands; in one's iCloud with the matches,
    and, as the seasons, not on the account, where the website goes on showing every match.
- **Achievements** (Francisco, 1 January 2027: "a trophy Room or something for stuff like a match without double faults, winning clean… Each should
  have its own badge", "they must look like jacket patches, stitching etc.… They should be hard to attain and once attained should be shareable",
  "Instead of calling it the trophy room change to something else, like achievements"; then, of the mock, "Yes, build Achievements";
  `src/core/achievements.js`, `src/achievements.js`): twenty embroidered patches, each sewn on a tennis bag as it is won, and one that is given.
  - *Twelve are won*: Golden Set, Love Match, The Climb, Ten Straight, Clean Sweep, Giant Killer, Ten Aces, All Year Round, Untouchable, Great
    Escape, Marathon and Clean Serve. *Seven are just for fun*, in tennis's own slang, and are not counted among the twelve: Doughnut, Baguette,
    Double Bagel, Full Bakery, The Choke, Ad Nauseam, and Smash and Grab ("Include patches for losing 6-0 as well… thats known slang amongst
    tennis players", and "Add the 4"). Each says how often it happens, between two players as good as each other, by 150,000 matches played by
    the sums. They are one's own (side 0's), a pair's in doubles but for aces.
  - *Pride is given to everybody* (Francisco, 1 January 2027: "There seems to be space for one more patch on the tennis bag. i want a LGBTQIA+ one",
    "We already have a heart shaped one so and the name is already used. So new shape and call it Pride", "you click the greyed patch not the bag", "The
    hint to click is after you click it to read about the patch", "do a single full animation after the user clicks it 3 times… inspirational be your
    true self on court; that kind of thing (should be uplifting)"; then, of the third mock, "Yes, build it"): the Progress Pride flag with the intersex
    ring, flying. It waits undyed at the end of those just for fun, with nothing on the shelf or the bag to say what it does. Its own page
    (`src/screens/Gift.js`) says what it is for, and under that "Tap the patch three times to sew it on", and now and then a soft band of its own
    colours passes over it. The third tap sews it whole in one thread, 5.2 seconds from the red stripe to the white border (`studio/gift.js`); a light
    passes over it, and it is "Sewn on your bag", to be shared as any other. Left while it is being sewn it is on the bag all the same; with Reduce
    Motion it is there at once. When it was sewn on is kept on this iPhone (`given`), and it is neither one of the twelve nor ever new. What its
    colours stand for is as the Government of Canada and National Geographic give it.
  - *Nothing else is kept of them* but which have been seen and the bag's colour: they are worked out from every match there is, whatever its season,
    so a match put right or deleted gives or takes away what it gave. What nobody recorded wins nothing: a score put in by hand, a serve
    whose faults weren't tapped. A patch is won once in a match, however often it happened in it.
  - *Where they are*: a row on Home (the latest three, how many of the twelve, how many are new) opens Achievements: the bag, each patch on it the
    way to its own page, the reels' colours for the bag, then those still to win, undyed, and those just for fun. A patch's page has the matches it
    was won in, or how near one has come. A match's page shows a new one being sewn on, once, as it is scrolled to (`src/ui/newpatch.js`); after
    that it is a row there.
  - *Each has a story* (Francisco, 1 January 2027: "Should all badges have a "story" like the pride one does?"): a line or two on its page about its
    name or how seldom it comes, true whether it has been won or not (`story`), where Pride's, a message to everybody, is the longest. What is said
    of tennis in them was checked: the first golden set in singles at a Grand Slam (Guinness, the WTA), the longest match (Wimbledon), the bagel's
    name and the game of 37 deuces (Wikipedia), and the 2019 final won with fewer points (the ATP).
  - *Share Patch* (`src/screens/SharePatch.js`): close on the patch where it is really sewn, as a story or a post, with any others in the picture
    grey ("their location on the bag should be their real one, no?", "zoom into the patch and if others are on screen grey them out"; until then
    every one was drawn larger on one flat part of the bag), its name, what it is for ("A match won without losing a game": `means`; "shouldn't
    the post or story explain what the patch means?") and the match; or the patch alone as a sticker on nothing. Names as in Share. It is there at
    once, and a moment later as finely sewn as it is large (`studio/bag.js` `drawBag`, `soon`).
  - *Share Bag* ("achievements should be shareable too as that's the player whole bag"), from the top of Achievements once there is a patch on it:
    the whole bag as a story or a post, "My Tennis Bag", how many of the twelve are won, and a line that is true of what is on it (`wholeOf`):
    "The best of my tennis, and the bits we don't talk about" (his pick) where something lost is on it (`low`), "The best of my tennis. The rest
    stays on court." where nothing is, and "The best of my tennis is still to come" until one of the twelve is won.
  - *Either as a video*, under Story ("could it be a video with a tennis ball bouncing and rolling of screen or staying besides the bag?", and of
    films of both, "I love both animations… Yes, build both videos"): Picture or Video, the last one chosen kept (`filmOf`, `studio/ball.js`). Over
    the whole bag a ball bounces in and comes to rest beside it, its words there from the start; over one patch it bounces past, and the picture
    then comes close on the patch as the others go grey, and ends as the shared picture is. Five seconds at 30 a second, with the sound of the
    bounces, in the bag's own colour with the patches on it; made, watched with its sound and shared as a reel is, still with Reduce Motion.
    *The ball is a filmed one*: one drawn by code, felt and all, was refused ("The felt doest look real to me"), so Francisco had Gemini film one
    bouncing on a blue screen, and it was lifted off that, its light turned to the photograph's, and put on a path worked out as a ball falls, rises
    and rolls on grass, as large as it is where it is. What the app has is the result, `assets/ball`: one sheet of the ball and its shadow frame by
    frame, where each is (`ball.json`), and the grass its shadow lies on, whose blades break it up. `npm run ball` (`tools/ball.mjs`) writes them
    into `src/studio/ball.js`, brought only when a video is chosen. The bounces are a real ball's, "Tennis Ball: Bounce" by Joseph Sardin
    (BigSoundBank 0584, CC0), softened for grass; each sound is as long as its film, as a recorder stops when its sound does.
    *What else is heard* is two switches ("Should these be narrated? And have a default soundtrack? One option being no sound so that they can add
    they own", and "Yes" to these): *Umpire's Voice*, on until it is turned off, one call once the ball has gone or is at rest, as five seconds are too
    few for a story and the words are there to read: the patch's name as it comes, or "New balls, please." over the whole bag; and *Music*, off until
    it is turned on, as the places these are shared to have real songs to add: the end of the app's own track, its last chord as the words come
    and the umpire over what is left of it, a little lower than in a reel so that the bounces are heard. With neither there is only the ball. The
    twenty-one calls are The Tennis Broker's own voice and delivery, recorded on 2 January 2027 in three passages by a temporary recorder on its
    server (TTB PRs #149 and #150; 469 ElevenLabs credits, the second passage taken twice), each passage between two lines that were there already;
    every word was read back by a transcriber, by themselves and in the finished films. `assets/ball/calls`, and `src/studio/called.js` in the app.
  - *The app's icon at the foot* of a shared bag or patch, its lime square with the chair, beside the app's name and the day: until 2 January 2027
    it was the mark alone in white ("As a white line it seems a bit off"; `studio/draw.js` `icon`).
  - *The bag* is a picture Francisco had made with Gemini and chose ("More like this", of one that looked real), its stripe taken out at his word
    so that every patch has a place ("map where all patches goes if they are all achieved without distorting the image"). `assets/bag/photo.webp`
    is it, and `where.webp` which of it is leather (red), the zips' pulls (blue) and the shadow they throw (green): the leather and the pulls are
    dyed as the page is drawn, in the photograph's own light (`studio/bag.js`). The places were fitted by a script, no two nearer than about nine
    millimetres on a real bag, none over a zip or a seam; but one is under the zips' pulls, which hang over it with their shadow on it ("You can
    fit one underneath the zipper and layer the zip on top of it").
  - *The patches are drawn by code as thread*, stitch by stitch in the order a machine would sew them (`studio/stitch.js`, each one's design in
    `studio/patches.js`; the letters are Alfa Slab One's outlines, OFL 1.1, `studio/letters.js`). `npm run patches` (`tools/patches.mjs`, with
    Playwright's Chromium) makes the pictures the app shows, `assets/patches` (in colour, and undyed), and the bag's three for the studio's page,
    `src/studio/bagged.js`, which is brought only when a bag is first drawn. Run it after any change to a patch. Where one is sewn in front of
    you the bag is shown first and the stitches are worked out behind it: on real iOS the frame had stood empty for over ten seconds (a film from
    GitHub's Mac, run 53133656691), most of it the browser measuring a line afresh for each stitch along it, which the page now measures once.
    And while the photograph itself is got ready (about five seconds on that Mac, which draws slowly: run 53137395087) the same bag is there
    at once, small and soft, in the colour chosen and in its own place, as Photos shows a picture on its way (`src/studio/soft.js`, `Soft` in `src/ui/bag.js`).
- **Trends** (Francisco, 29 December 2026: "What other metrics can we get from what we have? Have we tried to cross the health data… with the
  match graphs", then of the mock, "That looks great do all"; `src/core/trends.js`, `src/screens/Trends.js`, drawn by `src/ui/trend.js`):
  how somebody's tennis is changing, a place of its own (How it looks), its figures from their second match. Its first page has what has changed most in words, the
  last ten results, and a row for each figure with its line; four closer looks open from it, each with All, Singles and Doubles:
  **Serve** (first serves in, or service games held where no fault was tapped; points won on the first and the second serve, double
  faults a game, and points won serving and returning by court), **Return and pressure** (break points won and saved, deuce games won,
  tie-breaks and deciding sets, and what happens next: after a double fault, a break and the like, beside what usually does), **As the
  match goes on** (the figures set by set, points won by the clock, the games won by their length) and **Effort** (heart rate, what
  goes with it lower and higher, calories and distance an hour, and how far it comes down while they wait). All of it is worked out on
  iPhone from the matches kept, and none of it is sent anywhere. What it won't do:
  - say more than it knows. A match counts from 20 points seen and with a winner. Nothing is compared until there are six: the last
    three beside the three before, and five beside five from ten; and a change is said only past a size worth saying (three points
    of a percentage, for most). A figure with too few points behind it is left out.
  - judge what isn't good or bad: heart rate and calories are higher or lower, never better or worse.
  - draw a figure nobody recorded: first and second serves need the faults tapped, Effort a match played as a workout, recovery the
    whole heart line and a pair's own receiving the side said (both from the next build's Watch).
- **What a figure means** (Francisco, 29 December 2026: "Can the AI provide insight on those upon clicking? Using best knowledge of tennis",
  then "Yes, build the written insights into Trends"; `src/core/insights.js`, `src/screens/Insight.js`): every figure and chart in Trends
  opens a sheet of its own (a chart by What It Means): the figure again, what it means in a sentence or two of their own numbers, one
  thing to try, and what usually moves it. Written by the app, not by an AI: at once, on every iPhone, with heart rate able to be in it,
  since nothing is sent anywhere. What each says is held to what's known (`test/insights.test.mjs`): the arithmetic is worked out by the
  app's own scoring, a change too small to mean much is said to be, a few points or games are said to be a few, a doubles match's are the
  pair's, and nothing assumes advantages where Sudden-Death Deuce is played. What is measured is about their tennis, never their health,
  and says so. From Trends the closer look is one row further, under Look closer.
- **What a figure means, written by Apple's model** (Francisco, 29 December 2026: "Didn't we say that the trends would give insights based
  on the AI? Can it be done?", then "Yes" and "As long as it works and later can be replaced by the smarter model"; `src/core/reading.js`,
  `src/reading.js`): where iPhone has Apple Intelligence, "What it means" is a paragraph of its own, which starts with the sparkles that
  say an AI wrote it (How it looks). The match summary's way of working:
  - *Umpire does the thinking.* A figure is read beside the ones that go with it, each a sentence worked out here (`LINKS`): "You hold more
    of your service games, 73% against 70% before, so something else in your serving is making up for it." The model is given those and
    makes one piece of writing of them. Without a model the one that says most stands under Umpire's own words, so every iPhone has it.
  - *What it writes is read before it is shown* (`readInsight`): every number one it was given and said of the right figure (and of the right
    court, set or length of game), beside what it was compared with, what went up said to have gone up, no "so" that wasn't there, no advice, praise, cause, or word about anyone's strokes, and no word at all that isn't
    in its sentences or among the plain ones that join them (`PLAIN`). What is wrong is said back to it, three times at most and for
    12 seconds; then Umpire's own words stand, and nobody waits past 20. A test takes every true paragraph and makes it wrong in one thing,
    two numbers changed over, "fewer" for "more" or a claim of its own added, more than a thousand times: none gets by.
  - *What it is never given*: a name, or anything Apple Watch measured. Heart rate, work rate and recovery are Umpire's own words alone.
  - *When*: the figures on Trends one after another while the page is in front, so that most are there when tapped; the rest when they are.
    Each is kept until its figures change, with the next match.
  - *The larger model* is asked first wherever it can be, for what is tapped alone, since a person has only so many a day: with the match
    summary's switch and Apple's leave, which no build has yet. Nothing else has to change for it.
  - *Every figure is asked for, however few matches there are, and so is the whole of them* (Francisco, 31 December 2026: "On the App, I'm not
    seeing the icon that denotes Apple Intelligence being used", then "I'm at the trends section, shouldn't it use AI?"). A figure with fewer
    than three sentences to be written from was never asked for, which with two to five matches was all but one or two of the ten on Trends,
    and nothing on the page itself was ever the model's. Now each has something to be read beside from the second match (`STANDS`), two
    sentences are enough, and Trends opens with a paragraph on all of it, under the card (`OVERVIEW`): how many were won, what has moved most
    each way and what that does to a match (`DOES`), or, with nothing to compare yet, what the figures are and come to. How many matches were
    won, now and before, is held to the same check as every other number.
  - *One slip doesn't lose the rest* (`src/core/mend.js`, for a match's summary too): where three answers each have a sentence that can't be
    used, what is right without it stands, if it is enough by itself and passes the whole check; the sparkles still say whose it is. And a
    true sentence that was refused three times over for its wording ("you win 47% of the points they serve") no longer is.
  - *Seeing it work*: Settings › Version, opened, says how many it wrote of those it was asked for ("Trends by Apple Intelligence, 17 of 19"),
    of the summaries too, and Copy Its Latest Answers copies the last sixteen, each with how long it took and why it wasn't used, if it
    wasn't (`src/answers.js`). They are kept on the iPhone, sent nowhere and have no name in them.
  - *Tried* on two open models of about its size (Llama 3.2 3B and Gemma 3 4B, on 29 December 2026), on the sample's 22 figures: Llama wrote
    all 22, 20 of them at the first go, and Gemma 21, and every paragraph let through was read and is true. The one refused said a "so" that
    wasn't so. Apple's own has been tried on no figure here: GitHub's Macs have none, so it is seen first on Francisco's iPhone.
- **Sample Matches** (Francisco, 29 December 2026: "I only have 1 match so far. Perhaps create a demo mode. As it will be required by Apple's
  Review"): fourteen made-up matches over ten weeks, the last of them yesterday, that fill Home, Players, Trends and History, as The Tennis
  Broker has a group to try. Try Sample Matches is on the first page, in an empty History and an empty Trends, and in Settings whenever nothing
  is being played, so that somebody with a match or two of their own can look at Trends too. Each of the four places says Sample Matches at its
  top while they are open, with Close; New Match closes them, and so does a match of one's own as it begins or ends on Apple Watch. They are in
  place of one's own matches, never among them (`src/shown.js` is what the pages read and change; `src/umpire.js`, which starts, calls, keeps
  and sends, knows nothing of them), so everything works in them, a name edited or a match deleted, and changes nothing of one's own. They are
  in memory alone (`src/sample.js`, `src/core/sampled.js`): in no file, not on Apple Watch, not in iCloud or the account, with no Match Link and no QR
  code, and what Apple's model writes of them goes as they do (`test/samplekept.test.mjs` reads every file the app writes). The app opens on
  one's own. It took the place of the single sample match of 27 December. Apple asks for a demo account or a demo mode where an app has a login
  (App Review Guidelines 2.1), and for a video or the hardware where one is needed (its App Review page), so this isn't something Umpire has to
  have: it lets whoever reviews it, or anyone without a Watch yet, see all of it. The review notes in `docs/app-store-listing/en.json` say
  how, and App Store Connect's have said the same since 29 December (Francisco: "Yes to both").
- **A whole name is the record; what is read and heard is shorter** (Francisco, 27 December 2026: "the app breaks with long names like
  mine", then "there's no need to keep repeating a players full name. If same player names use first name and initial. The full name record
  should appear just on the app. Reels, etc, should use first name + initial (see tennis broker approach)"; `src/core/naming.js`). A player
  is kept under the whole name, to sixty letters, and that is what the players' list and their own page show. In play it is the first name
  (the scoreboard, the Watch, the calls, a match's page, the summary and a reel's story), with the surname's initial only where two in the
  match share it ("Sam L", "Sam O": `namesInPlay`; the Watch's twin in `Match.swift`). On what is shared (a reel, a picture, a report, a
  link) Names chooses, one choice for all four: First Name and Initial ("Morag D.", to begin with), Full Name, or Initials
  (`NAME_STYLES`, `sharedNames`; the server keeps the choice with the link, `links.names`). Nothing is drawn for a short name alone: a pair
  too long for a row goes on to two lines, one name shrinks to fit, and every page is photographed under whole names of four words
  (`tools/preview.mjs --who full`, and a dozen of them on real iOS in the Mac run).
- **Court Time** (`until` in the match, chosen among New Match's rules): the Watch taps the wrist with ten minutes to go, with five, and as the court's time is up.
- **The score on the Lock Screen and in the Dynamic Island** (`targets/live`, `modules/umpire/ios/Live.swift`, `src/live.js`), a Live Activity that begins as a
  match is opened here, and closes a while after it is over.
- **iCloud** (`src/backup.js`, `modules/umpire/ios/Cloud.swift`): the matches, without what the Watch measured, in one's own iCloud, so that another iPhone of
  one's own has them, with no account. A file goes through Apple's key-value store, a megabyte at most: the oldest are left out first.
- **Your Account** (`src/account.js`, `src/core/sync.js`): the website's (below). Signed in, finished matches go there and come back by themselves.
- **The app's first screen** (`src/screens/Welcome.js`, `src/core/welcome.js`) is making an account, for whoever has none (Francisco, 1 January
  2027: "When you run the app for the first time and you're not signed up or logged in, your first screen should be a sign up to the app
  screen. So there should be like a flow for you to make an account"): the umpire's chair by a court, the promise,
  and Create Account, Sign In and Not Now. Not Now stays: Umpire keeps score without an account, and Apple asks that an app
  which can be used without one is (guideline 5.1.1(v)). It is asked once, never over a match being played; signing out, or deleting the
  account, comes back to it. **Create Account** (`src/screens/Join.js`) is three steps, as The Tennis Broker's is: a first name; the Terms and the
  Privacy Policy in full, to agree to (`src/legal.js`, written from the website's own pages by `npm run legal`, a test failing once it isn't what
  they say); and the passkey, with what one is said before iPhone asks. Nothing is sent before its last button. **Settings' Your Account is the
  same screen and the same steps** while nobody is signed in, Not Now being the way back (Francisco: "From the settings menu the journey looks
  different"); asked only once is meant. The whole screen is the photograph, a little out of focus and under half of near black, never so far that it isn't a
  chair by a court any more, with the words straight on it: it comes up sharp, and goes out of focus as they come. That is the third look of its first
  evening: it faded into a colour ("I don't like the blur to full colour background"), then had a dark frosted panel, then Francisco asked for the
  photograph itself to be blurred ("soften the blur enough so that you can see what's behind") and, of the two drawn, chose the whole of it over a blur
  under the words alone ("I would pick 2 if we didn't have to account for iPhone Duo, but since we do, 1 is better"). The blurred ones are pictures of
  their own, lying exactly where the sharp ones do (`assets/welcome/*-soft.webp`): no system blur is in the builds, and a photograph that never
  moves needs none. Its small words read at 4.5:1 or better on the lightest the photograph has (a test). Two photographs, both Francisco's, made in Gemini from the
  reels' chair: with plain court under the chair for a screen held upright, and with the court going on to its right for one on its side; a first
  try of ours carried the one photograph on by turning it round, and bent the net. `bash tools/chair.sh <upright> <on its side>` cuts the four files,
  and `src/core/welcome.js` has where the chair stands in each. Home then greets by name, and the first match has that name in its You seat. A browser is past the first screen unless it
  is asked for it (`?first=1`).
- **Larger Text and Increase Contrast** (`src/ui/theme.js`, `src/ui/kit.js`): words grow as far as each size can, rows put a value under its name at the
  accessibility sizes, and the glass and the ground's light and lines give way to plain grounds. `node tools/preview.mjs --text 2.4 --contrast` draws both,
  with the words iOS would make smaller to fit made so, and names only what iOS would cut. iPhone's text goes from 1.12 to 1.35 times in
  its ordinary sizes and to 3.6 in the accessibility ones, so a page is looked at at 1.35 and at 2.6 at least: the size between the two was
  never looked at until 30 December 2026, and there a match's length was cut in History ("1 h 10 …"), "100%" beside a long title, and
  "5 of 11" and the chart's heading on iPhone Duo; at 2.6 the + of a doubles match's set ran off its card in Edit Match on the closed Duo.
- **Apple's rating prompt** (`src/review.js`, `src/core/review.js`) waits for the app to be on sale (`ON_SALE`), as Rate Umpire in Settings does.
- **A match goes one way**, from the Watch to iPhone (`src/core/state.js`): as it stands now, of which only the latest
  matters, and once it is over by itself, queued by watchOS until iPhone has it, so a match played with iPhone at home is
  there afterwards. iPhone sends the names it knows, their recordings, and whether it is calling.
- **No match holds on after it is over** (Francisco, 26 December 2026: "every time I'm opening the app, I'm stuck on a match
  that doesn't exist"). iPhone lets go of one as soon as the Watch says it has none, and of one nobody has scored in for three
  hours; the score as it stood is kept in History. End Match, on Playing Now and on the scoreboard, does the same at once and
  tells the Watch, which ends it there too; one that is played on afterwards comes back, as it is still going on (`letGo`,
  `letGoIfLeft` and `takeIn` in `src/core/state.js`; `Ended` in `targets/watch/Start.swift`, from 1.2.0 (10)).
  The Watch says how things stand each time it opens. A match set up here and never begun there is let go of after ten
  minutes, as the Watch would no longer begin it.
- **There is a way on from every page** (the same day: "Review the whole app for these issues"): a page whose match has gone
  gives way to the one before it, and one that can't be drawn says so, with Try Again and the first page (`src/screens/Problem.js`).
  Whatever is waited for has an end: a name's recording, a reel cancelled while its page doesn't answer. What the app keeps is
  written twice, so that being stopped half way through a write loses nothing (`src/store.js`). `tools/walk.mjs` holds it to this.
- **The match on the Watch is a scoreboard** (Francisco, 25 December 2026: "pragmatic one; it's for a sport so needs to be
  easy to read and use on the watch"; `targets/watch/CourtView.swift`): two rows, theirs on top and yours below, each a
  button for the point, with the points as large as they go. The picture of a court it had before is gone.
- **Fault and Let are the two buttons between the rows** (24 December: faults recorded with "little to no intrusive… an additional
  tap before the point moves", "just record the data", the umpire's "Fault" optional; 27 December: "the more robust and adequate
  solution is to split the button to have a dedicated let"). One Fault before the point makes it a second serve; two are a double
  fault, which gives the point away by itself. Forgotten, the score is right all the same. It is called at once: until then one button
  was both, a let being a second press within four seconds, and either "Fault." came before every let or four seconds late. Let
  plays the serve again, the first or the second, and changes nothing of the score; a Fault pressed by mistake is Undo's. A match
  keeps how many missed before each point (`faults`, beside `won`), and Undo takes back one at a time. Options › Record Faults
  takes both away; Faults and Lets in iPhone's Settings, off to begin with, has the umpire say "Fault." and "Let, first service."
  `test/umpire.test.mjs` plays the Watch's own code, with stand-ins for Apple's parts (`tools/swift-check/match`), and holds what is
  said, and when.
- **A fault needs no hand on the screen** (Francisco: "Pressing the buttons was too disruptive for the fault, specially when it was me
  serving"). Two ways, each with its switch in Options:
  - *Double Tap* presses Fault (the switch reads Double Pinch up to 1.5.0 (16); it takes Apple's own name for the gesture from the
    next build, as the site and the App Store page already call it). It is the one gesture of the kind an app may have, and one
    button to a screen. watchOS 11, on Series 9, SE 3, Ultra 2 and later. From the next build it presses Let while Raised Arm is on and
    can be watched for (Francisco, 29 December 2026, with Raised Arm "working reliably now": "that means we can give the pinch gesture to
    let"), so a fault and a let both need no hand on the screen; with Raised Arm off it is Fault, as before (`Umpire.pinchLets`), and from
    1.5.0 (25) it is Fault while you serve too, when no raised arm counts (below). Built and
    photographed on a Mac, largest and smallest Watch (run 52598068900); a simulator has no double pinch, so a real one waits for the build. With
    that build, what says a double tap is a fault says this instead: Help, Accessibility and the first page of the site, in its three
    languages, and the App Store description.
  - *Raised Arm* is ignored while you serve, from 1.5.0 (25) (Francisco, 1 January 2027: "when the user is serving it should ignore it or
    something, this way the user can comfortably use whatever his movement is without being concerned that it's trigger a false fault
    call"): an arm goes up for the ball then, and a fault of your own is a double tap, or Fault. In doubles it is your own serve alone
    (`Match.youServe`): on your partner's an arm still counts.
  - *Raised Arm*, off to begin with, to be tried (first set aside, as it "can false trigger"; then "reinstate the fast hand up for a
    fault as an option so I can test it"). It began as an arm raised quickly and held still for a second, the second being what told
    it from the arm that tosses the ball: sure, but slow (Francisco, 28 December 2026: "The raised arm should require a more abrupt
    motion and pick up quicker", then "Ensure the raised arma only picks a really fast movement that raises the arm (not to be
    confused with serves or smashes)"). From the build after 1.5.0 (16) it is told by how it moves, not by how long it stays
    (`targets/watch/Raise.swift`):
    - from rest with the arm hanging (the forearm 30° or more below level) to up within three tenths of a second;
    - turning faster on the way than a ball can be tossed at (11 radians a second over two moments together: a straight arm
      tossing that fast would send the ball metres up);
    - nearly all of its swing a lift (a stroke that finishes over the shoulder swings round far more than it rises);
    - and stopped there for a third of a second (a serve or a smash hit with that arm goes straight through and down again).

    The wrist is tapped about a third of a second after the arm arrives, where it was a second and more. In practice it is the arm
    thrown up from the side in under half a second (0.47 from hanging straight down, 0.4 from hanging a little in front). It has to
    begin hanging because of what else goes up fast and stays: a toss flicked up from the elbow with the arm left up for the ball,
    a racquet snapped up and held for a smash, a hand shot up at a lob. Each begins level, in front, and each was taken for a
    fault until this was asked of it; a raise from the waist or the ready position counts no more than they do, which is why
    Options says "from your side". `test/raise.test.mjs` plays 50 arms through the Watch's own code: raises, tosses, serves,
    smashes, strokes and the rest. They are drawn, not measured, and so are the numbers. What it can't tell from a raise is an arm
    thrown up from the side and stopped for anything else: a wave to the next court, or a stroke that begins low, finishes
    straight up and is held, by whoever wears the Watch on the arm that hits. So the numbers can be told from iPhone, and reach
    the Watch with an update rather than a build: `FEEL` in `src/core/arm.js` (`{ quick: 9.5 }` asks a little less of the arm,
    `{ down: 0.35 }` lets it begin anywhere low; the test has the set that makes it as it was until 1.5.0). It was
    `{ within: 0.4, quick: 9 }` from 29 December 2026 (Francisco, with 1.5.0 (17): "raising the arm is not working for some
    reason"): the Watch's own numbers want the arm up in about 0.4 of a second, so one raised fast in half a second was let go by.
    **On court that failed** (31 December 2026, a match with 1.5.0 (21): "The raised arm pretty much was useless today. Can we enhance it,
    allow slower movement and pick that the hand is closed with a finger pointing up?", then "It flagged more during serves than whilst
    trying to flag a fault"). Drawn again with tosses flicked from the elbow, which the test had left out, 90 of 300 tosses went for faults
    and 12 of 100 arms raised as people raise them did. So it is told by staying up again, as it was at first, and at any pace: from
    anywhere low (the ready position too), up in a second or so, then straight up and still for 1.2 seconds, by when a tossing arm has
    come down for the hit (`{ low: 0.5, down: 0.5, within: 1.2, quick: 3, straight: 0.4, held: 1.2, still: 1, gives: 4 }`). No toss
    drawn with the arm up for a second or less is taken. What can be: an arm that stays straight up and quite still for longer than
    that for something else (pointing at a high lob, a hand held to a cap). A closed hand with a finger up can't be told: watchOS gives an
    app the arm's movement and one gesture, its own Double Tap, and nothing of the hand's shape. Still drawn, not measured.
    A Watch from before 1.5.0 (17) takes none of them; from 1.5.0 (22) they are the Watch's own (`Raise.Feel`), and iPhone goes on saying
    them for one from before it. Each is kept by the Watch
    within what makes sense. It is not listened to for three seconds after anything else was done, nor while ends are changed.
    With the wrist down it needs Match as a Workout, which keeps the app running. The motion is read on the Watch, thirty times a
    second, only during a match and only with this on; none of it is kept or sent.

    **Calibrated to its wearer**, from 1.5.0 (22) (Francisco, 31 December 2026: "That's a great idea, set a calibration for the raised arm to
    increase accuracy and be set to the user's preference", then "Make it 10"). *Calibrate Raised Arm*, under its switch in Options, above
    Practise: ten raised arms as they would raise one for a fault, each tapped on the wrist as in a match, then ten serves as they serve,
    then "All Set" with how long to hold it up and how long their own arm stays up in a serve (`CalibrateArmView` in
    `targets/watch/Practise.swift`; the learning is `targets/watch/Calibration.swift`, no screen in it). What it finds:
    - how they raise it: how far up (12° below where theirs is, never more than everybody's), how steady, how fast and from where, each a
      little easier than the second least of the ten, as one may be unlike the rest;
    - how long to hold it: the longest any of the ten serves would have been taken for a raised arm, by the very code a match goes by, and
      0.2 of a second more; 0.7 at the least, everybody's 1.2 where fewer than five serves were seen. One serve far longer than the rest (a
      hand to a cap) is left out. Past 1.8 seconds it says Too Alike and changes nothing.
    One hold whoever is serving, so that the tap always comes at the same moment. It works on either arm: the one that hits is seen to serve
    by how fast it goes through. It is for the wrist it was made on (`Taught.left`): on the other, everybody's numbers stand and Options says
    to calibrate again. The arms are held only until it is worked out; what is kept is the numbers, on the Watch, over iPhone's, which is
    never told of them. The arrow at the top of its page resets it, asked first. With no serve seen for a minute it says so
    and offers Finish Now, so a player whose serve can't be seen isn't stuck there. A workout of its own keeps the Watch awake to it, as
    Practise Raised Arm's does, for ten minutes between one arm and the next.
    `test/calibration.test.mjs` draws two hundred players at random (how each raises, how each tosses, for how long, every one a little unlike
    the last), calibrates each on ten and ten, and tries it on sixty arms it hasn't seen: over 99% of their raised arms count, and under 0.5%
    of their serves (under 1.5% where each of theirs is as unlike the last as nearly twice that), against 80 to 95% and 3 to 10% by everybody's
    numbers. Drawn, still: Francisco's own arm is what it waits for.

    It is on or off in three places, the later word standing in all of them (`src/core/arm.js`; the Watch's `armAt`): Options;
    the page under the court during a match (Francisco: "On the watch, after a match starts, theres no way to enable/disable
    it"), where it says what it requires instead, where the match is no workout; and The Rules of New Match on iPhone ("The raised
    arm option should be part of the match setup on the phone"). iPhone has the row only once the Watch has said it has the
    option, so an iPhone app ahead of its Watch app shows nothing, and turning it on there turns Record Faults on with it.
    `test/arm.test.mjs` holds iPhone's side, and the Raised Arm cases of `test/umpire.test.mjs` the Watch's.
- **A wrist twisted twice is an ace** (Francisco, 29 December 2026: "I would like a gesture for an ace", then "How about the wrist twist
  the same one that's used to disperse a notification?"). *Double Twist*, off to begin with, in Options under Aces and Winners and on the
  page under the court; from the build after 1.5.0 (17). The wrist over and back, twice, quickly: the point goes to whoever is serving, as an
  ace, with a strong tap on the wrist. watchOS keeps its own one, Wrist Flick, to itself, so it is told from how the forearm turns about
  itself (`targets/watch/Twist.swift`): four to six turns one straight after another, each at 6 radians a second or more and a third of a
  right angle or more round, the arm swinging no further than it twists, and then still for three tenths of a second. Twice, because it
  gives a point: once is a glance at the Watch, and is Wrist Flick, which watchOS acts on (Francisco tried it in a match: Umpire stays in
  front). It is not listened to for three seconds after anything else was done, nor while ends are changed, and with the wrist down it
  needs Match as a Workout, as Raised Arm does. It is for the arm that doesn't hold the racquet (Francisco wears Apple Watch on the left):
  a racquet spun in the hand between points turns that wrist the same way. Set aside for it: a fist pumped, as any good point has one, and
  a raised arm twisted at the top, which would have had every fault wait to see.
  New Match's rules on iPhone have the switch too, under Raised Arm's, once the Watch app has said it has it, and the two keep it alike as
  they do that one (`armHeard` in `src/core/arm.js`; the later word stands). *Practise Double Twist*, under its switch (`targets/watch/Practise.swift`), says what was made of each twist, why one didn't count, and
  how quick and how far it was: the numbers were reasoned, not measured, so a real wrist's are what to set them from, with an update
  (`TWIST_FEEL` in `src/core/arm.js`). `test/twist.test.mjs` plays 29 wrists through the Watch's own code, and `test/umpire.test.mjs` the match.
- **All three can be practised without a match** (Francisco, 30 December 2026: "On the watch add practice for the let and also the fault
  like you have for the wrist"), from 1.5.0 (19): *Practise Raised Arm* and *Practise Double Tap*, each under its own switch in Options once
  that is on, beside *Practise Double Twist* (`targets/watch/Practise.swift`). One look for the three: what was made of the last try in large
  letters, what to do next, and how many have counted, felt on the wrist as in a match and said to VoiceOver. Nothing of it is kept.
  - *A raised arm* says why it didn't count (`Raise.Made`: Too Slow, Start Lower, Not Straight, Too Low, Not Held), how fast it was and how
    long it took to be up: what `FEEL` is to be set from, once they come from a real arm. An arm that hangs has the wrist down, when watchOS
    lets no app go on without a workout, so the page has one of its own while it is open (`Workout.practise`): it collects nothing and isn't
    added to Fitness, and it ends, and the page with it, once no arm has gone up for three minutes or another app's workout begins. What a
    match takes for a fault didn't change with any of it: twelve thousand drawn arms went through the code as it was and as it is.
  - *A double tap* is only ever a button pressed, as far as an app is told: nothing of one that was missed. So its page can't say why, and
    after ten seconds with nothing it says where Double Tap is turned on (the Watch's Settings, Gestures), which an app can't ask either. A
    finger on that button is told from a double tap, which no tap gesture hears, and is said not to be one.
- **A page over the match has no white bar beside it**, from 1.5.0 (19). The match is two pages, the court and the one under it, and
  watchOS marks them with two dots at the edge. On watchOS 27 (`xcode-27`'s simulator; 26.5's never did) a page opened over them, the toss
  among them, turned the dots into a scroll bar beside itself, as if there were more of it below. Seventeen ways were photographed side by
  side (run 52654800882): nothing done to the page on top moved it. The dots have to go from the pages underneath, so every such page
  counts itself while it is open (`sheetLook` in `targets/watch/Look.swift`, `covers`) and the match hides its own until the last one closes
  (`targets/watch/RootView.swift`).
  From 1.5.0 (20) the two questions over it, End Match's and End Warm-Up's, have none either, on 26.5 as on 27 (seen on 26.5 beside End
  Warm-Up's, run 52736286914): which one is open is kept by the match (`question` in `Umpire.swift`), and gone as iPhone ends what it asks of.
- **A half held down says how the point was won** (Francisco, 26 December: "Do 1 to 7", of a list with aces and winners, "hold
  instead of tap when giving the point, so it costs no extra tap"). After half a second the server's half says Ace, held for
  longer Winner; the other side's says Winner. The wrist is tapped at each, letting go gives the point, sliding off gives
  nothing, and a tap is a tap as before. Kept in `shots`, beside `won`. Options › Aces and Winners takes it away.
  A half takes the finger itself (`targets/watch/Finger.swift`; Francisco, 28 December 2026: "the tap and hold for winner/ace
  seems to sometimes trigger"). Up to 1.5.0 (16) each half was a button, on a page that swipes, and such a button loses a finger
  that drifts as it holds: on a Mac's simulator a hold with 16 points of drift gave neither the shot nor the point
  (`tools/watch-touch`, run 52263221356), and a real finger on a wrist drifts that far. Now a finger within 28 points of where it
  came down is still on the half (14 in its first three tenths of a second, when a swipe is already moving and a hold is not);
  slid off, it gives nothing, which is how a hold is taken back; and flicked upwards, over within 0.45 seconds of touching, it
  turns to the page below as it lifts, since the half has taken the swipe that would have (the page can't follow a finger a half
  has, alongside it or not: run 52282715429). A slow drag upwards is a hold taken back and turns nothing; the Digital Crown, and
  a swipe from Fault or Let, turn the page as ever. How long a half is held can be told from iPhone too (`hold` and `next` in
  `src/core/arm.js`). `test/finger.test.mjs` holds the Watch's own judgement of a finger, and the touch test below the app
  itself, on the largest and the smallest Watch (run 52362327432, the whole of it passing).
- **Undo is the court's own button, and no page of a match has a toolbar** (28 December 2026). Looking for why the largest
  Watch's simulator would not swipe back to the court after a drag on a half, the same was found with 1.5.0 (16) as it was and
  no half touched: from a second visit to the page below on, a swipe down went to the court and came straight back, three times
  in three, while the Digital Crown brought the court back each time and the smallest Watch never failed (runs 52311209433,
  52320582827). Left out one at a time, the court's toolbar button for Undo and the page below's scrolling each ended it; the
  selection unbound, the court inside the safe area, its top padding, Double Tap and a page that only bounces when it must
  changed nothing; and any toolbar button while the page below shows, the pages' own or an unseen one, made the first visit
  stick too (run 52325354861, branch `claude/umpire-bisect`). So Undo is drawn by the court (`CourtView.swift` `UndoButton`)
  where the toolbar's stood, as large (30 points across on the smallest Watch, 35 on the largest) and level with the sets, and
  the touch test taps it there and visits the page below five times over. A toolbar's button also made the bar above the page
  deeper, by 15 points on the smallest Watch and 17.5 on the largest, and without one the whole court stood that much higher,
  Undo cut off at the top of the smallest (photographs, run 52353431826): the page keeps that room itself now, so everything
  on it stands where it stood in 1.5.0 (16). Photographed again and laid over the photographs taken with the toolbar's button
  (runs 52359613795 and 52299466563), both halves and the buttons between them are the same to the pixel on both Watches;
  on the smallest Undo is where it was and as large, and on the largest it is half a point smaller with the sets half a point
  higher. Whether a real Watch ever stuck is not known: nobody
  said so. Two other ways with a half's finger were tried and dropped before this was found, when the sticking was taken for
  theirs: the page turned after any drag upwards, and the halves' touches as pads laid over the pages (run 52301994821).
- **The heart rate at each point** is kept beside it too (`pulse`), where the match is a workout. It is the wearer's alone:
  Every Number draws it, a reel has it only with Your Effort ticked, and it is no part of what an AI is asked (`test/reel.test.mjs`).
- **And all through the match** (`beats`, from the build after 1.5.0 (17); Francisco, 29 December 2026: "Can't the hear rate be kept
  reading as if proper exercise, which it is?"): the workout always read it that way, every few seconds, and Umpire kept only the one
  beside each point. Now every reading is kept, two hexadecimal digits for each five seconds from the start of play and "00" where there
  was none, four hours at most (a match of two hours is 2,880 letters). The Watch holds what it has read since the last point and puts
  it in with the next (`Match.heard`), so that nothing is written or sent for it alone. It is what Trends' recovery is worked out from
  (`heartLine`). The wearer's alone: it goes to their own iPhone and no further, neither to the server nor to iCloud (`bare` in
  `src/core/sync.js`), and a match without it is the match it always was.
- **How each side served** (the same list; Francisco: "are we tracking serve faults? I don't see that metric anywhere?"): every serve
  that missed, first serves in on break points and at deuce beside the rest of the match, and set by set (`pressureRows`,
  `bySetRows` in `src/core/stats.js`). A match with no fault tapped says so, on its page and in Every Number, and a reel has On
  Serve ticked by itself wherever one was. A player's page has their record against each opponent.
- **Who serves, by name.** In doubles each pair is asked once, as its first game begins, which of the two serves; they
  serve in turn after that (`order` in a match), and Change Server puts it right at any time without touching the points.
  The ball is beside the server's name on the Watch and the scoreboard, and the umpire says "Priya to serve." as each game
  begins (Settings › Who Serves, on iPhone). It is what gives each player serving numbers of their own.
- **Which side they receive on, in doubles** (from the build after 1.5.0 (17); Francisco, 29 December 2026: "when doubles, add a button on
  the watch that asks the user which side he'll be taking. Take into account that at the end of a set technically a user can switch so
  think of how that operates"). A pair keeps to its courts for a set and may change them as the next begins, so that is when it is
  asked: once a set, as their pair receives for the first time in it, after who serves is known. Receiving Side? has the two halves as
  they lie when facing the net, Ad on the left and Deuce on the right, and in a second or third set the one they had is lit and says
  Last Set, so staying is one tap and so is changing. A match tie-break in place of the last set is a set of its own here. Undo asks
  again; Receiving Side on the page below the score says it before it is asked or puts it right after, and the points stay as they
  were. In a match, `receives` ("DA": deuce in the first set, ad in the second; `asksCourt`, `takes`, `receivedLast` in both twins),
  left out where nobody has said. Only the wearer's own is asked: with it and who served, Trends can say how they do in each court.
- **A timed change of ends** (Francisco: "the timing for changes add as an option at match setup"; Format › Timed Change of
  Ends, off to begin with): 90 seconds, two minutes after a set, and "Time." with 30 to go, as officials time them (ITF
  Duties and Procedures for Officials); none after a set's first game or in a tie-break. The middle button counts it down,
  and a tap plays on. A deciding point is called Sudden-Death Deuce throughout, his words for it.
- **iPhone speaks, and the Watch never makes a sound** (Francisco, 25 December 2026: "As a standalone, the focus would be
  just to record the points; no need to say out-loud or anything"). iPhone calls once its scoreboard has been opened; the Watch
  has no recordings of its own, and asks for them by name, so that it still puts each call together. A call made
  with iPhone just out of reach waits four seconds for it, then is let go. What is called besides the score is iPhone's
  to say (`saysOf` in `src/core/state.js`).
- **A match can be set up on iPhone and begun on the Watch** (the same day: "I would like the initial setup for a match to
  be on the phone, but optionally it should be fully functional on the watch too"): `begin` in `src/umpire.js` leaves it
  for the Watch and has watchOS open Umpire there, which is Apple's way for a workout begun from iPhone and so asks for
  Health on iPhone. The match begins by itself within ten minutes of Start; opened later than that, the Watch has it set
  up with Start to tap; and one in play on the Watch is never put away for it (`targets/watch/Start.swift`). The Watch
  still does all of it alone.
- **A match as a workout** (`targets/watch/Workout.swift`): a tennis workout in Fitness, with the heart rate, calories
  and distance kept with the match. It pauses after 15 minutes without a tap and ends after an hour, so a match nobody
  ended isn't hours of tennis; it is taken up again by the next tap, or after the app has stopped. There is only ever
  one workout on a Watch, so it gives way to another app's. It is also what keeps the match going with the wrist down,
  with `workout-processing` in `WKBackgroundModes`.
- **The rules are written twice**, in Swift (`targets/watch/Score.swift`, `Calls.swift`, `Match.swift`) and in JavaScript
  (`src/core/score.js`, `calls.js`, `match.js`), and held together by `test/golden.json`: 24 whole matches with every
  scoreboard, sentence and recording. Change one and the other fails (`npm run golden` writes it again).

## How it looks

Kept to what matters (Francisco, 25 December 2026, of the third design shown: "That looks great"; "polished, clean, minimalist where it
counts, meaningful where it needs to"): **the first page** (`src/screens/Home.js`); **New Match**, a step at a time; **the scoreboard**;
and **the match**, told in a sentence, its points as one line, then its numbers.

- **Four places, as The Tennis Broker has its tabs** (Francisco, 28 December 2026: "History and players should be separate buttons and
  once players section is open add player should be a button like it is on the tennis broker app. When opening the app, i should not
  open on the last match, starting a match should be like the tennis broker, a button on the side"; "The tennis broker and the tennis
  umpire should look like a suite of apps from the same family"; `src/ui/tabs.js`; of Trends, a row in History for its first morning, "Trends should be itself own button like
  home, players, history", 29 December): **Home · Players · Trends · History**, a house, two people, rising bars and a clock, filled, as
  The Tennis Broker's Today, Players, Board and History are. On an iPhone a glass bar at the foot; on iPhone Duo closed, and on an iPhone
  sideways, a glass column of pictures at the foot of the side, under the page's actions; on iPhone Duo open and upright, a glass bar
  of names along the top. Closed and on its side the Duo's column has no room for both, so there the page's actions stand at the end of
  the title's line and the column is the places' alone (`columnHolds` in `src/ui/shape.js`; `test/look.test.mjs` holds the two apart at
  every shape). A place is a page of its own, never one over another (`tab` in `src/App.js`), so none has a way back.
  - **Home** says how you have done, never the last match: the matches won of those played, the latest five as dots, when you last
    played and how long on court, then Played most, each opening the player's page. **New Match is a lime disc with a plus among the
    page's actions**, where The Tennis Broker has New Session, with Settings' gear beside it. Somebody new still has the promise, what
    the app does in three lines and New Match as the button at the foot; while a match is on, the page is Playing Now, as before.
  - **Players** (`src/screens/Players.js`) is the list, each with their matches won, and **Add Player is a button among its actions**
    (a person with a plus), asking for the name in iOS's own alert. A swipe removes one; on an open Duo the list and the player picked
    stand side by side, with the pencil to change the name.
  - **Trends** (`src/screens/Trends.js`; How it is made) is there from the start: before a second match with a result and at least 20
    points each, it says that's what it waits for.
  - **History** (`src/screens/Matches.js`) is what Matches was without its players: Singles and Doubles, the figures, Records, Your
    Year, then every match by month.
- **A page never fades in where iPhone draws Liquid Glass** (Francisco's screenshot, 28 December 2026, of Who's Playing? on iPhone Duo
  in dark mode: Close, the group's menu and Continue had no glass under them at all). Each page came in by its own opacity going from
  nothing to whole, and `expo-glass-effect`'s own view says "UIKit silently skips the glass effect when the view's opacity is low, and
  never installs it again": it waits until what is over it is past 2% before it draws, a figure "chosen through trial and error", so
  now and then a page's glass was left out for good. Now the page is whole from its first frame and a veil of the ground's colour over
  it fades away (`Pages` in `src/App.js`); New Match's steps with Reduce Motion, and the toss's two buttons, no longer stand under a
  fade either. `tools/walk.mjs` walks through a page that came in under the veil (`fade=veil`), and the Mac photographs a page opened
  from another both ways (`then=new`, `fade=opacity` for the way it was).

- **One family with The Tennis Broker** (Francisco, 28 December 2026: "The tennis broker and the tennis umpire should look like a suite of
  apps from the same family"; "I'm looking for consistency between the 2 apps"; of five differences listed to him, "Do all"). The two
  icons already pair (a black line drawing on lime: the ball, the umpire's chair). What Umpire took from The Tennis Broker:
  - **A page's actions are one group of glass** (`src/ui/actions.js`, a layer over the app for it in `src/ui/float.js`). A tap uses the
    one tapped; pressed and held, or slid along, the group grows where it is, each picture with its short name under it and a lens under
    the finger; letting go on one uses it, and away from the group nothing. It never goes past the screen's edge. New Match stays a lime
    disc in it. In the Duo's column and at the end of an iPhone on its side the group stands upright.
  - **The tabs slide** (`src/ui/tabs.js`): the place chosen sits on a lens, and a finger pressed on the bar takes the lens along it, as iOS
    26's tab bars do. Along the foot of an iPhone they share its width, a picture over each name; along the top of an open Duo upright
    they are names, only as wide as themselves, so nothing of them lies over the page's actions beside them (the first try did, and a
    tap on Settings there went to nothing). In the Duo's column they are a group that grows with their names.
  - **Settings, a player and a match's share are sheets** (`src/ui/sheet.js`, `sheetFrom` in `src/App.js`): iOS's own page sheet, which
    React Native's `Modal` presents (`presentationStyle="pageSheet"`, `allowSwipeDismissal`), so it came by update and needed no build.
    What is opened from a sheet is the same sheet's next page, never a sheet over a sheet; its first page has Close where Back stood.
    Its pages are laid out to the sheet's own size and safe areas (`Sized sheet`), one column unless the sheet is as wide as a screen on
    its side (`shapeFor`'s `single`): in the middle of an open Duo a sheet has no fold to keep clear of. A sheet put away lets go of its
    page and of its layer a moment later, whether or not iOS says it has gone (after a pull down React Native may never say so).
    In a browser, where the app is photographed and walked, a sheet is drawn over the page as iOS draws one, near enough to lay its
    pages out by; not in a browser's own dialog, which moves the focus and so takes a touch away from whatever is held.
  - **Each names the other.** Settings ends with More from the Developer, The Tennis Broker as Umpire's social companion, on the website's
    own card (`src/ui/companion.js`; a plain row until 29 December 2026), and the website has it near its foot and in its footer
    (`BROKER` in `src/core/brand.js`). The Tennis Broker names Umpire once Umpire is on the App Store: until then there is nothing
    to send its players to, and its words go through three languages and Francisco's yes for the live site.
  - **Under its icon, Tennis Umpire**, as The Tennis Broker is Tennis Broker under its own: `app.json`'s `CFBundleDisplayName` and the
    Watch target's `displayName`, on the branch `claude/umpire-name`, merged when the next build is made (a native setting: never an
    update). Thirteen letters, as Tennis Broker has; not yet seen on a Home Screen.
  What it rules out: nothing of glass under an ancestor whose opacity is animated where iPhone draws Liquid Glass (the grown group
  scales, and what is inside its glass fades). Still its own: large titles in its sheets, and its own ground behind them.
  Proved here by `tools/walk.mjs` (a tap, a hold and a slide on the actions and the tabs at an iPhone, an open Duo upright and a closed
  Duo; a sheet opened, gone into, come back from and put away, its action held, and the page's own held after it) and by
  `tools/preview.mjs` at the six shapes in light, dark and at Larger Text. A real finger, real Liquid Glass and iOS's own sheet are
  the Mac's photographs' and Francisco's iPhone's to show; an iPhone Duo only his own.

- **New Match is a journey of three steps** (Francisco, 27 December 2026: "The app should have a familiar journey like the tennis broker as in
  with steps before the match, one of them being the rules and configuration of the match etc"; `src/screens/New.js`, `src/ui/journey.js`), with
  The Tennis Broker's own numbered circles at the top, green with a tick once done, and the pages sliding across under them: **Players**
  (Who's Playing?), **Rules** (how long it is, short sets, a match tie-break, sudden-death deuce, a warm-up, timed changes of ends, Court
  Time; only what the length chosen has a use for) and **Start**, which is the match itself: Start on Apple Watch at the foot of its rules, as The
  Tennis Broker's New Session starts at the foot of This Session. What was a page of menus is all in sight. Back is to the step before, and a
  match called off before the Watch has begun it is back at its rules.
- **It starts with nobody in it** (the same day: "a new match should always have empty players, right now it seems to be starting from the
  last match's value"), each time New Match is pressed, on the Watch too (`afresh` in `src/core/setup.js` and `Match.swift`): only how the
  last was played stays, singles or doubles and its rules. **But you are in it** on iPhone (1 January 2027: "on the "you" section; shouldn't that
  be pre populated with you already?"; `youOf` in `src/core/players.js`): whoever has sat there most in the latest ten matches, so a Watch lent for
  one changes nothing; before the first, whoever a group in The Tennis Broker says you are. The first tap on a name then fills the seat opposite.
  iPhone tells the Watch who that is (`you`), and from 1.5.0 (25) its own New Match has them in it too, unless somebody has been chosen there.
- **The match stands on a green card, the rest on panels** (Francisco, once 1.1.0 (7) was on an iPhone: "The app interface looks
  barebones"; `src/ui/card.js`, `matchup.js`, `result.js`). One deep green card to a page, lit from its top corners as The Tennis
  Broker's are, for what the page is about: the match about to begin, with the two sides' head to head; the one being played, its
  score, its line so far and its numbers under it; the one that is over; a player. Earlier matches are on the first page, each with
  its line drawn small, and Matches opens on how many were played and won. Every small word on the card is held to 4.5:1 with its
  lights at their strongest (`test/look.test.mjs`). The scoreboard stays bare: two scores, as large as they go.
- **Your groups in The Tennis Broker** (the same day: "Can it connect to tennis broker groups to access players list, etc?", and
  of the two ways offered, "Go for option 2"): signed in, in Settings or from Who's Playing? itself, with the passkey of the
  account made there (`modules/umpire/ios/Passkey.swift`), Umpire is sent the names of the players in the groups it runs or
  plays in (`src/broker.js`), and Who's Playing? chooses whose list it shows. They are kept on this iPhone, so they are there
  with no signal. Whoever is picked is kept as any player is, by first name, with an initial only where two would be the same
  (`src/core/groups.js`), and recorded the way The Tennis Broker says to say them. Nothing is sent back: no match, no score,
  nothing Apple Watch measured. The site says that Umpire may use its passkeys, so a build of Umpire works only with it live.
- **What Apple Watch measured** (the same day: "I don't see any of the health data capture by the watch?", as it was at the foot of
  Every Number alone): calories, heart rate and distance are on the match's own page (`src/ui/effort.js`), on the Watch under
  the court during a match and on its result; where nothing was measured, what to turn on. Theirs alone: never on the
  scoreboard, never sent anywhere, in a reel only if chosen there.
- **Settings** (the same day: "ElevenLabs Key and Claude should sit behind a settings button"; `src/screens/Settings.js`): what is
  called besides the score, the players' names (`Names.js`), and the ElevenLabs key, checked as it is pasted, at no cost, and saying
  whether it works (a key for Claude was there too until 29 December, below). The reel's page only says where it is.
- **iPhone Duo's status** is kept clear of (`src/ui/shape.js` `STATUS`, measured on Francisco's screenshots): the page's small
  buttons stand on its line, under the battery's ring, with an activity in the Dynamic Island or without.

- **Who's Playing?** is New Match's first step (Francisco, the evening of 25 December 2026: "Players name shouldn't be a menu, it should ask for
  players when setting a match and store them as players (like the tennis broker)"; `src/screens/Who.js`): the seats, and every
  player kept, A to Z. A tap seats one and goes on to the next empty seat, a tap on one already in takes them out, and a name
  typed is a new player, kept. There is one list of players for the whole app, with no groups; Players, beside Matches, is the
  same list with how each has done, where one is added or removed (their matches stay), and the Watch has it to pick from.
- **A name can be edited** (Francisco, 27 December 2026: "Like the tennis broker, i would also like to be able to edit the player's
  name"): the pencil on a player's page, or beside the list on an open Duo, asks for it in iOS's own box (`src/ui/rename.js`,
  `src/ui/prompt.ios.js`). A player is their name here, so it changes wherever it stands (`src/core/rename.js`): every match they have
  played and what was written of it, the one being played, New Match, and the Watch, which is told the last forty changes and makes each
  once (`Renamed` in `targets/watch/Start.swift`); what a Watch says before it has heard brings no old name back. Another player's
  name asks whether they are the same player, and Merge makes them one; two who have been in one match are two people, and it says so.
  The new name is recorded as any is, once they are to play; someone from a group in The Tennis Broker is still known there, and said
  as their name is now written.

- **Its colours are The Tennis Broker's** (the same day: "you could reuse/refine the one from the tennis broker app"), each
  meaning one thing (`src/ui/theme.js`): your side is its green, its lime on dark; the other side is plain ink; lime is
  also the one button to go on with, and the ball by whoever serves. No cards: hairlines and room.
- **The ground has depth, and it is tennis's** (Francisco, 28 December 2026: "the background is missing some depth… Think about what
  we have for the tennis broker. Like the abstract lines, but in this case… something more tennis related. Just a subtle but related
  nonetheless, where you can have an echo both on top as well as at the bottom"): under the soft lights at its corners, a tennis ball
  far larger than the screen sits over the top right corner, and what shows of it is drawn in fine lines: its edge, its seam, and
  lines beside the seam that thin out as they leave it. The same, turned over and fainter (0.6), is the echo at the foot. `src/core/ground.js`
  works the lines out (a ball's seam is one curve on a sphere, turned and laid flat), `src/ui/ground.js` draws them, sized by the
  page's measure so they are the same on iPhone and both of the Duo's shapes, in the theme's own green (lime in dark), none with
  Increase Contrast. Held by `test/ground.test.mjs`. The website has the same lines (below).
- **The ground moves** (Francisco, 28 December 2026, of a screen recording of another app's ground: "I like this background animation
  for the app. Use as inspiration, mock here first?"; of the mock, Court, "calm on Home, livelier while a match is on, and still with
  Reduce Motion", and "Ensure this exists on the website too"): in place of the lights at its corners, a wash of light falls from the
  top of every page, lime going to mint and back, its lower edge hanging in slow waves a little over half way down, and a fainter
  one rises from the foot, half a turn of the colours away. Both drift, all the time: calm, 2.6 times as fast while a match is on,
  still with Reduce Motion (each where it rests), and not there at all with Increase Contrast. The fine lines stay where they are.
  - How: three pictures (`src/core/wash.js` is the numbers, `tools/wash.mjs` makes the PNGs in `assets/ground/`, light and dark:
    the top's wash, what drifts inside it, the foot's), each five screens long and the same again after four, slid sideways by
    iPhone itself (`src/ui/ground.js`: React Native's own animation, moved off the app's thread, nothing drawn again as they go).
    The top's goes left and the other two right, so the edge changes shape instead of only travelling: after two seconds it has
    moved about 19 points, and no sideways shift of the edge before accounts for it. One clock for each picture, the app's own
    (`useGroundPace` in `App.js`), so every surface shows the same light: it lies once under the app's pages, once under a sheet's
    and once under the toss, and in the veil a page comes in under, so it goes on unbroken as one page gives way to the next. A
    page's own top and foot edges (`Fade`) draw the same light as a row of its colours under its fall, which is the picture exactly
    wherever the wash is the same all the way along (the top of every page, and the foot's everywhere: the pictures are made so,
    and `test/wash.test.mjs` holds them to it), and slide with it. The first time its pictures are read the light comes up over
    half a second.
  - It keeps going. React Native stops whatever moves a value once nothing on the screen is moved by it (every picture replaced as
    light gives way to dark in a browser; no picture at all while Increase Contrast is on), and its own loop never says it was
    stopped: after dark and back the light stood still. So each turn of a picture is an animation of its own that says how it
    ended, and whatever shows the light next sets a stopped picture going again (`turn`, `wake`). A picture is the same at its end
    as at its start, so a new turn begins unseen. Proved in the app in a browser: moving after dark and after light again, through the
    end of a turn at the same pace, and still, each picture where it rests, once the app has read that Reduce Motion is on.
  - What it had to give up: the mock's dark wash was far too bright for the app's own rule. Under it a word that explains read at
    about 2:1 and a title at under 3:1. The colours are now the strongest that keep such a word at 4.5:1 at the wash's fullest, on
    the bare ground and on a panel, and at 4:1 where a hairline of a letter lies on one of the fine lines: in light, the mock's
    lime and paler greens; in dark, a deep green glow about as strong as the lights it replaces were at their peak. The scoreboard
    keeps a quieter ground (0.6), as before.
  - Why pictures and not iOS's own gradient: it could go to iPhones as an update. The same thing drawn by iOS itself (a mesh
    gradient, or a shader) would change shape more freely, each part of the edge on its own, and needs a build.
  - `node tools/preview.mjs` photographs it at rest; `&ground=calm` or `lively` in a page's address lets it move, and `&edge=1`
    shows a page's top edge as it is once scrolled. On real iOS the Mac's check photographs both (pages `ground…`).
- **It is made for iPhone Duo first** ("build from day 0 as an iPhone Duo App"), then for iPhone. `src/ui/shape.js` works out the
  layout from the window's size and safe areas alone, never the device: open on its side, two halves with nothing across the
  fold, each side of the match on its own; open upright, one half over the other; closed, the page's buttons in the
  column the system keeps; and an iPhone either way up. The points are as large as each lets two figures be.
- **Liquid Glass is for the controls** ("Use Apple's liquid glass design language"), never for what is read (`src/ui/glass.js`).
  Who serves and the kind of match are iOS's own menus, which pour out of what is tapped (`modules/umpire/ios/MenuButton.swift`, `src/ui/menu.ios.js`;
  in a browser a likeness, `menu.js`). Before iOS 26 and with Reduce Transparency they are plain.
- **The line of a match** (`src/ui/flow.js`, `src/core/chart.js`) is how far ahead your side was after every point; a finger
  along it, under a glass lens, goes back to any of them and says how things stood.
- The Watch is the same on black: their half on top in white, yours below in lime. So is the reel (`studio/draw.js`).
- **An AI's words start with the sparkles** (Francisco, 29 December 2026: "Instead of writing "writen on this iphone by Apple
  Intelligence", use an icon that denotes AI, like you see all apps", and of three places for it, "Go with 1"; `Marked` in
  `src/ui/sparkles.js`): iOS's own symbol, in the app's green, at the start of the first line and growing with it, wherever Apple's
  model wrote what is read: a match's summary and what a figure in Trends means. Umpire's own words have none. Touched, it says who wrote
  them, where, and that they can be wrong, as Apple's guidance asks of an app that shows an AI's words; VoiceOver hears "Written by Apple
  Intelligence".
- **What changes moves there** (Francisco, 29 December 2026: "The trends all lines when expanding an item should be animated", "Review the
  app for this minor tweaks and polishing that are required"): every line in Trends draws itself in from left to right when what it is in
  opens, and so does a match's line; its bars grow from each side's end as they are seen; a set of choices slides its capsule to the one
  touched, across Share's three pages too (`Choice` in `src/ui/kit.js`); what opens under a row pushes the page down on a curve instead of
  at once (`src/ui/unfold.js`); a row pressed turns grey, as iOS's and The Tennis Broker's do; and a colour or a background chosen is felt,
  its ring closing on it (`src/ui/ring.js`). With Reduce Motion they are there at once, or fade. The app has no animation library: it is
  React Native's own, a line drawn by uncovering it (`src/ui/drawn.js`).

## The reel

Made on iPhone from a finished match, and built by whoever makes it (Francisco, 25 December 2026: "the reels should show more
information. See like the tennis broker where you can pick sections to build your own reel"; the narrator "more like trailer
highlights", not a report). One reel, in place of the plain one and the trailer there were before:

- **Share is one button** (Francisco, 27 December 2026: "Share should mean reel, sticker, report (see how tennis broker handles it)"):
  a match's page has Share at its foot, which opens the kind chosen last, and Reel · Picture · Report stand side by side across the top of
  all three (`src/ui/shared.js` `KINDS`, `useKinds`), each page keeping its own choices; Edit Match is the pencil at the top.
- **The result is a picture too** (Francisco, 26 December 2026): still, in the reel's look and whichever of its colours is chosen: who
  played, the sets, how it was won, who led from the first point to the last, and three figures (`src/core/picture.js`,
  `studio/picture.js`, `src/screens/Picture.js`). In one of three shapes (`SHAPES`): a Sticker, the result on a round card with nothing
  behind it, to copy from the share sheet and paste on to a photograph or a story; a Post, 1080 by 1350; a Story, 1080 by 1920. Nothing
  the Watch measured is on it, nor where it was. Send as Text sends the score in words. The share sheet has Save Image and Save Video
  (`NSPhotoLibraryAddUsageDescription`, without which iOS leaves them out).
- **Sections to tick** (`src/core/reel.js` `SECTIONS`; `src/screens/Reel.js`): The Match-Up, Set by Set, How It Went, The
  Numbers, On Serve, Player by Player, Under Pressure, In a Row, Your Effort, The Longest Game, The Turning Point and The Last
  Game, always ending on the result. Only those a match has something for are listed, each with its seconds. What was ticked is
  kept for the next reel, but for Your Effort: what the Watch measured is asked for each time.
- **Each is a page made one way** (`studio/reel.js`): its title, the narrator's line as its headline, its figures, and what the
  umpire calls at its foot. Who is playing is on screen throughout, each side in its own colour, in the match's own order; the
  winner isn't put first, and where the ending is worth keeping the last set is shown as it stood until the end.
- **The weather, the time and how long it took** (Francisco, 26 December 2026: "add the weather as part of the reel. With the
  prompt writing something about it (if played outdoors); time of day and duration too"; then, of a page of its own, "The weather
  should be more minimal like on the tennis broker app"): the weather is one small line on the opening, a symbol, the words and
  Apple's logo with Weather ("Apple weather requires the apple logo": drawn, `src/core/skies.js`, so it is there in any type); the
  time stands beside the day at the top, and how long it took on the last page. The story has all three, and lets the weather
  in early (`src/core/conditions.js`). Where it was played is typed on the reel's page and found in Apple Maps, or is
  Indoors; it is kept on this iPhone, to about a kilometre, and stands for the matches after it. Nobody's location is asked
  for, and the place is never sent to an AI: only the weather and the time are. The weather is Apple Weather's for the hours of
  the match, also for one played long ago (`src/weather.js`, `modules/umpire/ios/Conditions.swift`, from build 11). No line may
  say anything of it, or of the time of day, that isn't so (`untrue`), and whoever writes is told that nobody measured what it did to a point.
- **As long as its music**: 15 to 60 seconds, the shortest that gives each page its time, ending on the last chord. With so much
  ticked that a minute isn't enough, it is as long as it needs, and its track is joined to itself under a voice
  (`studio/film.js` `playings`). The music is The Tennis Broker's own, fetched before a build (`npm run music`; EAS runs it)
  rather than kept here. 1.0.0 (5) was built with three of the tracks (25, 30 and 40 seconds) and uses those.
- **The narrator** is The Tennis Broker, recorded by ElevenLabs as the reel is made ("The narrator should be sent to elevenlabs to
  generate on the fly like the reels in the tennis broker app"), with the key kept in Settings and each line's delivery
  (`src/narrator.js`, `src/elevenlabs.js`, `src/core/narrator.js`): two lines at a time, each kept by its words, so the same reel
  again costs nothing and one more page only its own line. About 300 to 400 characters a reel. If it can't be recorded, the reel
  isn't made without it: the page says why, and Read Aloud can be turned off. With no key its words are only on the screen, and
  no other voice ever reads them.
- **It is told in one of six styles** (Francisco, 26 December 2026: "add options for the narrator, like, serious, movie, funny,
  sarcastic. You pick some frameworks"; `src/core/styles.js`): Film Trailer (the usual one), Documentary, Nature Film, Dry Wit,
  Live Commentary and Storybook. A style is its words and its delivery, never another voice, and the story comes before it.
- **Its delivery never asks for less voice** (Francisco, the same day: "The narrator's voice sounded like a whisper"). It had
  been asked for as `[low, slow, cinematic]` and `[hushed, close, slow]`: measured, 3 to 22% of those lines was voiced, against 32
  to 49% of the umpire's calls in the same film. Each direction now stands in brackets of its own, of the kind the score was
  recorded with (`[measured] [authoritative] [slow]`), and a test refuses any that asks for a whisper.
- **Its colours** (`src/core/looks.js`): Lime, as it was, Mint, Sky, Rose, Coral, Amber and Any Colour, a hue. Pride
  is drawn but not on offer for now (Francisco, 26 December 2026: "it doesn't look great just now"). Your side
  wears it and the ground is of its family; the other side stays white, which is why The Tennis Broker's Chalk isn't among them.
  A test holds every small word to 4.5:1 wherever it stands and however far the lights have drifted.
- **Its music** (`src/core/songs.js`, `src/songs.js`): Home Court is in the app. Thirty-six more styles, in six genres, are composed by ElevenLabs for one
  reel, at its length ("they can be generated on the fly (allow the user the option to save them) for future use"), with the
  key and the credits of whoever's iPhone it is: heard on the page first, or composed as the reel is made. Kept, a song is under Your
  Songs for any reel; not kept, it stays with its match, so one style can be tried against another, until a few have come after it. A new reel never starts set to one that has to be paid for. A
  song longer than its reel is heard from part of the way in, so that both end on its last chord, and one that falls quiet in
  the middle is said to.
- **A composed song is scored to its reel** (Francisco, 27 December 2026: "The music prompts should use the text output to support the
  story, right now the music quality is very poor"; `src/core/soundtrack.js`). What ElevenLabs is asked for is no longer the style alone:
  it is the style, the shape of this match's story (its arc: a comeback, a runaway, a close one), how the narrator tells it, and what the
  music does at each page's own moment ("At 17 seconds, drop to just a soft pulse and one held note…", "At 31 seconds, the turning point:
  one bold accent, then the full band"), six cues at most, ending on one resolved chord at the reel's last second. It is a description of
  music: never a name, a score or a sentence of the story. It had been asked of ElevenLabs' newest model in words written for its first,
  which forbade any change of level, at 128 kbit/s; it is asked for now in the model's own format (48 kHz, 192 kbit/s), and where
  ElevenLabs refuses a request the same is asked in the older format, then in the plain words as before (`SONG_WAYS`, `songRetry`). Not
  heard yet: ElevenLabs can't be reached from where this was written, so the first songs made on an iPhone are the test.
- **Its styles are modern** (Francisco, 30 December 2026: "The song styles so far for the umpire are not good at all; they should be modern").
  They were strings and piano, Spanish guitar, a plain electronic one, seventies funk, a guitar band and a film's drums; and whatever the
  style, the request called it "the score of a film", with a main theme, held notes, "real players and a wide, warm mix", so all of them came
  out as background music for one. The six are tech house (Hard Court), afro house (Clay Court), electronic pop (Grass Court), UK garage
  (Indoor Court), drum and bass (Park Court) and trap (Show Court), each asked for by its genre, tempo, key, what plays and how it is
  produced, as ElevenLabs' guide says ("Any question you leave open, the model answers with the most statistically likely choice"), and the
  reel's story in a producer's words: a build, a breakdown, a drop, the hook at its fullest on the last page, four moves at most after the
  first. A song kept in one of the old styles still plays, under its name. Not heard from here: this session has no ElevenLabs key that works.
  Home Court, the one in the app, is still The Tennis Broker's own first style. A track longer than its reel is already played so that both
  end together, so one recording of a minute would be enough to put any of these in the app for everyone.
- **Its styles are in six genres** (Francisco, 2 January 2027: "right now it's all very modern electronic. That's ok; add other genres, like
  Pop, Lounge (other genres suitable) with a few variants each. (As many as we have today)"): Electronic, Pop, Lounge, Hip-Hop, Rock and Latin,
  six styles in each and every one of them of now, each asked for with its own tempo, key, players and production (`songs.js` GENRES). Electronic
  is the six above but for trap, which is hip-hop's, with melodic techno (Floodlights) in its place. Composed for This Match lists the genres,
  one open at a time onto its six, the one chosen said on its genre once that is shut; No Music is at the top, under Home Court, as it was. A
  story is followed in the words of whoever would be playing it (`soundtrack.js` PLAYS): a producer builds towards a drop, a band towards a
  chorus, and a lounge lifts gently and has neither. Nothing sung is ever asked for: every one is asked for as an instrumental. Twelve songs
  nobody kept stay with their matches now, for trying two genres against each other. Not heard from here, as before: the first songs made on an
  iPhone are the test.
- **Once made it is watched there**, with its sound and iPhone's own controls ("once itself ready, allow me to watch it with sound
  on the app"), then shared. Record the Narrator Again lets that reel's recordings go, for a line that came out wrong.
- **Its words are one story** (Francisco, 26 December 2026, of a reel told with the app's own lines: "what is being narrated makes
  no sense, there's no continuity whatsoever, just a bunch of AI slop text per section. The reel is supposed to tell a story";
  "The AI API, should assess all selected sections and match data to build the story before it provides the section texts").
  Whoever writes it (below) is given the match game by
  game (`src/core/log.js`), its facts, and the pages ticked in their order with what each shows and what the umpire is heard to say
  on it (`src/core/reel.js` `inPages`). It answers in the order it is to work in: what the match was about, the story's name, what
  each page adds and how it follows from the last, and only then the lines (`src/core/brief.js`). So a reel of other pages is
  another story, asked for as the reel is made, or first, under Story, where the whole of it can be read before anything is
  recorded. It is sent {A} and {B} for the players: no name, and nothing the Watch measured. `checked` (`src/core/story.js`) reads
  what comes back: every number one it was given, nothing a score can't know, nothing unkind, nothing that could be said of any
  match, the ending kept for the umpire's last call. What fails goes back with what is wrong, twice at most; after that the lines
  that are only not good enough stay, one in four that isn't true may go, and with more than that there is no story.
- **It never passes off one for the other**: where the AI that was to write it can't, the reel isn't made and the page says why.
  With nobody to write it, or Umpire's Own chosen, the telling is the app's own (`src/core/telling.js`): plainer, made from the
  match's facts alone, each page turning from the one before. The lines there were before, true of any match, are gone.
- **What it turned on** (`turnIn` in `src/core/story.js`; "The turning point section also doesn't seem to be working properly":
  it had shown 3 games in a row from 0–0) is the last match point saved, a set won from well behind, or the game that moved the
  match most, by how likely each side was to win before and after it (`src/core/odds.js`), and the page says what it made the score
  and what it would have been.
- **What is being written is said as it happens** (Francisco, 26 December 2026: "add a log message to the loading bar to confirm
  connection established, etc. just so that the user knows things are moving"): the answer is streamed (`src/core/stream.js`), so
  each line under the bar is something that has happened: waiting, heard from, finding the story, planning, which line it is on,
  which were sent back. The bar fills with the lines.
- **No key for Claude** (Francisco, 29 December 2026: "Claude own key is now derelict now as no one would pay extra for the claude
  api. They will either use the copy/paste or the apps own AI"): until then a key of one's own had Claude write it. A key kept in the
  Keychain is erased as the app opens, and what Claude wrote before stays, and is still said to be Claude's.
- **Apple's own model can write it** (Francisco, 27 December 2026, of the key and the copying: "instead of… copy the
  prompt, paste into their own AI… or using Claude API, which seems to be quite expensive"; 1.4.0, on the branch `apple-model`): the
  model Apple runs on its own servers for apps (Private Cloud Compute, iOS 27, on an iPhone with Apple Intelligence; free, up to a
  daily use of each person's own). `modules/umpire/ios/Teller.swift` asks it (`writeWithApple`, `src/core/brief.js`). Where iPhone has
  it, Story's Written By lists it first, until somebody chooses, and Umpire's Own (`src/core/writers.js`); elsewhere there is nobody to
  choose between, and no list. What was already written stays, whoever wrote it.
  **It needs Apple's leave for the account**: the Private Cloud Compute entitlement, asked for by the Account Holder at
  developer.apple.com/contact/request/private-cloud-compute, for members of the App Store Small Business Program. Until it's given no
  build with it can be signed, so none is made; then it's turned on for the App ID, the profile is made again and 1.4.0 is built.
  `.github/workflows/teller.yml` compiles and tries that one file by itself on a Mac with Xcode 27 (`tools/teller/main.swift`).
- **The model on iPhone doesn't write it** (Francisco, 29 December 2026: "Is the smaller AI capable of writing the reels? I don't think
  we tested that, did we?"): tried the same day on open models of its size and larger, given the app's own request for three matches. At 3
  and 4 billion parameters, the size of Apple's on most iPhones, they copied Umpire's own lines back, invented things and got the winner
  wrong. At 12 billion, asked in two steps, the lines were flat, true of any match or false ("The tension was palpable", a score with the
  wrong number of sets, a sunshine nobody had told it of). Umpire's own telling of the same matches was better and true. So a story is
  Apple's larger model's once Apple gives leave, any AI's by copy and paste, or Umpire's own. iPhone Duo's and the 18 Pro's own model is
  larger (20 billion, iOS 27), and can be tried only on one of them: Copy the Prompt, into Shortcuts' Use Model, and the answer back.
- **Any AI can write it** (Francisco, 26 December 2026: "allow the app to copy the prompt you would send to claude api and
  let the user use his own AI, claude or otherwise and paste back the output"): Story has Copy the Prompt and Paste the Answer. What is
  copied is the whole request, as one message with no name in it (`askedPlainly`); the answer is read out of whatever a chat puts
  round it and checked as Apple's is (`readPasted`, `src/core/brief.js`). A story good but for a line is used without it, and Copy What
  to Fix asks for it again. A Claude plan can't be signed in to from an app: Anthropic allows an API key alone, billed apart from it.
- **It ends as The Tennis Broker's reels do** (Francisco, 26 December 2026): the app's name, Apple's App Store badge (`studio/badge.js`,
  path for path as Apple supplies it) and Apple's credit line. The badge says Umpire can be downloaded there, so a reel is for
  sharing once it can be.
- **It stands on a photograph** (Francisco, 27 December 2026: "Lets think about the abstract backgrounds again; but they must be tennis
  related. We can start with stills; like court lines; a racquet on the floor with a ball; a court and floodlights"; of these, "Images
  are perfect, deploy"): eight of a court (`src/core/photographs.js`, `assets/photographs`), chosen under Background on the reel's page,
  or Plain, its own dark ground with a soft light in its colour. The racquet and ball until somebody chooses; the choice is this
  iPhone's. One even layer lies over the whole of each, the same at every point and moment ("It should be a simple layer. So like image,
  layer to blur, and darken a little bit, and then the text"): a little out of focus, its highlights brought down, then the reel's dark, as
  much as its lightest point needs for the smallest words to keep 4.5 to 1 in the colour it is in (`studio/photograph.js`,
  `test/photographs.test.mjs`). It is printed in the colour chosen (the same day: "The background, i would like its colour to follow the
  selected one"): every light and shadow it has, its lights in that colour and its shadows in the deeper one of the same ground, as a
  yellow is mud where it is dark, so lime is a court's green and amber is clay (`inkOf` in `src/core/looks.js`). The small ones to choose
  from are in it too. They were made with Google's picture model (gemini-nano-banana-3) asked for plain photographs, with worn paint,
  scuffs and evening light: a first set made from drawings of ours looked it ("they don't look realistic at all"). Nobody and no brand is in
  them. `npm run photographs` after a change to one: they go in the app as words, so an update brings them as a build does. What moved
  behind a reel before (Court, Rally, Lights, 26 December) is in this repository's history (`studio/motion.js`, at f8f300c).
- **One curve everywhere** (the same day: "The card lines are all straight whilst the reels have curves (the curves are much
  better). Shouldn't it be aligned? One visual language?"): the match's line on its card, the small one beside it in the list and a
  player's from match to match are drawn as the reel's is, with its soft light and the ball at its end (`src/core/chart.js`).
- A song is waited for up to four minutes (`src/patient.js`).
- **A story a listener can follow** (Francisco, 28 December 2026, of a reel of his own match with every section ticked: "I'm not
  convinced. I'm not sure the story is being told correctly but I can be wrong"). He was right. The match was a first set lost 3–6, a
  second won 7–5 from 4–5 down, and a match tie-break led 8–3 and won 10–8, fewer points won than lost. Every figure the reel said
  was true, and nobody hearing it could have said what happened. What was wrong, and what was done:
  - **The turning point was the tie-break's first point.** A deciding tie-break is one game, which takes whoever wins it from
    about evens to the match, so it moved the chance most, and was shown "from where it looked worst": 0–1. The last game is the
    turning point now only where it nearly went the other way, the winner less likely than not there and less likely than at any
    moment before it (2–7 down in it, say). Otherwise the match turned earlier, here at the break point at 5–5 in the second set
    (`turnIn` in `src/core/story.js`).
  - **The comeback was not among the facts.** The writer was told how far behind in points the winners had been, and not when; nor
    how near the losers came, since they never had a match point. It is told both: where each side's lead in points was greatest
    ("last at 4–5 in the second set") and how few points the losers were from the match, and where (`lead`, `near`).
  - **Set by Set gave the ending away.** With the ending kept, a match tie-break was shown as it stood a point from its end, "9–8 ·
    Still going", a minute and a half before the reel reached it. It has no score there now ("To decide it"; "First to 10" where it
    is the whole match); a set is still shown as it stood before its last game (`PAGES.sets` in `src/core/reel.js`).
  - **Lines that only made sense on paper.** The brief asked for a through-line, and got one in fragments: a label and a colon, a
    number with nothing it counted, a line that turned away from its own page. It asks now for the ear: whole plain sentences heard
    once, a number said with what it counts and whose it is, every moment given its place in the match, and a line that is always
    about what its page shows (the rule that a line could "carry the listener on to the next" is gone). Over Your Effort, whose
    figures the writer is never told, it points at them with no number and no guess; the rule against speaking of effort used to
    contradict that page (`rulesFor` in `src/core/brief.js`, `inPages`).
  - **The moments went back in time.** The longest game was always shown before the turning point. It is shown after it where it
    was played after it (`pagesOf`); the lines are asked for, and checked, in the pages' order (`slotsFor`).
  - The app's own telling says where a break point was too ("At five–all in the second set, a break point.").
  A match of that shape, built point by point with invented names, is in the tests (`test/support/shape.mjs`), and
  `node tools/film.mjs --shaped --lines told.json --still pages` draws its pages with a telling given to it, held to the same truth
  check first. What that proves: the turning point, the facts, the pages and what the writer is asked. What it can't: how a model
  writes from the new brief, which is only heard in a reel made on an iPhone.
  The same day he ran the request for that match through an AI of his own, six styles in one answer ("let me give you the output
  from my own AI model for you to assess"). Its `story` was the match exactly, every telling passed the truth check, kept the
  ending and had the right turning point; and the lines still fell short the same way in all six. 25 of 84 were two facts joined
  by a semicolon or a colon; none said when the lead was greatest or how near the losers came, though the `story` above them did;
  the pages of figures were read out two and three figures to a line, joined by "hence" and "thus"; and all six kept inside ten
  words a line by leaving words out ("and {A} just one"). So the brief says so: sentences joined by words, the `story` checked
  against the lines once they are written, a joining word only where it is true, one figure to a page of figures, and the page of
  who was ahead named as the place for how the match went. A semicolon or a colon in a line is asked to be put right, as a stock
  phrase is (`UNHEARD` in `src/core/story.js`), the app's own two opening lines that had one included; and a telling has twelve
  words a line to spend where it had ten (`wordsFor`), so a reel of every section is about ten seconds longer.
  He then put the tightened request to three models ("I'll do both + Chat GPT"), and each answer was held to the same check and
  read against the match. None had a semicolon or a colon left, and all said how near the losers came and who won the longest
  game. Claude Opus 5.6, the model the app asked then, wrote six tellings that were six different stories, each opened and closed on
  one idea, and found two true things in the games it was never told (the longest game gave the winners their first lead in
  either set; each run of three games had one break in it). What the three showed was still wrong, and what was done:
  - **The clock was read out.** Given "began at 13:18", two of the three opened every telling on it ("At thirteen eighteen
    indoors…"). The writer is told the part of the day and never the hour (`factsIn` in `src/core/conditions.js`).
  - **All three changes of lead were put before a moment two of them came after.** The writer was told how often the lead in
    points changed hands and not when. It is told both ("once in the first set, twice in the match tie-break"; `lead.at` in
    `src/core/stats.js`).
  - **Both pairs were named in nearly every line**, up to 23 times in 14 lines. A pair is named where it comes in and where the
    listener could lose track; in between, "they".
  - **A hint gave the ending away.** One telling opened "{B} won more points than {A}. That usually settles it." The brief says a
    hint tells it too. No check catches one.
  - **The check sent back the story itself.** "Three points from victory", said of the pair who lost, was taken for the ending
    given away. How near a side came is not who won (`GIVES`).
  - Live Commentary had an exclamation mark on 10 of its 14 lines; its style asks for two or three at most.
  These last additions have been read by no model yet.

What ElevenLabs makes (the narrator, songs, the players' names) is an extra, with a key of one's own; made through a service of ours
instead, it would need its line in the Privacy Policy. `npm run studio` after a
change in `studio/`. `node tools/film.mjs` films a reel here from an invented match, with any sections, style, colour and photograph.

## The voice

**Every line is one recording, read whole** (Francisco, 27 December 2026: "it should be the full line recorded and not stitched
together, no? From the times we tried this before they never sounded correct"). What names nobody is in iPhone's app from the start, so a
call begins at once and needs no signal: 256 lines (`recordings()` in `src/core/calls.js`), `assets/voice/<id>.wav`, copied into it by
`npm run voice` (which needs ffmpeg). What has a player's name in it is recorded whole for that match, as below.

**The delivery never changes; the words do** (Francisco, 27 December 2026: "The intonation should always be the same that the tennis
broker uses, what should vary, where required is the text"; "scores are always the same, it's the context surrounding it that should vary"):

- One recording of each line, in The Tennis Broker's own delivery, the one its court calls have (`[measured] [calm] [authoritative]
  [slow]`, `HOW` in `src/core/lines.js`), in its male voice alone. Until 1.4.0 a line had up to five takes, each asked for in another mood
  (`[firm]`, `[calm] [unhurried]`…), and they sounded like different speakers.
- The score is worded one way, as an umpire's is. What surrounds it has two or three (`wayOf` in `src/core/match.js`, by the match and
  the game): "Game, Ana." and "Game to Ana."; "Ana to serve." and "Ana serving."; "Change ends.", "Change ends, please." and "Players, change
  ends."; "Time.", "Time, please." and "Time, players."; and so for a set, a tie-break, the start and the end. A warm-up, called once a match,
  has five ways to start and six to end.
- **A game's end is called short where serve was held, and with the names where it was broken** (Francisco, 31 December 2026, after four matches
  with it: "just call the score based on who's going to serve next… every so often you do this, and from time to time you do call the full
  player names"; "I'm happy to be challenged"): "Sam to serve. Three–four." is the next server's name first, as the figures mean nothing until
  it is known whose they are, then the games from that side (`gamesShort` in `src/core/calls.js`, `Calls.swift`). The names, "Game, Sam. Sam
  leads four games to three.", are for a set's first game, a break, the end of a set, and once after three short calls in a row (`quiet` in
  `src/core/score.js` and `Score.swift`, `QUIET`), so that they are never away for long. At 6–4 a set reads 70 words where it read 103. It says who
  serves whether or not Who Serves is on in Settings, and that once. A side with no name typed keeps the names' call; one whose name isn't
  recorded is heard as "Game. Three–four."; and eight games to seven, a pro set's last score but one, is never short, as it has no recording.
  The fifteen scores it needed ("Love–two" to "Five–six") were recorded on 31 December in two passages (224 credits), each beginning and ending on scores
  there already, so that they could be measured against them.
- **A double fault is called as the score it makes** (the same day: "instead of saying fold and then giving the players the new score, I think it
  would be better to just jump into the new score altogether"): "Fault." is for a first fault alone. The Watch's screen still says Double
  fault, under a tap of its own.
- **Read as passages, then parted.** Asked for one at a time, lines as short as "Fifteen–love." came out up to two and a half semitones
  apart, some with a gap inside the score; the sentences within one of The Tennis Broker's own calls stay within about one. So they are read
  as those calls are, about ten to a passage with a long pause between, and parted at the pauses (`src/core/passage.js`). It costs about half as
  much too, the delivery being asked for once a passage. A dash between two numbers is read as a range ("thirty to forty"), so it is
  asked for as a space. Each was listened back to by a speech recogniser and measured before it was kept. They were made on The Tennis
  Broker's server, by a function put there for them and removed the same day; how a warm-up starts is that app's own recordings, brought to
  the level of these.
- **Nothing is ever said in another voice.** A line that isn't there is left unsaid, and one with a name is said without it until it is
  ("Advantage, server.").
- **Names** are recorded from iPhone with an ElevenLabs key of one's own (the key is kept in the Keychain), whole lines at a time and ahead
  of when they are wanted (`src/names.js`, `src/core/ahead.js`): the first game's for whoever is chosen to play, then whatever the next game can
  bring, as each point is played. One game ahead was always enough (400 matches played by a script). A line is kept for good, so a player's
  first match asks for the most, some 50 lines and 1,000 credits, and a tenth some 17 lines and 340 (the same script). Its last step says what
  stopped one; with no key, the score is called without names. A name can be heard, and recorded again, in Settings › Players' Names.
  In doubles that is each player's own name, for who serves, and the pair's together ("Ana and Ben"), for the score.

## Trying it

- `npm test` runs the rules, the calls, the layouts, the link, the numbers, every kind of reel, the narrator's recording, the songs and, where there is a Swift compiler, the Watch's own rules
  (`SWIFTC=<path>` names one).
- `node tools/preview.mjs` photographs every iPhone page at six shapes in a browser, and says what doesn't fit.
- `npm run walk` goes through the app in a browser as somebody would, with an Apple Watch played by the script: a match ended
  on either, left, taken back or never begun, and the way out of every page.
- Actions › iPhone simulator builds both apps on a Mac, photographs every page of each, and has the Watch play and call a
  match by itself; with `only` watch and `pages`, only those pages of the Watch, in about ten minutes; with `only` touch, the
  Watch app is touched as a finger touches it (`tools/watch-touch`, an XCUITest put into the project for the run): taps, holds,
  holds that drift, a finger that slides off, Undo, swipes to the page below and back, and that page visited five times
  over, each of which has to come to what it should on the screen and in the app's own log. With `only` iphone and `touch` among the
  `pages`, New Match's Rules are touched the same way (`tools/phone-touch`): a switch, a key held down, and what opens under a row. When GitHub has no
  Mac free a run ends as cancelled after 15 minutes with nothing done: ask again. The simulators don't join the two apps, so the link between Watch and iPhone shows only on real ones.
  Which Mac matters (`mac`): `macos-latest` has Xcode 26 and watchOS 26.5, and `xcode-27` has what TestFlight's build is made with, watchOS 27 and
  an iPhone Duo (`device=^iPhone Duo$`; its closed screen is the picture named `-display-1`, its open one `-display-3`, which is
  black: the simulator starts folded, and nothing in Xcode 27.3's own tools unfolds it, looked for on 30 December 2026, so the open screen is seen
  only on Francisco's own). A change is looked at on `xcode-27`.
  Their shell is an old bash: a `case … )` inside `$( )` stops it.

## Before a build for TestFlight

- **Signing** (done on 25 December 2026): HealthKit is on for the Watch app's App ID
  (`com.franciscogozalo.lineumpire.watchkitapp`), and EAS holds an App Store profile for each app, the Watch's with
  HealthKit in it. Turning a capability on or off makes the App ID's profiles invalid: they are made again on their own,
  with no build queued, by `EXPO_NO_CAPABILITY_SYNC=1 npx eas-cli credentials:configure-build -p ios -e production` in a
  terminal that can answer (yes to each question). A build is then
  `EXPO_NO_CAPABILITY_SYNC=1 npx eas-cli build --platform ios --profile production --non-interactive --auto-submit`.
- **Without one of Expo's builds**, once the month's are spent (29 December 2026; Expo's own help offers building it oneself): GitHub's Mac
  makes the app, unsigned (`.github/workflows/testflight.yml`, started by `git push origin <commit>:testflight`, on the `xcode-27` Mac, which
  has the Xcode Expo's have; `macos-latest` has 26 and would leave out what iPhone Duo and Apple's model need). This repository is public, so
  no key is put in it or on that Mac. It is then signed where the keys are: `tools/testflight-keys.mjs` takes them from Expo into a private
  folder, and `tools/testflight.py` gives every part its build number and the update channel, signs it with
  [rcodesign](https://github.com/indygreg/apple-platform-rs) (0.29.0), holds it to the last build Expo made (each part there, with the same
  permissions, team, flags and seals) and packs it. Then `npx eas-cli submit --platform ios --profile production --path <the ipa>
  --non-interactive`, the keys' folder deleted, and Expo told the number, so that its own next build comes after it.
  Rehearsed on 1.5.0 (17)'s own contents: the same as Expo's in all but the size of the blocks it is hashed by (4 KB, where Xcode now takes 16).
- **The button on the Watch's face** is an app of its own to Apple (`com.franciscogozalo.lineumpire.watchkitapp.face`, made on 26
  December 2026), with a profile of its own, and no capability. `targets/watch-face/Info.plist` holds its version, as the Watch's
  does, but EAS gives both the build's own.
- **WeatherKit** has to be turned on for the iPhone app's App ID (`com.franciscogozalo.lineumpire`) by hand, on Apple's developer
  site, under Capabilities and under App Services: App Store Connect's API can't (tried on 26 December 2026: it lists it, and
  refuses it as a value). Then the profile is made again, as above. With the entitlement in `app.json` and no WeatherKit there a
  build fails to sign; with App Services alone off it builds, and Apple refuses every question.
- **1.0.0 (4)**, the first build of Umpire, was made from 6674555 and sent to TestFlight on 25 December 2026 (Francisco:
  "Yes. Do it all including changes to capture activity"). The App Store's record is still called Line Umpire.
- **1.0.0 (5)**, made from 374fccb and in TestFlight the same day (Francisco: "Make both fixes, then send the build to
  TestFlight"): the Watch as a scoreboard, Fault and Let, the double pinch, who serves by name, a timed change of ends,
  Sudden-Death Deuce, Player by Player and the players' pages, and every recording with a delivery. A name too long for
  its row takes room from the points, on both sides alike (`Row.isLong` in `CourtView.swift`).
- 1.0.0 (4) and (5) take updates made from 5051b6e and before. After it the version is 1.1.0, as the iPhone's native side and
  the Watch changed, so no update made since reaches them. HealthKit is on for the iPhone app's own App ID too since that
  evening (`com.franciscogozalo.lineumpire`), and its profile made again, as the Watch's was.
- **1.1.0 (7)**, made from 6ccdd14 and in TestFlight on 25 December 2026 (Francisco: "New UI/UX across everything. Build and
  deploy", then "Send to testflight, for live proofing"): the new design on iPhone, iPhone Duo and Apple Watch, and Who's
  Playing? with its list of players. There is no 6: its number was taken by a start that stopped before a build was made,
  as the App Store Connect key in the environment (`EXPO_ASC_KEY_P8`) has no BEGIN and END lines, which the file
  `EXPO_ASC_API_KEY_PATH` names has to have. Updates for it are made from here on, while the native side stays the same.
- **1.2.0 (8)** is in TestFlight since 26 December 2026, made from 9afb2ec, with The Tennis Broker's side live since the evening
  before: a passkey sheet, an associated domain (`webcredentials:the-tennis-broker.netlify.app`) and the Watch's heart rate and
  calories. Changes in JavaScript alone can follow as updates made from the head of this branch; 1.1.0 (7) gets no more.
  Its first update, the same day (12109127, from 8decdcf): the reel watched with its sound, its colours, the six styles and the
  songs. No line has been recorded in the new styles yet, nor a song composed.
  Then d7844207 (from 8fb6971): Claude builds the story first, and what it is at is said as it happens. Then cce4bf6d (from
  61109d7): one curve everywhere, and the reel's ending. Then d574cc6e (from 067f9a4): what moves behind the
  reel, a story from any AI, and Pride set aside. A story costs its key's account, not a Claude plan: about 2,500 tokens
  asked and, thinking included, a few thousand written.
- What only a real iPhone and Apple Watch can show: that the passkey sheet offers The Tennis Broker's, and signs in; the heart
  rate and calories under the court while a match is played, and on its result; that the score on the Watch appears on the scoreboard, and a finished
  match among iPhone's; that Start on iPhone opens Umpire on the Watch and begins the match there, with the Watch asleep, open,
  and out of reach; that a player added on either is on both; that Health's question is asked once, on iPhone, for both; that
  the score goes on with the wrist down; how soon after the tap a
  call starts from iPhone, and through a Bluetooth speaker; that a story pasted from any AI is one; that a reel is filmed with its sound, its narrator recorded whole and
  not whispered, and played on its page with the ring switch on silent; a song
  composed with a real key; Health's question at the
  first match, the workout in Fitness and what the Watch measured on the match's page; whether a
  row and Fault are easy to hit between points; and the double pinch, which no simulator can make.
- What was sent to 1.2.0 (8) as updates on 26 December 2026: the reel's styles, colours and songs (12109127), its story and the
  log (d7844207), the moving backgrounds and the story from any AI (d574cc6e), and, from ded514f, the tennis backgrounds with
  the faults, serving under pressure and by set, and head to head (48991d32).
- **1.2.0 (9)**, made from 84d2813 the same day (Francisco: "Do 1 to 7"): on the Watch, a half held for an ace or a winner, and the
  heart rate at each point. The iPhone's native side is as in 8, so an update from the head of this branch reaches both;
  on 8 nothing is recorded of aces, winners or the heart rate by point, and the pages leave them out. The match with halves
  held that the Watch plays by itself on GitHub's Mac (`-umpirePlay a1wba0ab`) is held to its log there; a finger holding
  a real one is still to be tried.
- What was sent to 1.2.0 (8) and (9) as updates after it, the same day: the round play and stop buttons, Check for Updates and
  the turning point (9fe7295c, from f863eb3); then, from c21ede1, End Match on iPhone, no match held on to after it is over, a way
  on from every page, and the reel without anything moving behind it (68c674b1). On both, a match really being played on the
  Watch comes back on iPhone with its next point, as only the next build's Watch ends one that was ended on iPhone.
- **1.2.0 (10)**, made from d2b6008 the same evening (Francisco: "Yes"): the Watch ends a match that was ended on iPhone, at once or
  the next time it opens, says how things stand each time it opens, and lets one left for three hours make way for one set up on
  iPhone. The iPhone's native side is as in 8 and 9, so an update from the head of this branch reaches all three. The two halves
  are each tested here, never joined: ending a match on iPhone with the Watch's app open, and closed, is still to be tried on real ones.

- What was sent to 8, 9 and 10 as an update after it, the same day (9bd547ac, from c0b4da3): the silver coin toss, drawn, and the
  time of day and the length of the match in the reel and its story. Those builds hold neither the coin's sounds nor the toss's
  lines, nor WeatherKit, so there the toss is silent and the reel never asks where a match was played.
- **1.2.0 (11)**, made from c0b4da3 the same evening (Francisco: "Yes. Add fx sound and audio that announces the winner. Variations
  so it doesn't become repetitive"; "add the weather as part of the reel"): the coin heard, whoever won the toss named by the
  umpire, the Watch's own toss in silver, and Apple Weather in the reel, one small line with Apple's logo ("Apple weather requires
  the apple logo. The weather should be more minimal like on the tennis broker app"). WeatherKit was ticked by Francisco under both,
  and the profile made again with it. To be tried on real ones: the toss heard, the Watch's toss called by iPhone, and the weather
  itself, which only a real build can ask Apple for.
- What was sent to 8 to 11 as an update after it, the same evening (6655470a, from 6808e7e): whoever is playing recorded by itself, so
  the toss names whoever won it. To be heard on a real one with real names.
- **1.3.0 (12)**, made from c12dd60 on 27 December 2026 (Francisco: "Do 1 to 6 as a single new release now. Work it all. 1 is
  critical"): calls with iPhone locked, the result as a picture, the shorter lengths, a line to set the speaker by, the warm-up and the
  button for the Watch's face, with Connect a Speaker. On the simulator, which pauses a silent app as iPhone does, a match opened
  here was called throughout behind another app and the lock, and one nobody had opened never was (run 52035893036). To be tried on
  real ones: a locked iPhone beside a Bluetooth speaker with the Watch scoring, two matches running, and the button on a face. It is
  a runtime of its own: an update made for 1.2.0 doesn't reach it, nor one from here the builds before it.
- **1.3.1 (13)**, made from 102aada on 27 December 2026 (Francisco: "Do 1.3.1 now and send to phone"): the shorter matches called in
  full, whose recordings only a build can carry. A runtime of its own again, so that an update from here never reaches 1.3.0 (12),
  which hasn't them and would leave those calls unsaid; one for 1.3.0 is made from 4d766d1. To be tried on real ones: a match in short
  sets and a pro set heard to its end, and all that 1.3.0 asks.
  Updated once: a12b84c6 (from badc2c2, 27 December 2026; Francisco: "Images are perfect, deploy"), the reel on a photograph of a
  court. On the simulator two reels over a photograph and two on the plain ground were each filmed whole, 40 seconds with sound
  (run 52092904061); one made on a held-up Mac before that had come out 2 seconds long, and the app said so. To be tried on a real
  iPhone: a reel made over a photograph, and how smooth it is.
- **1.3.1 (14)**, made from 7f32a1e on 27 December 2026 (Francisco: "Quick fix required. The double pinch action for calling fault"): a fault
  is called only once it can't be a let any more, and the photographs are in it. The same runtime as 1.3.1 (13), so an update from
  here reaches both; the fault's fix is the Watch's own, and only this build has it. To be tried on a real Watch: a double pinch, and another
  within four seconds, with Faults on in iPhone's Settings.

- **Every page read again before 1.4.0** (Francisco, 27 December 2026: "Do a final assessment on the UX/UI. Everything needs purpose…
  Texts, explanations must be like apples's own language"). What it set for what comes: a result says the winner's games first, your side in
  its colour whichever it is; a figure is counted one way wherever it is said (a winner is never an ace too); a button that can't be used is
  whole glass with faint words, never see-through; an explanation is one or two whole sentences that say what a thing does ("Raise the arm
  you wear Apple Watch on sharply from your side, and hold it straight up until you feel a tap."), the same on Apple Watch and iPhone; and a figure whose
  name needs explaining gets a better name first ("Won at Deuce or 30–All" was "Won When Level", with a note under it).
- **1.4.0**, everything but the languages in one build (Francisco: "Do it all first so single tea flight consumption"), with what 1.3.1 (15) was
  to have, which was never sent by itself: Fault and Let as two buttons, Raised Arm as an option, a player's name edited, and the reel's photograph in
  the colour chosen. A runtime of its own. The Lock Screen's score is an app of its own to Apple (`com.franciscogozalo.lineumpire.live`, made on 27
  December 2026), and iCloud is on for the iPhone app's App ID since the same day, both by App Store Connect's API; the profiles were made again.
  To be tried on real ones: a match followed on the Lock Screen and from its link; Set Score and Court Time on the Watch; the words Apple's model
  writes; a passkey made at the new address; and another iPhone finding the matches in iCloud. Built as **1.4.0 (15)** on 27 December 2026
  (EAS build `f165750a-b788-429a-80f4-d34eee4f4c46`, from `claude/umpire` 40f64cc) and in TestFlight at 22:52 UTC, with its notes; the 13th
  of December's 15 iPhone builds. JavaScript changes after it go as updates from `claude/umpire` (runtime 1.4.0), on Francisco's word.
- **1.5.0**, the build for his last pass before the App Store (Francisco, 27 December 2026: "Fix everything you can, review, see missing
  features you would want to add… Best practice and polishing"; "App must be ready for full distribution then after i do i final pass on
  testflight"). What it has that 1.4.0 (15) hasn't, each in its own entry: a whole name kept and a short one read and heard, on Apple Watch too;
  Share as one button for a reel, a picture or a report, a picture as a Sticker, a Post or a Story; a composed song scored to its reel; the rally
  paced like tennis (taken out again by the seventh update); Save to Photos from the share sheet (its own line in the app's settings, or iOS closes the app when it's chosen); long
  names whole in every row, pairs on two lines; the home page's title clear of its buttons at Larger Text; and a match's summary asked of
  Apple's larger model first, in a build that has Apple's leave, which this one hasn't. A runtime of its own, so 1.4.0 (15) gets none of it.
  Checked here: 261 tests with the Watch's Swift twin, 35 walks, every page photographed at the six shapes, light, dark and at Larger Text,
  the Watch's pages on a Mac (run 52193120493) and Apple's model's Swift under Xcode 27 (run 52196538511). Built as **1.5.0 (16)** on
  28 December 2026 (EAS build `9392278d-c2d9-4ade-85d9-c49231aeb7e0`, from `claude/umpire` 4892464, after the iPhone app built on a Mac
  too, run 52197229461) and in TestFlight at 01:09 UTC, with its notes; the 14th of December's 15 iPhone builds. It is the build chosen
  for the App Store's version, which is 1.5.0 as the build is. JavaScript changes after it go as updates from `claude/umpire` (runtime
  1.5.0), on Francisco's word.
- **The first update to 1.5.0 (16)**, sent on 28 December 2026 at 07:00 UTC (update group `87a77ba3-f98a-43d8-8204-bb78c029472a`,
  from `claude/umpire` 6237a02; JavaScript only), under Francisco's "Fix everything you can, review, see missing features you would
  want to add (you have authorisation to do it)" and "App must be ready for full distribution":
  - **Say It As.** Players' Names: play a name, and under it, beside Record Again, Say It As takes the name typed the way it sounds
    ("Shiv-awn" for Siobhan) and records it again that way, with the person's own ElevenLabs credits, as The Tennis Broker has for its
    players. Kept on this iPhone (`sayings` in the app's own file; `core/groups.js` `withSaying`, `saidAs`; `names.js` `sayAs`). A
    recording is still known by the name as written, so nothing else changes; the pairs that name is in are recorded anew as they are
    next wanted; a name from a group of The Tennis Broker's keeps the group's own Say It As until one is typed here. Brackets are taken
    out of what is typed (they would be read as directions to the voice), and it is 40 letters at most. Not heard against the real
    ElevenLabs here: a walk plays it against a stand-in.
  - **Is Apple's model working?** (Francisco: "How can I tell if the apple ai model ia working?") Settings has A Match's Summary:
    Apple Intelligence, Ready, Getting Ready or Not Available, asked again each time the app comes back (`summary.js` `writesState`). A
    summary Apple's model wrote already says so under it.
  - **The Health app is named** where App Review looks for it (guideline 2.5.1): under From Apple Watch on a match's page ("Apple Watch
    saves the match to Health as a tennis workout.") and in the App Store description, which is on the App Store's page.
  - **What ElevenLabs is sent**, in full, on its Connect page: the names, a reel's words and a description of its music. (Claude's page, and
    what it was sent, went with its key in the sixteenth update.)
  - **A long name is whole in a picture and a reel.** A text is measured at the size it is drawn at (`studio/draw.js` `fits`): large type
    is set tighter than small, so a size worked out from the width at another size ran past its room just under 48 points, and the name
    was cut for it. One long name shared in full stands on two lines, as a pair does, and where one side does the other does too. Found
    on the Mac's photographs of the long-name pages on real iOS (run 52197229461), which were otherwise as they should be.
  Checked: 262 tests with the Watch's Swift twin, 36 walks, the changed pages at the six shapes, and the pictures with long names and
  with ordinary ones, which are drawn as before. The timed tests (`test/umpire.test.mjs`) fail when an export runs beside them: they
  are run alone.

- **1.5.0 (17)**, built on 28 December 2026 on Francisco's "Do all that's needed" (EAS build `ed13c828-3982-4116-ad10-cf4f6fd3e599`,
  from `claude/umpire` 616dcbb) and in TestFlight at 19:14 UTC, with its notes: Raised Arm among a match's rules on iPhone and on the
  page under the court on the Watch, told by how the arm moves; the Watch's halves read by one gesture each, so a hold is an ace or a
  winner every time and the page below swipes back; Undo re-placed; the Watch's own words. Checked on a Mac before it was built: the
  Watch's pages photographed (run 52359613795) and a finger's taps, holds and swipes played on the largest and the smallest Watch
  (run 52362327432). The 15th of December's 15 iPhone builds: the next is from 1 January. The same runtime as 1.5.0 (16), so an update
  from `claude/umpire` reaches both.
- **The third update to 1.5.0**, sent on 28 December 2026 at 19:26 UTC to builds 16 and 17 (update group
  `55132e33-f3a6-45d8-879e-24e73e01c882`, from `claude/umpire` 084dbd8; JavaScript only): Home, Players and History as three places,
  New Match as a lime disc among Home's actions, Players with Add Player among its own, and a page that no longer fades in where
  iPhone draws Liquid Glass (How it looks). Checked here: 330 tests with the Watch's Swift twin, 37 walks, the changed pages at the six
  shapes in light, dark and at Larger Text. Sent before a Mac had photographed it on real iOS: GitHub's Macs were hours behind that
  day, and what an update carries is checked in a browser here; the photographs follow it. The App Store's draft screenshots and the
  website's pictures still show Matches as it was, and are made again once Francisco has seen the new pages on his own iPhone.
- **1.5.0 (21)**, in TestFlight on 30 December 2026 at 21:32 UTC with its notes, made as (18) to (20) were (the app archived by GitHub's
  Mac from f49196b, run 52839072056, and signed here), on Francisco's "Yes; 2, 3… 8": a match tie-break agreed at the net at one set all, an
  ending called for every match, "Final set.", and a match left waiting no longer counted as play (each above). Two independent reviews went
  through it before it was made, each checked by somebody trying to prove it wrong, and what they found is in it: a match of three full sets with
  a score put right couldn't be opened on iPhone; Undo after two Set Scores took back both; Edit Match threw away points it had seen, for good, on
  a match stopped early and on a match tie-break put right by a point; a match over where iPhone has no signal lost its link; and figures and
  sentences that spoke of points nobody saw. The same runtime as (16) to (20), but its JavaScript asks for recordings and a Watch the builds before
  it don't have, so on them a few calls go unsaid once an update brings it (the eighteenth, below). Checked here: 489 tests and the Watch's 85, 56 walks. Left as they were, each to look at
  again only if somebody meets it: who serves after an earlier set is put right by hand, at what score a turning point is told in a
  match with games put in, and who serves not said once in a player's own voice after Set Score on the Watch. Not tried by anyone: a real change
  of ends at one set all.
- **1.5.0 (20)**, in TestFlight on 30 December 2026 at 12:15 UTC with its notes, made as (18) and (19) were (the app archived by GitHub's Mac
  from 698b8c4, run 52745282135, and signed here), on Francisco's "Yes" to recording its lines and sending it: a warm-up as long as they
  like, called as it starts and once it is over, made longer or shorter as it runs, with when it ends (above); and what has to come at its
  time on the Watch coming then, Court Time's calls among it (above). The six lines a warm-up ends with were recorded that morning by a one-off
  on The Tennis Broker's server (TTB PRs #143 and #144; 605 ElevenLabs credits, two of the six taken twice); those it starts with are The
  Tennis Broker's own. The same runtime as (16) to (19), so an update reaches the five. Checked here: 462 tests and the Watch's 85, 52 walks,
  the pages at the six shapes in light, dark and at Larger Text, and three reviews, which found among others a time that stood still on the
  Watch after a minute was added as it began, and a match iPhone kept silent about when the one before it had been ended in its warm-up (above).
  On real iOS: a warm-up's length touched and held by a finger (run 52724758885), and its card on iPhone Duo, − and + in one place at any
  length (run 52741289205). On the largest and the smallest Watch: its page and the question before it is ended, on watchOS 26.5 (run
  52740830425) and 27 (run 52747488871); and touched there by a finger (`testWarmUp`, run 52749002467), + and − moving its end by a minute
  each, the question asked, let be and answered, and two quick taps on End Warm-Up leaving it open. Not tried by anyone: a real pair of
  iPhone and Apple Watch, where a tap on one shows on the other and iPhone makes the call.
- **1.5.0 (19)**, in TestFlight on 30 December 2026 at 02:40 UTC with its notes, made as (18) was, without one of Expo's builds (the app
  archived by GitHub's Mac from 6a99fec, run 52660682889, and signed here), on Francisco's "Finish everything. You have full powers and
  permissions" and "On the watch add practice for the let and also the fault like you have for the wrist": Practise Raised Arm and Practise
  Double Tap (All three can be practised without a match, above); the Watch's own toss, its coin to the top of the screen and down by who won
  it, as on iPhone since the sixteenth update; no white bar beside a page over the match; and on iPhone a doubles summary that says by name
  whose double faults they were. The same runtime as (16), (17) and (18), so an update reaches the four. Checked here: 456 tests and the
  Watch's 58, 48 walks. On GitHub's Mac, on the largest and the smallest Watch: every page the match or Options opens (run 52657333002), and
  the page of Double Tap as it is in the build (run 52660680839). Not tried by anyone: a real arm and a real Double Tap on the two pages, the workout they
  keep with the wrist down, and the toss on a real Watch.
- **1.5.0 (18)**, in TestFlight on 29 December 2026 at 21:51 UTC with its notes, the first made without one of Expo's builds (above; the
  app archived by GitHub's Mac from 555d2cb, run 52609440775, and signed here), on Francisco's "Do everything yourself": "Tennis Umpire" under
  the icon; the double pinch a let while Raised Arm is on; Double Twist for an ace, with Practise and its readings; Receiving Side asked once a set
  in doubles; the heart's line kept all through a match. The same runtime as 1.5.0 (16) and (17), so an update reaches the three.
- **The thirty-sixth update to 1.5.0**, sent on 2 January 2027 at 08:50 UTC to builds 16 to 28 (update group
  `d547eac4-8ad2-4026-93df-7e2cc0ffda8d`, from `claude/umpire` 5535ddb; JavaScript only), on Francisco's yes: the reel, its last page, the match's
  picture and its sticker carry the app's own lime icon, as a shared patch does; and the light line round a patch's video before it's made has gone
  (the frame's edge took a point of the picture's room all round, so the photograph beneath showed: the frame now has room of its own for it).
  Checked here: 579 tests and the Watch's 95, and 73 walks, a third at a time. On GitHub's Macs, the page's four edges read pixel by pixel on iOS 27
  (run 53272100214) before it went, and on iOS 26 (run 53272100184) as it did.
- **The thirty-fifth update to 1.5.0**, sent on 2 January 2027 at 00:47 UTC to builds 16 to 28 (update group
  `6f1aa5ca-e82d-4e63-b15d-6db2acab1c40`, from `claude/umpire` 9a5d75e; JavaScript only), on Francisco's "Do everything, publish everything": a
  patch shared close, in its own place on the bag, with its story; Share Bag; both as a picture or a five-second video with the ball, the umpire's
  call and, if wanted, music; the app's icon in place of the white line mark; and the reel's music in six genres of six styles. Checked here: 579
  tests and the Watch's 95, and 73 walks, a third at a time. On GitHub's Macs, before it went, both videos made with their voice and every share
  page, on iOS 26 (run 53221534483) and iOS 27 (run 53221488487): each 5.2 seconds long, the call heard whole. The website says so in three
  languages (deploy 6b38496b, two minutes later), its live files the build's. No composed style has been heard: that needs an ElevenLabs key.
- **1.5.0 (28)**, in TestFlight on 1 January 2027 at 22:29 UTC with its notes (archived by GitHub's Mac from ef5e758, run 53207780473, and signed
  here), on Francisco's "Yes, build it, send the update and make build 28": Pride in the app itself. Nothing on Apple Watch is new in it. Attached to
  the App Store's draft in place of (27), not submitted.
- **The thirty-fourth update to 1.5.0**, sent on 1 January 2027 at 22:15 UTC to builds 16 to 27 (update group
  `647d0129-5795-4cb7-8463-a184bbf3a9a4`, from `claude/umpire` ef5e758; JavaScript only): Pride, the patch given to everybody (above). Checked here:
  573 tests and the Watch's 95, and 70 walks, a third at a time. On GitHub's Mac, after it went, the three taps and the sewing on iOS 26 (run
  53207809612), each as it should be.
- **1.5.0 (27)**, in TestFlight on 1 January 2027 at 20:54 UTC with its notes (archived by GitHub's Mac from 4908f1b, run 53196612777, and signed
  here), on Francisco's "Yes, make the final build": the first screen in the app itself, so that a new iPhone opens on it. Nothing on Apple Watch is
  new in it. Attached to the App Store's draft, not submitted. The same evening his recording of the weather (Venue, the Apple Weather mark, Apple's
  page of sources) went on the draft for App Review, as `appStoreReviewAttachments` takes it; App Privacy's answers can only be given on the
  website, signed in: App Store Connect's API has nothing of them (asked again that day).
- **The thirty-third update to 1.5.0**, sent on 1 January 2027 at 20:09 UTC to builds 16 to 26 (update group
  `4908fc5e-d620-4421-8bb3-ce0b19d05363`, from `claude/umpire` 4908f1b; JavaScript only): the first screen's photograph whole and softly out of focus,
  the words straight on it (above). Checked here: 572 tests and the Watch's 95, and 68 walks, a third at a time. On GitHub's Mac a first opening was
  touched through on iOS 27 (run 53196515761), every touch as it should be and every page looked at.
- **The thirty-second update to 1.5.0**, sent on 1 January 2027 at 19:53 UTC to builds 16 to 26 (update group
  `4984e702-e885-4b04-9565-de2468100bc0`, from `claude/umpire` a8880fb; JavaScript only): Francisco's own two photographs, a dark frosted panel (gone
  again with the next one), and Settings' Your Account the same screen and steps as the first opening.
- **The thirty-first update to 1.5.0**, sent on 1 January 2027 at 17:55 UTC to builds 16 to 26 (update group
  `3b5a92a7-62e9-4483-af32-5d2f442a1ed3`, from `claude/umpire` bb4b75d; JavaScript only): the app opens on making an account, in three steps, or on
  Sign In or Not Now (above). Checked here: 569 tests and the Watch's 95, and 68 walks, a third at a time. On GitHub's Macs a first opening was
  touched through on iOS 26 and iOS 27 (runs 53172153401 and 53172476558): the first screen with nothing of the app behind it, no
  going on without a name, Continue clear of the keyboard, the Terms, the passkey for the name typed, back to it as it was left, Not Now to Home, and
  opened again, not asked again. No account is made there: a simulator has no passkey to keep. Help and App Review's notes went with it. Whoever is
  signed in sees it only by signing out; build 26 has it once it has opened twice, so the next build is to have it in the app itself.
  A new iPhone's keyboard has a tip over it with a Continue of its own, as narrow as its word: the touch reads that one first.
- **The thirtieth update to 1.5.0**, sent on 1 January 2027 at 13:29 UTC to builds 16 to 26 (update group
  `2cd16c2e-877d-467f-8b7d-98c32f895a83`, from `claude/umpire` a21e215; JavaScript only): the tennis bag there at once, small and soft, until its
  photograph is ready (above). Checked here: 565 tests and the Watch's 95, and 65 walks; on GitHub's Mac a new patch sewn on, filmed from the soft bag
  to its name (run 53140309705), and a story, a post and Achievements (run 53142576948). Build 26 has it only once it has opened twice: the next
  build is to have it in the app itself.
  The walks are run one half after the other (`--part 1/2`, then `2/2`): both at once are more than four processors can draw, and a few taps, never the
  same ones, then wait over four seconds for the browser's next frame (`--why` gives Playwright's own reason).
- **1.5.0 (26)**, in TestFlight on 1 January 2027 at 12:36 UTC with its notes (archived by GitHub's Mac from cf5fd0d, run 53137725605, and signed
  here), for the App Store's draft to have the day's changes in the app itself: nothing on Apple Watch is new in it. Attached to the draft, not submitted.
- **The twenty-ninth update to 1.5.0**, sent on 1 January 2027 at 12:26 UTC to builds 16 to 25 (update group
  `5d193648-949b-43db-a6e5-7611728ae7d9`, from `claude/umpire` cf5fd0d; JavaScript only; Francisco: "shouldn't the post or story explain what the
  patch means?"): a shared patch says what it is for, and a new patch's bag is there before its stitches are worked out (both above). Checked
  here: 564 tests and the Watch's 95, and 65 walks, nine of them only once each was walked by itself, the machine being too busy. On GitHub's Mac
  a match archived and put back by a real touch on iOS (run 53135804387).
- **1.5.0 (25)**, in TestFlight on 1 January 2027 at 12:01 UTC with its notes (archived by GitHub's Mac from ebc74ef, run 53133141457, and signed
  here), on Francisco's "Send everything to TestFlight": New Match on Apple Watch with you in your seat, the name sent by iPhone; and Raised Arm
  ignored while you serve (both above). Achievements is in it; the twenty-eighth update reaches it as it opens. Checked here: the Watch's 95 tests; on
  GitHub's Mac, on the largest and the smallest Watch, New Match and Options (run 53133139680). Not tried by anyone: a real serve with the arm on.
  Attached to the App Store's draft, not submitted.
- **The twenty-eighth update to 1.5.0**, sent on 1 January 2027 at 11:58 UTC to builds 16 to 24 (update group
  `a6bba5a7-a8e2-4bb4-819e-ed2755bf9983`, from `claude/umpire` d1bcc52; JavaScript only; Francisco: "I saw no way to remove/delete a season I
  previously created nor a way to archive individual matches"): Delete Season, and a match archived with a swipe to the right (both above).
  Checked here: 563 tests and the Watch's 95, and 65 walks, the swipes by a real touch in the browser. Not seen on real iOS before it went.
- **The twenty-seventh update to 1.5.0**, sent on 1 January 2027 at 11:44 UTC to builds 16 to 24 (update group
  `db47efe7-83f6-4de4-bf23-df914361c637`, from `claude/umpire` 38a65ef; JavaScript only; Francisco: "Yes, build Achievements and send the
  update", then "Send everything to TestFlight"): Achievements with its nineteen patches, New Match with you in your seat, and a reel's date clear of
  the app's name (all above). Checked here: 554 tests and the Watch's 95, and 64 walks. On GitHub's Mac (run 53130547179) the bag, its colours, the
  patches and both shared pictures as iOS draws them; the sticker, seen empty there while it was being sewn, has the patch under it until it is done.
- **The twenty-sixth update to 1.5.0**, sent on 1 January 2027 at 09:58 UTC to builds 16 to 24 (update group
  `c7d507a5-cf03-4253-8638-540dbd31f8ad`, from `claude/umpire` fc13580; JavaScript only; Francisco: "Allow the user to "archive" matches or
  close/start a season so previous figures don't impact current statistics" and "The coach notes, on the .pdf report should all be AI"): seasons,
  and Coach's Notes written whole by Apple Intelligence (both above). Checked here: 531 tests and the Watch's 89, the website's 42, and 63 walks,
  two of them only once each was walked by itself, the machine being too busy with both halves at once. Not seen by anyone: Apple's own model
  at the notes, and a print of them by real iOS.
- **The twenty-fifth update to 1.5.0**, sent on 31 December 2026 at 22:41 UTC to builds 16 to 24 (update group
  `be074f48-b1aa-4dab-a424-cb0bd8672e8f`, from `claude/umpire` 5a9a0b9; JavaScript only; Francisco: "I'm at the trends section, shouldn't it use
  AI?"): Trends opens on what it all comes to, every figure there is asked of Apple Intelligence from the second match, one slip no longer loses
  the rest of an answer, and Settings keeps the latest answers to copy (all above). Checked here: 518 tests and the Watch's 89, 61 walks, two of
  them for this, and the page at the six shapes, in light and dark and at the largest words. Tried on the two open models at five matches
  played: 16 answers asked for, 14 used as they came or once put right, one kept but for its wrong sentence, and one that said the time
  between points "remains steady" with nothing before it, which is refused now. Apple's own model is still only to be seen on an iPhone.
- **The twenty-fourth update to 1.5.0**, sent on 31 December 2026 at 20:59 UTC to builds 16 to 24 (update group
  `20cad05f-9b5a-4127-a3ad-16628420f356`, from `claude/umpire` e31b2b7; JavaScript only): a match tie-break's score on one line in Every game,
  which real iOS had broken in two (run 53032002510), as only a real print showed.
- **The twenty-third update to 1.5.0**, sent on 31 December 2026 at 20:32 UTC to builds 16 to 24 (update group
  `7a22eaf4-ef83-4968-a28b-14f0046c87d0`, from `claude/umpire` 8550e85; JavaScript only; Francisco: "White Border, build it and send the update"):
  the cover of both reports (above). Checked here: 513 tests and the Watch's 89, 60 walks, 36 covers laid out for every kind of match and name,
  Share's pages at the six shapes in light and dark, and both reports printed by Chromium; and by real iOS, one match's, as it is shown (run 53033902015).
  The website's sample cover, made again to match, went live that evening on his "Yes, update the website with the new cover" (deploy 6b36c1ba).
- **The twenty-second update to 1.5.0**, sent on 31 December 2026 at 20:22 UTC to builds 16 to 24 (update group
  `3f5f2119-4621-4ce5-8954-7c3d2257345b`, from `claude/umpire` bcfb50d; JavaScript only; Francisco: "Build for both, turn it on"): Coach's Notes
  at the end of both reports, a report's pages in its cover's colour, and its words by Apple's larger model once a build may ask it (all above).
  Checked here: 512 tests and the Watch's 89, 60 walks, one of them turning the notes off, both report pages in light, dark and at the largest
  words, and the pages printed by Chromium in six colours. Sent before real iOS had printed them, as he has asked where little can go wrong; it
  printed them right within the hour, but for a tie-break's score (run 53032002510; the twenty-fourth).
- **The twenty-first update to 1.5.0**, sent on 31 December 2026 to builds 16 to 24 (update group `7f638c6a-0855-4df3-9641-96e98eb41c93`, from
  `claude/umpire` 7518eed; JavaScript only; Francisco: "Send it all"): a report doesn't end in a page of one line. On builds before 24 it brings
  iPhone's Match Rules and Play On too, which say there to open the latest version on Apple Watch.
- **1.5.0 (24)**, sent to TestFlight on 31 December 2026 at 18:33 UTC (Francisco, asked: "Yes"): a match's rules changed as it is played, and one that is over
  played on (above), on Apple Watch and on iPhone. Made from 5fbcb5b without one of Expo's builds (archive run 53013749583), signed here, sent with
  `eas submit`; Expo's number is 24, the unsigned app deleted from GitHub. Attached to the App Store draft, not submitted. The website went up just before it (9664c80,
  deploy 6b369cb6): Help, and the site's own page, in three languages. Checked here: 497 tests and the Watch's, 60 walks, the pages at the six shapes in light,
  dark and at Larger Text. On watchOS, on the largest and the smallest Watch (runs 53010853093, then 53013731322): why rules can't be had was
  below the fold and under a button nobody could read, so it is said under Length, and a button that can't be used is grey with its words
  to be read (`MainButton`). Touched there by a finger: a match stopped and played on, its score as it was (`testRules`, run 53013754534), which then swiped past the
  switch it meant to touch; asked again. Its pages on iPhone were
  seen on real iOS (run 53019135853). Not tried by anyone: a real pair of iPhone and Apple Watch.
- **1.5.0 (23)**, on TestFlight since 31 December 2026 at 17:30 UTC (Francisco: "Yes, send to test flight"), after his first day of matches with it: a double
  fault called as the score it makes, and nothing else; a game called shortly where serve was held; one report of several matches, for any of its players; a
  link that goes with a sentence and its own picture; and the promise as a reel's last page has it. Made from e7f6801 without one of Expo's builds (archive run
  53005213715), signed here, sent with `eas submit`; Expo's number is 23, the unsigned app deleted from GitHub. Attached to the App Store draft, not
  submitted. The website went up with it (738939d). Checked here: 58 walks, and the pages of the new report at the six shapes. The report of
  several matches was printed by iOS that evening (run 53019135853, the third asked for, as GitHub had no Mac for two): whole, but its last page held
  Pace alone, one line. So a last page of a few figures is spared where a page before has room for them (`printedOf` in `src/core/report.js`): five pages, not
  six. Sent as the twenty-first update.
- **1.5.0 (22)**, on TestFlight since 31 December 2026 at 11:57 UTC (Francisco: "Send it to TestFlight before the photographs as I have a live
  match today to use it at"): Raised Arm calibrated to its wearer (above), today's numbers as the Watch's own, and the Watch's words for them.
  Made from b41f426 without one of Expo's builds (archive run 52958369538), signed here, sent with `eas submit`; Expo's number is 22, the
  unsigned app deleted from GitHub. Its first photographs (run 52954796228, both Watches) had a reset button lime on lime and words under the
  button on the smaller Watch: put right in the build, and photographed again after it went (run 52962562430: two lines still a little under the button on the
  smaller Watch, tightened in d648fde for the next build and seen right on both, run 52966121541). Attached to the App Store draft, not
  submitted; Help and the first page of the site say it, in three languages. The first real arm it was set to, Francisco's the same day: held for
  1 second, up for 0.8 at most in a serve, where the hold of 1.5.0 (21) was 0.35. How it does in a match is what it waits for: a serve that
  counts asks for a wider gap (`clear` in `Calibration.swift`).
- **The twentieth update to 1.5.0**, sent on 31 December 2026 at 11:00 UTC to builds 16 to 21 (update group
  `d63901fc-10d1-4b44-a34f-26ae30184252`, from `claude/umpire` 17832b1; JavaScript only), after a match of Francisco's: Raised Arm at any
  pace, from anywhere low, told by staying up (above). Checked here: 459 tests and the Watch's 85 (each arm is no longer played twice), 57
  walks. TestFlight's notes of build 21 and the App Store draft's description say it, and so does Help on the website. The Watch's own words
  still say "sharply from your side" (Options, Practise Raised Arm and the page under the court): they wait for the next build. Not tried by
  anyone yet: a real arm and a real serve with these numbers.
- **The nineteenth update to 1.5.0**, sent on 30 December 2026 at 22:58 UTC to builds 16 to 21 (update group
  `7a532953-96bc-47e3-b1f4-72f2feb9bbf1`, from `claude/umpire` 2520c44; JavaScript only; Francisco: "Send the update once it passes"): the six modern
  styles of music and how they are asked for (Its styles are modern, above), and a set's time in the Match Report to the second. Checked
  here: 500 tests and the Watch's 85, 57 walks. The music itself has been heard by nobody yet.
- **The eighteenth update to 1.5.0**, sent on 30 December 2026 at 22:19 UTC to builds 16 to 21 (update group
  `eeb9754d-274d-49ae-a2d8-3bedfd5ff097`, from `claude/umpire` 6c67b28; JavaScript only): Apple Intelligence's sentence on a match followed live,
  written on iPhone after each game and sent with the match (the website and its Privacy Policy went live first, at 22:18), and the Match
  Report's line for every game, with its points and its time, the totals of each set and the match, and the promise under the app's name (all
  above). Checked here: 499 tests and the Watch's 85, 57 walks, 72 kinds of report measured, and a match followed on the live site in three
  languages. TestFlight's notes of build 21 say so. Printed on real iOS afterwards, singles and doubles (Mac run 52850925677): right, but that
  the sets' times, rounded to a minute, didn't add up to the match's; they are to the second since, for the next update. The builds before 21 lack four of its recordings, so those calls go unsaid there. Not
  tried by anyone: Apple's own model writing those sentences, which only an iPhone with Apple Intelligence can show.
- **The seventeenth update to 1.5.0**, sent on 30 December 2026 at 04:01 UTC to builds 16, 17, 18 and 19 (update group
  `b5f107f1-6cbd-45b6-97aa-565e11b7a56c`, from `claude/umpire` 621f2ff; JavaScript only), the first that reaches build 19: words cut at the text
  sizes between the ordinary one and the largest (Larger Text and Increase Contrast, above), and for the three builds before 19 what build 19
  has on iPhone, a doubles summary that never gives a pair's double faults to the other. Checked here: 456 tests and the Watch's 58, 48 walks,
  every page at the six shapes at 1.35 and at 2.6 times (2,448 pictures, nothing cut but a word in the browser's own stand-ins, mended too), and
  the 1,224 pages at the ordinary size word for word where they were. TestFlight's notes of the four builds say so.
- **The sixteenth update to 1.5.0**, sent on 29 December 2026 at 23:35 UTC to builds 16, 17 and 18 (update group
  `89c4fca7-221c-4484-8671-9563d927602a`, from `claude/umpire` d9405cd; JavaScript only): the toss's flight, the sparkles, what changes
  moving there, and no key for Claude (all above). Checked here: 439 tests and the Watch's 58, 48 walks, every page at the six shapes in light,
  and in dark at Larger Text. Seen on real iOS before it was sent (Mac run 52631052732, the same app): the coin at the very top, its fall,
  and at rest above the words, the sparkles as iOS's own symbol, a line drawing in. The Watch's own toss follows with the next build.
- **The fifteenth update to 1.5.0**, sent on 29 December 2026 at 19:03 UTC to builds 16 and 17 (update group
  `882f4578-34aa-4488-be78-c322b4fc00ce`, from `claude/umpire` 89df72f; JavaScript only): Raised Arm takes an arm raised fast in half a
  second (A fault needs no hand on the screen, above), and its row in New Match says "from your side". It changes what a Watch on build
  17 asks of the arm once iPhone has the update and Umpire is opened on both. Checked here: 446 tests, every arm drawn for the test put
  through the Watch's own code both ways, 46 walks. Not tried on a real arm.
- **The fourteenth update to 1.5.0**, sent on 29 December 2026 at 18:33 UTC to builds 16 and 17 (update group
  `5fba944c-2594-4153-890b-350de5f47843`, from `claude/umpire` c387f3d; JavaScript only): Sample Matches (above). With it, a button tapped
  in the moment its group gains or loses one is the one tapped (`src/ui/actions.js`): the group went by where it had been measured with
  one button fewer, so for an instant New Match did nothing and Settings opened New Match, in every update since the group was made; a
  walk now taps both in that instant. Checked here: 395 tests, 46 walks, the four places and Settings at the six shapes in light, dark
  and at Larger Text. Sent before a Mac had photographed it on real iOS; seen there since (run 52598001754): Home and Trends with the samples, nothing cut.
- **The thirteenth update to 1.5.0**, sent on 29 December 2026 at 16:40 UTC to builds 16 and 17 (update group
  `e77f7406-fbbb-45c7-bded-e65f78f649f7`, from `claude/umpire` 62d3cb8; JavaScript only), on Francisco's "Yes" to insights an AI writes: what
  a figure in Trends means, by Apple's model on iPhone (above), and how many it wrote under the version in Settings. With it, a tab
  tapped in the first moment after the app opens, and let go before its bar had been measured, is no longer lost (`src/ui/tabs.js`): the
  walk through Trends met it, in the update before as in this one. Checked here: 387 tests, 43 walks, the pages at the six shapes in
  light, dark and at Larger Text, and two small models' own answers.
  The website's Trends chapter and Help say so in the three languages since the same day (deploy 6b33e303, from `claude/umpire` 8869f4b);
  its picture shows Umpire's own words, as no words of Apple's model have been seen yet.
  Seen on real iOS after it was sent (Mac run 52572372918, the same app): Trends, a figure's page and a comparison's in light, a figure's in
  dark, all in Umpire's own words, nothing cut. GitHub had no Apple silicon Mac free twice that evening (a run then fails after 15 minutes
  with nothing started), and `mac=macos-26-intel` took about 45 minutes for the four pages.
- **The twelfth update to 1.5.0**, sent on 29 December 2026 at 15:06 UTC to builds 16 and 17 (update group
  `14bbd908-1c60-4a59-947c-e7193067a32a`, from `claude/umpire` 0dc6c27; JavaScript only), on Francisco's "Present the "social companion"
  the tennis broker at the bottom of the app": Settings ends with The Tennis Broker's card, and the core's sentences come through a voice
  the website gives in other languages, the app's own word for word as before (17,963 compared). Checked here: 379 tests, 42 walks, the
  foot of Settings at the six shapes in light, dark and at Larger Text. Seen on real iOS after it went (run 52548772633, in light):
  the card whole, its mark drawn as here.
- **The eleventh update to 1.5.0**, sent on 29 December 2026 at 13:54 UTC to builds 16 and 17 (update group
  `4ad53e5d-b4e4-49d7-a240-41e93a3ee797`, from `claude/umpire` 5f4b63d; JavaScript only): the foot's fade reaches the screen's edge. Since
  the sixth update two points of the page had shown under it, on every iPhone page with tabs: the light is drawn a quarter of its size and
  enlarged, and iOS cuts a drawing's half points off where a browser doesn't (`whole` in `src/ui/ground.js`). Found on the Mac's
  photographs of the tenth update (run 52527947123), which otherwise show the Trends tab as it should be, light and dark; seen gone on
  the code sent before it went (run 52530869998). 379 tests, 42 walks.
- **The tenth update to 1.5.0**, sent on 29 December 2026 at 12:56 UTC to builds 16 and 17 (update group
  `b15ec2f8-b1fe-478b-863f-781a80a03185`, from `claude/umpire` ec12353; JavaScript only), on Francisco's "Trends should be itself own
  button like home, players, history": Trends is the app's fourth place, its row in History gone (How it looks). A tap made on a page's
  button just as the page comes, before the app knew where the group sits, was lost and now counts. Checked here: 379 tests with the
  Watch's Swift twin, 42 walks (the places and the page's buttons at iPhone Duo's shapes among them), the places at the six shapes in
  light, and in dark at Larger Text, the app bundled for iOS. The App Store's draft screenshots and the website's pictures still show the
  app without the Trends tab.
- **The ninth update to 1.5.0**, sent on 29 December 2026 at 12:16 UTC to builds 16 and 17 (update group
  `d66c2d01-1d7a-4952-956b-1b73208da758`, from `claude/umpire` 3dfe4d0; JavaScript only), on Francisco's "Yes, build the written
  insights into Trends": what a figure means (How it is made). Tapping a figure on Trends now opens what it means, where it opened the
  closer look before; the closer looks are under Look closer, and one row down from each figure's own. Checked here: 378 tests with the
  Watch's Swift twin, 42 walks (one opens an insight from each closer look and comes back), all 29 insights at the six shapes in light,
  and in dark at Larger Text, the app bundled for iOS. Seen on real iOS after it went (run 52518439413, the code sent), in light: Trends, Serve and
  First serves in, nothing cut; a chart's sheet and a dark one weren't photographed there. GitHub's Mac had also stopped at a test of the Watch's: on a busy machine two of its taps ran together, which the
  Watch rightly takes for one finger. The tap now waits for the one before it, and the Watch app is unchanged.
- **The eighth update to 1.5.0**, sent on 29 December 2026 at 11:44 UTC to builds 16 and 17 (update group
  `fbde6f88-f276-4983-baef-ec277a3206f4`, from `claude/umpire` 7d20b15; JavaScript only), on Francisco's "That looks great do all" of
  the mock: Trends (How it is made). Checked here: 370 tests with the Watch's Swift twin, 41 walks, the Trends pages at the six shapes
  in light, dark and at Larger Text, the app bundled for iOS. And on real iOS before it was sent (run 52509326641, the same app
  code): History's row, Trends with fourteen matches and with three, and the four closer looks, light and dark, nothing cut. His own
  matches' figures, and iPhone Duo, are his to see. What it can't carry waits for the next build: which side they receive on, asked
  on the Watch, and the whole heart line, with the recovery worked out from it. **Before that build the website is deployed again**, as its
  server reads a match with the app's own rules and would leave the side out of what it keeps.
- **The seventh update to 1.5.0**, sent on 29 December 2026 at 00:45 UTC to builds 16 and 17 (update group
  `c3df9f28-5bba-43df-bbda-392908f791a2`, from `claude/umpire` b4474da; JavaScript only), on Francisco's "Deliver these. You're
  authorised": a report made when it's shared, and a reel being made showing its own pages (How it is made, "Made when it's shared"
  and "While a reel is made"). Checked here: 341 tests with the Watch's Swift twin, 40 walks, the report's and the reels' pages at
  the six shapes in light and dark and the report's at Larger Text, the app bundled for iOS. And on real iOS before it was sent
  (run 52415411558, the same app code): the cover whole in its frame in three colours, with a photograph and a code; Share Report
  ready for a match Apple's model wrote up; no file made before the tap (the run fails if one is); after it, iOS's share sheet
  over the page with the report as a PDF of five pages, each looked at, its cover the one shown. A reel part of
  the way through being made was photographed after it went (run 52419372061, on b4474da, the code sent; a simulator has made a
  real reel before it can be photographed, so the page is shown as it stands while one is made): a match's reel, one waiting for
  its song and a year's, each with its own pages playing in its frame and nothing over them. Not seen anywhere: his iPhone, and
  iPhone Duo, which GitHub's Macs don't have.
- **The sixth update to 1.5.0**, sent on 28 December 2026 at 23:34 UTC to builds 16 and 17 (update group
  `cada4f3d-2c5d-4956-8b95-66be6811519a`, from `claude/umpire` bfd3194; JavaScript and six pictures), on Francisco's word for the
  proposal as it stood ("Court, calm on Home, livelier while a match is on, and still with Reduce Motion"): the ground moves (How
  it looks, "The ground moves"). Checked here: 340 tests with the Watch's Swift twin, 39 walks, 888 photographs in light and 888 in
  dark at the six shapes, the app bundled for iOS, and in a browser the light moving, at rest, and going on after light gives way
  to dark. Sent before a Mac had photographed it on real iOS (its first run that evening was never given a machine); the
  photographs followed at 23:58 UTC, of the code sent (run 52409228148): the light on every page asked for, in light and dark, under
  a sheet too; the same page 5 and 15 seconds after it opened differing where the light lies and nowhere a level seam where a page's
  edge is drawn over it; nothing of it with Increase Contrast. The website has the same light (deploy `6b32ef1cbf442c66b5ba7d55`).
- **The fifth update to 1.5.0**, sent on 28 December 2026 at 22:15 UTC to builds 16 and 17 (update group
  `b36523c8-04e7-4c69-a011-6cbd823650d0`, from `claude/umpire` 83c7fd9; JavaScript only), on Francisco's "Yes": the reel's story
  (The reel, "A story a listener can follow"). Checked here: 332 tests with the Watch's Swift twin, and the app bundled for iOS.
  How a model writes from the last additions to the brief is heard only in a reel made again on an iPhone, and the TestFlight
  notes of both builds ask for one.
- **The fourth update to 1.5.0**, sent on 28 December 2026 at 20:33 UTC to builds 16 and 17 (update group
  `bab1be60-e632-4aec-8456-5a55b0e48559`, from `claude/umpire` 9a96c55; JavaScript only), on Francisco's "Do all": one family with
  The Tennis Broker (How it looks). A page's actions as one group of glass that grows with their names when held, tabs that slide,
  Settings, a player and a match's share as sheets, and More from the Developer. The website went out with it (deploy
  `6b32c7fefd8efcc6eadc1e1b`), its footer naming The Tennis Broker. Checked here: 330 tests with the Watch's Swift twin, 39 walks,
  every page at the six shapes in light, the sheets in dark and at Larger Text, and the app bundled for iOS. Sent before a Mac had
  photographed it on real iOS, and the TestFlight notes of both builds say so and ask for those four first. The Mac's photographs
  came twenty minutes later (run 52378870241, on 2e07e82, the commit before a put-away sheet lets go of its page): the group's glass
  and its lime disc, the tabs' lens, iOS's own sheet with Close and its own safe areas for Settings, a player and Share, and the
  glass on a page opened from another, all drawn, in light and dark. A real finger on any of it, and an iPhone Duo, stay Francisco's
  own to show. What an update can't carry waits for the next build on `claude/umpire-name`: Tennis Umpire under the icon.
  **A second Expo account was offered for more builds and declined**: Expo's Terms (2.3) allow one account for a person unless paid
  for, and may end the service without notice (7.2); The Tennis Broker's builds and updates run through the same account. The next
  build is 1 January's, or Expo's paid plan's: Francisco's call.

## The website (web/)

Where a player's matches are kept and seen (Francisco, 27 December 2026: "We also need a website so player can check previous
matches"; "Matches should be kept in server like the tennis broker data is"). Umpire has accounts and a server of its own, apart
from The Tennis Broker's ("They seem to serve very different propositions… Accounts should be separate"); signing in there is only
for reading a players list (src/broker.js).

- **What it is.** A page of its own, your matches (each point by point, drawn with the app's own rules from src/core), your players, and
  a match opened from its link without an account, which whoever played in it can keep with theirs, seen from their side of the net
  (shared/turn.js). An account is a first name and a passkey. Matches are the account's alone; a link shows one, until it is stopped.
- **What never gets there.** Heart rate, calories and distance: the app takes out what the Watch measured before anything is sent
  (`bare` in `src/core/sync.js`), and the server, which reads a match as the app does, leaves it out again whoever sends it
  (server/matches.js, held to it by test/server.test.mjs). The heart rate kept all through a match since 29 December 2026 was among what the
  app takes out from its first day, but not among what the server did until the 30th: a second reading of the site's words found it. None was sent.
- **How it runs.** Plain pages and one script (build.mjs), two Netlify Functions (api, and link, which names a link's preview after its
  match) and Netlify Database (netlify/database/migrations). `npm run build`, `npm test` (the server on a Postgres in memory), `npm start`
  after a build for the whole of it on this computer, and `node tools/walk.mjs`: two people go through it in a browser, with passkeys, at
  every size.
- **What the first page sells** (Francisco, 29 December 2026: "the selling aspect is how unintrusive the whole thing is… As in the app
  "just knows"", "You're selling the experience of having an umpire"; and that evening "Review the website sections are we selling the product or
  telling what it does? Think how apple does it. It's selling the experience"; `web/pages/first.html`). Gone through section by section, the
  promise, the photograph, Apple Watch and Privacy sold; half of the rest sold and half explained; and five only explained: a form of settings
  right after the photograph, the match's line, a list of file types for the reel, a list of matches and iPhone Duo. So it is now one match,
  told in the order it happens: It starts with a coin. You play. It just knows. "Thirty–all." Now it's a match. Your crowd can be anywhere.
  Find the moment it turned. Now showing: your match. Proof you're getting better. A match
  worth wearing (Achievements, since 1 January 2027). Each chapter opens with what it is like, and what it does is
  in the small print under it; what is only a setting is a tile in And more. The match is the same one throughout, Morag's against Sam from the app's own
  samples (`pastMatches()[0]`): a visitor hears a game of it called, follows it from its link as three match points are saved, slides along
  its line and plays its reel. (Two matches, in truth: the game heard, and Apple Watch's result, are Morag's 6–4 6–4, and what is followed,
  drawn, played back and reported is the rematch, 2–6 6–4 12–10. When the calls' film is next made, make its game the end of the sample's second set.) Under the opening is a photograph across the page, "The umpire's chair. On your wrist.", made by Francisco
  with Gemini (`web/assets/park`, with the script that cuts it; upright for a phone); it is a likeness, not a real court or real people.
  And more. is one card with a picture beside each name, as And So Much More is on The Tennis Broker's site ("use lucide on the umpire"):
  Lucide's own, `web/assets/lucide`, ISC, the licence kept with them and on the site. The Tennis Broker has a card near the foot as Umpire's
  social companion ("as in from the same creator"), its picture from its own site.
  Brought level with the app on 1 January 2027 (Francisco: "Once all this is done, the website will need updating"): the chapter of Achievements,
  with the bag and one of its patches; Play On, Seasons, Archive a Match and Coach's Notes in And more.; Raised Arm ignored while you serve; and
  in Help how to start and delete a season, to archive a match, and how a patch is won. Live at 12:04 UTC (deploy 6b3795d7).
- **What plays on it** (`site/first.js`, `site/app.js`; the films by `tools/films.mjs`, the stills by `tools/pictures.mjs` and
  `tools/made.mjs`). Everything heard is asked for with a tap, one at a time, and stops with its own button, the other's, or once it
  has left the screen; one that can't play says so under its button, and is asked for afresh the next time.
  - *The toss* ("Animate the whole thing as the app would"): the app's own, silent, once by itself when it is on screen, and again on Toss Again.
  - *Hear a Game*: the last game of the match on iPhone's scoreboard, each point called where it falls, in the umpire's own recordings, word for word
    what the app would say (`test/site.test.mjs` plays the points through the app's rules). Without a script, the calls alone (`hear-a-game.mp3`).
  - *What the crowd sees*: the page a match's link opens (`site/match.js`), live, from three match points down to the last point. It isn't a film.
  - *Its reel, with sound* (Francisco: "Add a short reel with audio for the user to experience it in its corresponding section"): Play With
    Sound plays the app's own reel of that match, 40 seconds, in Umpire's own words, with its narrator, the music built into the app and the
    umpire's calls, beside its picture and its report's cover. The narrator came a few hours after it (Francisco, of the first, which had none:
    "it has a soundtrack but has no voice over it. That's key"): the five lines the app tells of this match, recorded once in The Tennis
    Broker voice as `src/narrator.js` asks for them, and kept (`web/assets/narrator`; 306 ElevenLabs credits for two takes of each, the one
    whose sentence comes down at its end kept). In the app a narrator comes with an ElevenLabs key of one's own, and the page says so under the
    button. Its last page has no App Store badge until Umpire is on the App Store: `node tools/films.mjs --only reel` makes it again then.
    Each voice is brought to one loudness as the app does it (`studio/film.js` `toVoice`), which `tools/film.mjs` left out until then.
  - `tools/live.mjs` is the app in a browser with its clock held, so that a film is the app frame by frame, 62.5 a second; it needs the
    app's web export (`npx expo export --platform web`) and Apple's device images (`--bezels`). With Reduce Motion nothing plays until it is tapped.
- **In three languages, and the bar as The Tennis Broker's** (Francisco, 29 December 2026: "Have the site languages available and presented
  like the tennis broker, same for when the user is logged in/logged out"): English, Português (Brasil) and Español, as that site has. The
  bar ends the same way signed in or out, on every page: the flag of the language being read, whose tap opens the three, then Your
  Account, a person in a circle in the same glass, its words beside it from 900 points across. Signed in, Matches · Players stand in the
  middle. On a phone Get the App will take the flag's and the account's place, and the name gives way where the two don't fit (measured).
  - **Which one** is `shared/decide.js`, The Tennis Broker's own rules: the flag's choice kept in the browser, else what the tab has been
    reading, else the browser's own, else English; `?lang=` asks for one. `/language.js` runs before anything is drawn, and nothing in
    English is shown on the way to another. The pages to read have an address in each (`/pt-br/help`), named to search engines; your
    matches, your players and a match's link keep one, and put their words in as they open (`site/tongue.js` `t`).
  - **The words.** The frame's are `shared/chrome.js`; the first page's `words/first.<language>.json`, looked up piece by piece as it is
    built, a piece without its words stopping the build; the others are whole pages in `pages/<language>/`; the signed-in pages' and the
    server's answers `words/<language>.js`. A match's own sentences are written afresh in each, never put together from English: the
    core's word-makers take a voice (`src/core/wording.js`), and in the app, which has none but English, say exactly what they did (2,600
    made-up matches, 17,963 sentences, compared).
  - **What stays in English, and says so.** The app, and so its pictures and the umpire's calls; the Terms of Service, under a line in the
    reader's language; a link's preview, read before anybody has opened it. The Privacy Policy is a translation, and says the English is
    the one that applies. Nobody whose own language either is has read them yet.
  - `test/language.test.mjs` draws the match page over 360 matches of every kind in each language and fails on a word left in English, a
    gap left unfilled or a figure that differs; `tools/look.mjs` (`--langs en,pt-BR,es`) and `tools/try.mjs` (`--lang`) go through every page in the three.
    Live since 29 December 2026 (deploy 6b33cbc7, from `claude/umpire` 5230f15).
  - Read through twice since, on 29 and 30 December, each finding checked in the code before it was put right: a sentence that had gone too far
    from the English, an app's name or a button's that wasn't the app's own, a record of one match in the plural.
- **Its first page sells the app** (Francisco, 27 December 2026, of the first: "The website is very amateurish. I would expect the same
  level of attention and care as the tennis broker one"; then "by morning I want a fully polished website too, ready for sales"): one page
  that follows a match (above), then iPhone Duo, privacy, And more, Questions and About the Developer, in the app's own screens inside Apple's
  own device images, shown as they are. It is `pages/first.html` with `site/first.css` and `site/first.js`; every page and a match's link share one frame
  (`shared/shell.js`: the frosted bar, Skip to the content, the footer with Apple's credit line). Where the app is sold is one setting,
  `shared/store.js`: empty, the page says "Coming soon to the App Store."; set, Apple's badge stands at the opening and the close, and the
  bar offers Get the App between them. `public/site/` is made by `tools/pictures.mjs` from the app's web export, the Watch simulator's
  pictures and Apple's device images, which are Apple's and not kept here. `tools/look.mjs` photographs and measures every page at seven widths, light and dark (it fails if
  anything is wider than its screen, or a device's picture is under the 200 points Apple asks for), `tools/try.mjs` tries everything that plays and the bar before and after the app is on sale, in the three languages,
  and `test/site.test.mjs` fails on any page without the bar, the footer or the skip link. No price is on it.
  Live as it reads now since 29 December 2026 at 23:49 UTC (deploy 6b3445da, from `claude/umpire` 2cc65d6: one match from toss to reel, the
  reel playing inside iPhone with its sound), its narrator since 30 December at 00:12 (6b344abf, from 7136172, with Claude and Anthropic out
  of the Privacy Policy and the Terms), what two readings of the whole site found put right at 02:05 (6b346682, from fade8c9), no word
  cut at twice the size at 03:02 (6b3474b6, from 5c0f748), and what more readers found at 08:23 and 08:39 (6b34bf62, from 923f822, and
  6b34c33d, from 84b1765): a match's figures whole at any size of type, by container queries in em, and in ch where a browser enlarges
  the letters alone. An iPhone that stops at iOS 16 (8 and X) has no `light-dark()`: `build.mjs` says the page's colours once more
  without it, for those browsers alone, or the languages' menu, a message and signing in are seen through (found and put right the same
  morning). To see the site as such an iPhone draws it, spell `light-dark(` differently in a copy of `dist/style.css`.
- **A link's preview is the logo and what is behind it** (Francisco, 31 December 2026, above): WhatsApp shows a picture in a small square, where a wide one with
  the promise lost its words, so every page has the logo, square (`public/link-v1.png`; a new picture takes a new name, since chat apps keep the
  old one for a link they've seen). A match's link says "Morag v Sam, live" and "Follow every point in your browser. No app needed.", or who won, the day
  and "See how it was won, game by game." (`said` in `site/match.js`). One being played never gives the score: a chat keeps what it was sent, and it would be
  wrong by the next game.
- **The promise is "Your own umpire, on every court."** (Francisco chose it on 28 December 2026; until then, "Your score, called out
  loud."). It is `shared/chrome.js` `promise`: the first page's headline and its close, every page's title, the app's own welcome
  (`src/screens/Home.js`), its reports' covers and, since 31 December 2026, a reel's last page, which had kept a line of its own, "Keeps the score. Calls
  it out loud." (Francisco: "the headliner underneath the name of the app is still the old one"; `PROMISE` in `src/core/brand.js`). It is two lines at every width, "Your own umpire," and "on every court.": the type is sized from the room
  there is (`site/first.css`). The App Store's subtitle stays "Your score, called out loud.": the promise is 32 characters and Apple
  allows 30, and the subtitle stands under a name that already says Umpire.
- **Its ground is the app's** (the same day): the fine lines of a ball's seam at every page's top right, and their echo, turned over and
  fainter, at the bottom left. `tools/ground.mjs` writes them once from the app's own rule (`public/site/ground-lines.svg`, the ball as it
  is at the app's widest); `site/style.css` lays them as a mask in the theme's green, sized by the page's measure; none with more
  contrast asked for. `test/site.test.mjs` fails if the drawing is no longer the app's.
- **It is one family with The Tennis Broker's site** (Francisco, 29 December 2026: "Keep it consistent as they are both from the same "family"
  suite… That includes the moving background thingy"): that site's type, bar, questions, About card and foot, each app's card on the
  other's page and each app's line at every foot of the other's, and the same light behind both, each under its own app's lines. The first page's match
  is drawn as it is built, not by a script afterwards (`build.mjs`), so the board and the sample card are there with the words.
- **And its light moves as the app's does** (Francisco, 28 December 2026: "Ensure this exists on the website too"): the two lamps at
  a page's corners gave way to the app's three pictures (the same numbers, written at half the size each way for a page to be sent:
  about 100 KB), the top's wash over the first screen of every page and its echo at the page's foot, sliding by CSS alone
  (`site/style.css` `.ground b`). Calm; 2.6 times as fast while the page shows a match being played, from wherever the light is
  (`pace` in `site/app.js`), and calm again once it is over; still where less motion is asked for, each picture where it rests in the
  app; none with more contrast asked for. Light or dark by the browser's own. Each picture eases in once it is here (`site/light.js`): on a
  slow line the green had come all at once, a second after the words. `test/site.test.mjs` holds every figure to the app's,
  and `tools/walk.mjs` checks the pace on a match followed live.
- **Its words were gone through with the app's** (the same day: "Review them for polishness and what do they mean?… think about like you
  work for Apple's marketing team… the same applies for every menu and every button"): row and feature titles in Title Case, headings
  over groups in sentence case, one tense for the toss on iPhone and Apple Watch ("Sam won the toss."), Apple's own names (Double Tap,
  iCloud), a button named for what it does (Sign In), and Help now says how an ace or a winner and a fault or a let are recorded: a
  whole match was played without anyone knowing a half could be held. Every Number says so too where a match has none.
- **The App Store page's words** are `docs/app-store-listing/en.json` (the name's subtitle, the promotional text, the description, the
  keywords, the review notes), held to Apple's limits by `docs/app-store-listing/check.mjs`. Its screenshots are made by
  `tools/store-shots.mjs`: each of the listing's ten headlines over Apple's own iPhone image with the app's real screen inside (1320 by
  2868, a British iPhone's dates; the second is Apple Watch twice, the site's own pictures of it), iPhone Duo's own ten with `--duo` (2007
  by 2853, as The Tennis Broker's: the same words over Apple's image of it open, on its side where the app has two halves to show and
  upright elsewhere, the status where iOS keeps it on each), and Apple Watch's own set, six of the simulator's pictures as they are (416 by
  496). Put on the page as a draft on 28 December 2026 (Francisco, 27 December: "App must be ready for full distribution… Fill forms as
  requires"): the words and addresses, Sports with Health & Fitness second, the copyright, the review's notes and contact, the age rating's
  answers (none of any of it, then), third-party content declared (Apple Weather, the voice) and the sixteen screenshots. Written again on
  30 December (Francisco: "Finish everything"): the words say what the site says, with Trends, the arm and the wrist in them and that an
  Apple Watch is needed. Build 20 is chosen (19 until 12:15 UTC that day), and all twenty-six pictures were taken again and put on the page (iPhone's ten, iPhone Duo's
  ten, new, and Apple Watch's six, whose clock says 10:10 as Apple's own do, where the ones before said 2:01), Trends among them; a
  headline of two sentences breaks between them ("You play. / It just knows."). Health or Wellness Topics is answered Yes since then,
  which makes the app 9+ (12+ in Vietnam, 10+ in Brazil): Apple counts exercise and diet advice there, and Trends has a tip on drinking,
  eating and pacing. The two newest questions, dating and sharing a location, are answered No. Nothing is submitted. App Privacy's answers and
  sending it for review are Francisco's. Since 1 January 2027 (Francisco: "Right now the app model is free… complete everything that's required")
  its price is Free, from the United Kingdom, in the 175 countries and regions The Tennis Broker is sold in, new ones not added by themselves. The same
  day iPhone's ten and iPhone Duo's ten were taken again from the app as it is, with Achievements ("A match worth wearing.") in Every Number's
  place, and the review's notes say what Apple Intelligence writes now and that nothing is sold.
  *If something is ever sold in it*: guideline 4.10 lets no app charge for what Apple provides (what Apple Intelligence writes, heart rate, the
  weather, iCloud), and 3.1.1 wants In-App Purchase for anything unlocked, never somebody's own key. Ideas were given on 1 January; nothing is built.
- **App Privacy's answers**, worked out from the Privacy Policy and the code on 28 December 2026 for Francisco to give (App Store
  Connect's API can't): no analytics, crash-reporting or advertising library, and nothing used to track. Linked to you, for App
  Functionality alone: Contact Info → Name (the account's first name; who played, in matches kept in an account); User Content → Other
  User Content (finished matches point by point, a match followed live, the links shared); Identifiers → User ID (the account and its
  passkey). Not linked to you: Identifiers → Device ID (the random identifier Expo receives when the app checks for updates). Not
  collected: health (what Apple Watch measured stays on iPhone and Apple Watch), location (a place is typed, and goes straight to Apple),
  contacts, photos, audio, financial info, browsing, search, purchases, usage data and diagnostics (Contact Us shows what last went
  wrong beside a tick box, and sends it only with a message the person chooses to send: Apple's optional disclosure).
- **A match followed live**: Follow Live, a link made while it is played, shows its score as it goes, asked for every six seconds, and becomes the finished
  match's own page when it is over (`live` in the migration; PUT /api/live). With Initials it names nobody. One that is played again after
  that, a match point taken back or a match let go of and finished another day, is followed again at the same address.
- **As on television** (Francisco, 30 December 2026: "provide stats as it's being played, like we see on tv matches"; then, of the mock, "The
  follow live on the web (complete and release"). The page of a match being played (`site/live.js`, `site/live.css`, sent with a link's page
  alone) has, under the board, what the match hangs on: Break Point, or Set Point and Match Point with whose they are; the line of the match
  in the board itself; a sentence; and one figure at a time.
  - **The figure** is chosen by what has just happened (`src/core/tv.js`, `showOf`): a set's own at its end, Break Points Won at a break, an ace,
    a run of points, three in turn at a change of ends, else the two sides' widest apart. It is worked out from the points and nothing else, so
    everybody who follows sees the same.
  - **Show All** opens every statistic on that same card, the one on show gliding to its place among them; each new point then moves only the
    figures it changed. It opens as it was left.
  - **The sentence** is new as each game ends, and another of three each time the page is opened: what the game meant, the match until now,
    what comes next. **Apple Intelligence writes them** where the iPhone at the court has it (Francisco, 30 December 2026: "take advantage of
    Apple Intelligence. So every time that the page is refreshed, you receive a new message", then "Yes, use Apple Intelligence", to iPhone
    sending them with the score and the Privacy Policy saying so), with the app's own sparkles, which say whose they are:
    - A page can't ask Apple's model, so the app does (`src/followed.js`), as each game of a match followed live ends, and sends what it wrote
      with the score (`PUT live`, `words`). The page has the sparkles twinkle while it writes, for 16 seconds at most. JavaScript alone.
    - *What it is given* (`src/core/livewords.js`, `askLive`): the score's own facts, a sentence each, with Alder and Birch for whoever plays.
      Never a name, and nothing Apple Watch measured. {0} and {1} stand for the two in what is sent, so a link with initials says initials.
    - *What is used* (`readLive`): a line of plain words a score is told in, a list of them and no others; every number and score one it was
      given, and of the right side; and what it says of a side so of that side: who leads, broke, held, serves, and for what. Else it is told
      why and asked again, three times at most, once from the background. Tried with every sentence Umpire has of 24 matches: 1,134 of 1,140
      true ones pass, and all 1,075 said of the wrong side are caught.
    - *What it was tried with*: no Mac or simulator here has Apple's model, so two open ones of its size stood in for it. Left to themselves
      they wrote of a "crucial" game and gave one player's points to the other, which is what the list of words and the checks are there for.
    - *Umpire's own three* (`src/core/sofar.js`, `soFar`) stand for any line that isn't right, with no sparkles: on an iPhone without Apple
      Intelligence, or where Apple doesn't answer (it limits how often an app in the background may ask, without saying how much), and in
      Portuguese and Spanish, whose pages are in the reader's language. Of games nobody saw, they say how the set stands and no more.
    - *Kept* with the match only while it is played (`web/server/matches.js`, `wordsWith`): the next three take their place, and the finished
      match is stored without them.
  - **Hear the Calls** says each new point in The Tennis Broker voice, from the umpire's own recordings (`public/voice`, 195 MP3s made by
    `tools/voice.mjs` from the app's masters; `site/heard.js`), in English in every language. The last point alone when several come at once.
  - **The last point** is seen on the board for ten seconds before the finished match's page takes its place; a match ended by hand goes there at
    once. While somebody reads further down, nothing under their thumb moves.
  - **Kept too early**, at a match point taken back after it, a match can be kept again from its link once it is over, whole; so can one whose
    score was put right since.
  - Held by `test/tv.test.mjs`, `test/sofar.test.mjs`, `test/livewords.test.mjs`, a walk of the app and one of the site, the site's tests (each language against the English, every recording there) and its walk.
    Played through in a browser at fifteen sizes in the three languages, and at twice its size (200%): nothing cut, crossed or past an
    edge, no word on two lines, every figure the match's own.
    Live since 30 December 2026.
- **Live** at the-tennis-umpire.netlify.app since 27 December 2026 (Francisco: "same domain style except instead of the Tennis broker;
  Umpire instead"). A passkey belongs for good to the address it was made at, and the address is among the app's Associated Domains, so it
  never changes. The Privacy Policy and the Terms of Service (pages/) have Francisco's yes (27 December 2026: "Terms and privacy are ok"); a
  change to what either says needs theirs again. What a figure in Trends means joined a match's summary in the policy on 29 December 2026, in
  the three languages, on their "Yes to both"; and the sentences written of a match followed live, which are sent with its score, on 30
  December 2026, on their "Yes, use Apple Intelligence".

## Parked

Weighed and put aside (Francisco, 30 December 2026: "park these 4 features but think of new ones"). None is to be built until asked for; what was
found is kept here so that it needn't be found again.

- **Two Watches on one match**, each side scoring from its own. A Watch can't be found by another over Bluetooth (watchOS has no peripheral
  role) nor hold a connection open (Apple's TN3135), so each would go through its own iPhone and the server: both people need the app and a
  signal at the court. The Watch that began the match would still keep the score; the same tap from both counts once, and different ones are
  asked of both. Two iPhones joined by Bluetooth would do without the signal, and has not been tried.
- **Strokes counted by the Watch**, for the length of a rally. On the arm that doesn't hold the racquet, strokes were found with a score of 86%
  in the one study of it (95% on the racquet arm, arXiv 2507.23215): fair for averages, not for one rally.
- **The ball tracked by a camera.** On top of the back fence, behind the middle of a baseline, 3 to 4 metres up; from the net post it can't see
  the whole of either half, and both baselines are coarse. Some 30 metres from the far player, it is out of the Watch's reach, so it takes an
  iPhone of its own. What Line Umpire had of this is in this repository's history (3d905f8).
- **A few minutes filmed from there**, to see how often a free model finds the ball before anything is made of it.

From 28 December 2026 ("perhaps for later, not for now"; asked after again on the 30th):

- **A year's recap as Spotify has.** (Seasons, put aside with it, were asked for on 1 January 2027 and are in the app: above.) Your Year has the
  year already, as a picture and as a reel (`src/core/year.js`). The recap would be that reel at more length, with a story: worth making for a December in which
  somebody has a year of matches, not before. A playable mock of the recap was made the same evening (Francisco: "Mock the Spotify recap with
  an invented player's year"): nine screens carried by one lime dot, which draws the year, fills the screen for the moments that matter and
  shrinks back; every figure worked out by `yearOf` and `statsOf` from 52 invented matches. Nothing of it is in the app.
  Archived the same night, with its narrator written and not recorded (Francisco: "No need to record it. Keep the idea archived for now").
  What the narrator was to say, a line a screen, holding back what the screen then answers: "January. Two matches, two defeats. It got better." ·
  "Take a guess." · "Seven thousand, three hundred and fifty. One at a time." · "Then came July. Nine matches. You lost one." · "Something had
  changed. Your first serve was landing." · "Five times you played Ewan. Five times you lost. Then, you stopped losing." · "Ewan, once more, in
  December. Three times, you were one point from losing." (then the umpire: "Game, set and match.") · "Eight times this year, you lost the
  first set, and won the match. There's a name for that. The Comeback." · "That was your year, Morag. See you on court."
- **A song from Spotify or Apple Music in a reel** (asked, 30 December 2026). Not allowed by either. Spotify's Developer Policy, III.6: "Do not
  synchronize any sound recordings with any visual media"; III.7 bars mixing its music with other audio, as a narrator is; and IV bars most
  commercial use. Apple's App Review Guidelines, 4.5.2, ask for the rights-holders' own permission before an app makes a video to share with a
  song in it. A reel made with No Music, and a song added in the app it is posted in, is the way there is.

Then, the same evening, after two mocks (Francisco: "Park that idea for now", then "what we are parking is the follow live from the app"; on
the web it is built, above):

- **Following in the app, and on a follower's Lock Screen.** A match's link would open Umpire where it's installed (`applinks`, beside the
  `webcredentials` it has now). The Lock Screen's score is made (`targets/live`), but a follower's iPhone isn't at the court, so the server
  would tell it through Apple: a channel for each match, one message to everybody on it (iOS 18), with the push capability on the App ID and an
  APNs key on the server. A Live Activity lasts eight hours at most, and Apple limits how often one is updated, so games, breaks and sets
  would go first.
- **The calls turned on or off from the Watch**, a row on the page below the score; and **a let that replays the point** with a tap.
