/* The website's words in Spanish, Spain's: the same two things as pt-BR.js. A verb agrees with whoever does it, you and the two of you
   among them, and goes without its subject for you, and for whoever the sentence before was about. */
const MALE = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const FEMALE = ['cero', 'una', ...MALE.slice(2)];
const n = (x, words = MALE) => words[x] || String(x);
const alone = (x) => (x === 1 ? 'uno' : n(x)); // "ganó uno"
const several = (x, one, many, words) => `${n(x, words)} ${x === 1 ? one : many}`;
// [él, ellos, tú, vosotros]
const v = (W, forms) => forms[(W.you ? 2 : 0) + (W.many ? 1 : 0)];
const WON = ['ganó', 'ganaron', 'ganaste', 'ganasteis'];
const TOOK = ['se llevó', 'se llevaron', 'te llevaste', 'os llevasteis'];
const HAD = ['tuvo', 'tuvieron', 'tuviste', 'tuvisteis'];
const and = (name) => (/^h?[ií](?!e)/i.test(name) ? 'e' : 'y');
// a pair in a sentence: "Ganaron Priya e Isabel"
const joined = (name) => name.replace(/ & (.+)$/, (_, two) => ` ${and(two)} ${two}`);
const s = (W, words) => (W.is ? `${W.is} ${words}` : words);
// "y Sam, nueve", "y tú, nueve"
const other = (B, words) => `${and(B.self)} ${B.self}, ${words}`;
const how = (h) => (h ? ` ${{
  down: () => `tras ir ${h.from.join('–')} abajo`,
  tiebreak: () => 'en el tie-break',
  love: () => 'sin ceder un juego',
  run: () => `con ${n(h.n)} juegos seguidos`,
  only: () => 'con una sola rotura de saque',
  breaks: () => `con ${n(h.mine, FEMALE)} roturas de saque frente a ${h.theirs ? n(h.theirs, FEMALE) : 'ninguna'}`,
}[h.k]()}` : '');
const last = (third) => (third.tie ? `el súper tie-break, por ${third.tie.join('–')}` : `el tercero${how(third.how)}`);
// "aprovechó tres de las siete bolas de break que tuvo"
const chance = (W, { won, of }, what = '') => {
  const had = `que ${v(W, HAD)}`;
  const took = v(W, ['aprovechó', 'aprovecharon', 'aprovechaste', 'aprovechasteis']);
  if (of === 1) return `${won ? '' : 'no '}${took} la única${what && ' bola de break'} ${had}`;
  if (won === of) return `${took} las ${n(of)}${what} ${had}`;
  return `${won ? `${took} ${n(won, FEMALE)}` : `no ${took} ninguna`} de las ${n(of)}${what} ${had}`;
};
const BREAKS = ' bolas de break';
const MATCH = (x) => several(x, 'bola de partido', 'bolas de partido', FEMALE);

const voice = {
  // is: before a verb; self: said by itself; to: after a preposition; along: con
  sides: (names, doubles) => names.map((name, side) => {
    if (!name && !side) return { is: '', self: doubles ? 'vosotros' : 'tú', to: doubles ? 'vosotros' : 'ti', along: doubles ? 'con vosotros' : 'contigo', many: doubles, you: true };
    const [one, two] = name ? name.split(' & ') : [doubles ? 'vuestros rivales' : 'tu rival'];
    const is = two ? `${one} ${and(two)} ${two}` : one;
    return { is, self: is, to: is, along: `con ${is}`, many: name ? !!two : doubles };
  }),
  // name: said again where the sentence before may have ended on the other side, whose figure it would be taken for
  again: (W) => ({ ...W, is: '', name: W.is }),
  lasted: (m) => (m < 60 ? several(m, 'minuto', 'minutos') : [several(Math.floor(m / 60), 'hora', 'horas', FEMALE), m % 60 ? several(m % 60, 'minuto', 'minutos') : ''].filter(Boolean).join(' y ')),

  beat: (A, B, score, time, h) => (B.you ? `${A.is} ${B.many ? 'os' : 'te'} ${v(A, WON)}` : s(A, `${v(A, WON)} a ${B.is}`)) + ` por ${score} en ${time}${h ? `,${how(h)}` : ''}`,
  retired: (A, B, score, time) => `${s(A, v(A, WON))} porque ${s(B, `no ${v(B, ['pudo', 'pudieron', 'pudiste', 'pudisteis'])}`)} continuar, con ${score} en el marcador tras ${time}`,
  leading: (X, Y, score, time) => `el partido se detuvo tras ${time}, ${X.along} por delante de ${Y.to} por ${score}`,
  level: (X, Y, score, time) => `el partido se detuvo tras ${time}, igualado a ${score}`,
  both: (h0, h1) => (h0 && h1 ? [`el primer set llegó${how(h0)}, y el segundo${how(h1)}`] : h0 || h1 ? [`el ${h0 ? 'primer' : 'segundo'} set llegó${how(h0 || h1)}`] : []),
  turned: (X, h0, Y, h1, third) => [s(X, `${v(X, TOOK)} el primer set${how(h0)}`), s(Y, `${v(Y, WON)} el segundo${how(h1)} y después ${last(third)}`)],
  shared: (X, h0, Y, h1, Z, third) => [`${s(X, `${v(X, TOOK)} el primer set${how(h0)}`)}, ${other(Y, `el segundo${how(h1)}`)}`, s(Z, `${v(Z, WON)} ${last(third)}`)],
  had: (X, h0, Y, h1) => {
    const won = `${v(X, ['había', 'habían', 'habías', 'habíais'])} ganado`;
    return X === Y ? s(X, `${won} los dos primeros sets`) : `${s(X, `${won} el primer set${how(h0)}`)}${Y ? `, ${other(Y, `el segundo${how(h1)}`)}` : ''}`;
  },
  saved: (B, A, x) => {
    const did = v(A, ['salvó', 'salvaron', 'salvaste', 'salvasteis']);
    return `${s(B, `${v(B, HAD)} ${MATCH(x)}`)}, ${A.is ? and(A.is) : 'y'} ${s(A, x === 1 ? `la ${did}` : x === 2 ? `${did} las dos` : `las ${did} todas`)}`;
  },
  finished: (A, x) => s(A, `${v(A, ['necesitó', 'necesitaron', 'necesitaste', 'necesitasteis'])} ${MATCH(x)} para cerrarlo`),

  even: (x, over) => (over ? `cada lado ganó ${x} puntos, así que la única diferencia fue cuándo llegaron` : `cada lado había ganado ${x} puntos`),
  stillLost: (W, own, theirs) => s(W, `${v(W, WON)} más puntos, ${own} a ${theirs}, y aun así ${v(W, ['perdió', 'perdieron', 'perdiste', 'perdisteis'])}`),
  close: (x, most, least) => `solo ${x === 1 ? 'un punto separó' : `${n(x)} puntos separaron`} a los dos lados, ${most} a ${least}`,
  points: [(W, x, of) => s(W, `${v(W, WON)} ${x} de los ${of} puntos`)],
  neverLost: (W, x) => s(W, `nunca ${v(W, ['perdió', 'perdieron', 'perdiste', 'perdisteis'])} el saque, y ${v(W, ['salvó', 'salvaron', 'salvaste', 'salvasteis'])} ${x === 1 ? 'la única bola de break' : `las ${n(x)} bolas de break`} en contra`),
  noChance: (W, A, r) => `${s(W, `no ${v(W, HAD)} ninguna bola de break`)}, ${A.is ? and(A.is) : 'y'} ${s(A, chance(A, r))}`,
  otherEnd: [(W, r) => `al resto, ${s(W, chance(W, r, BREAKS))}`],
  chances: [(W, r, B, q) => `${s(W, chance(W, r, BREAKS))}, ${B.is ? and(B.is) : 'y'} ${s(B, chance(B, q))}`],
  onServe: (W, x, B, y) => `al saque, ${s(W, `${v(W, WON)} el ${x}\u00a0% de los puntos`)}, ${other(B, `el ${y}\u00a0%`)}`,
  bothServed: (A, x, B, y) => `al saque casi no hubo diferencia: el ${x}\u00a0% de los puntos para ${A.to} y el ${y}\u00a0% para ${B.to}`,
  winners: [(W, x, B, y) => `${s({ is: W.name || W.is }, `${v(W, ['hizo', 'hicieron', 'hiciste', 'hicisteis'])} ${several(x, 'golpe ganador', 'golpes ganadores')}`)}, ${other(B, y ? alone(y) : 'ninguno')}`],
  doubles: [(W, x) => s({ is: W.name || W.is }, `${v(W, ['cometió', 'cometieron', 'cometiste', 'cometisteis'])} ${several(x, 'doble falta', 'dobles faltas', FEMALE)}`)],
  deuces: (W, x, of) => `de los ${n(of)} juegos que llegaron a iguales, ${s(W, `${v(W, WON)} ${alone(x)}`)}`,
  big: (W, x, of) => `con 30 iguales y 40 iguales, ${s(W, `${v(W, WON)} ${alone(x)} de los ${n(of)} puntos`)}`,
  streak: (W, x) => `en un momento dado, ${s(W, `${v(W, WON)} ${n(x)} puntos seguidos`)}`,
  longest: (W, points, x) => `el juego más largo tuvo ${points} puntos, pasó ${several(x, 'vez', 'veces', FEMALE)} por iguales y fue para ${W.to}`,
};

const to = ({ who, own, doubles }) => (own ? (doubles ? 'vosotros' : 'ti') : joined(who));
const strings = {
  // the two sides
  You: 'Tú', Us: 'Vosotros', Them: ({ doubles }) => (doubles ? 'Rivales' : 'Rival'),
  you: 'tú', us: 'vosotros', them: ({ doubles }) => (doubles ? 'vuestros rivales' : 'tu rival'),
  v: 'contra', 'Pair {n}': 'Pareja {n}', 'Player {n}': 'Jugador {n}',
  '{name} won': ({ name, side, named, many, doubles }) => (named ? `${many ? 'Ganaron' : 'Ganó'} ${joined(name)}` : side ? (doubles ? 'Ganaron vuestros rivales' : 'Ganó tu rival') : doubles ? 'Ganasteis' : 'Ganaste'),

  // a match in a sentence
  'Not finished.': 'Sin terminar.', '{who} couldn’t go on.': ({ who, many, own, doubles }) => (own ? (doubles ? 'No pudisteis continuar.' : 'No pudiste continuar.') : `${joined(who)} no ${many ? 'pudieron' : 'pudo'} continuar.`),
  'From a set down': 'Remontada tras perder el primer set', 'In a match tie-break': 'En el súper tie-break', 'In a final set': 'En el tercer set', 'In a tie-break': 'En el tie-break', 'In one set': 'En un set', 'In straight sets': 'En dos sets',
  'with one match point saved': 'con una bola de partido salvada', 'with {n} match points saved': ({ count }) => `con ${n(count)} bolas de partido salvadas`, 'with fewer points won': 'con menos puntos ganados',
  'after trailing {score} in the {set}': 'después de ir {score} abajo en el {set}', 'after trailing {score}': 'después de ir {score} abajo', 'never behind': 'sin ir nunca por detrás',
  'first set': 'primer set', 'second set': 'segundo set', 'final set': 'tercer set', set: 'set', 'match tie-break': 'súper tie-break',
  Moments: 'Momentos', Comeback: 'Remontada', '{name}, from {score} down in the {set}': '{name}, tras ir {score} abajo en el {set}', 'Longest Game': 'Juego más largo', '{n} points': '{n} puntos', 'At {score} in the {set}': 'Con {score} en el {set}',
  'Longest Run': 'Mejor racha', '{n} in a row': '{n} seguidos', 'Points won by {who}': (g) => `Puntos ganados por ${to(g)}`, 'Match Points Saved': 'Bolas de partido salvadas', 'By {who}': (g) => `Por ${to(g)}`,

  // its line
  '{match}, live': '{match}, en directo', 'Follow every point in your browser. No app needed.': 'Sigue cada punto en el navegador. No necesitas ninguna app.',
  'See how it was won, game by game.': 'Mira cómo se ganó, juego a juego.', 'See how it went, game by game.': 'Mira cómo fue, juego a juego.',
  'Point by point': 'Punto a punto', 'The match point by point': 'El partido punto a punto', 'The match so far, point by point': 'El partido hasta ahora, punto a punto',
  '{a} points behind': '{a} puntos abajo', '{a} points ahead': '{a} puntos arriba', '{a} match point': '{a} bola de partido', '{a} match points': '{a} bolas de partido', saved: 'salvadas', 'saved, one': 'salvada',
  'First set': 'Primer set', 'Second set': 'Segundo set', 'Third set': 'Tercer set', '1st': '1.º', '2nd': '2.º', '3rd': '3.º', 'Tie-break': 'Tie-break', TB: 'TB', 'Match tie-break': 'Súper tie-break', 'Pro set': 'Pro set', 'One set': 'Un set',
  'Ad in': 'Ventaja a favor', 'Ad out': 'Ventaja en contra',

  // its numbers
  'Points Won': 'Puntos ganados', 'Points Won on Serve': 'Puntos ganados al saque', 'Break Points Won': 'Bolas de break ganadas', Aces: 'Aces', Winners: 'Golpes ganadores',
  'First Serves In': 'Primeros saques dentro', 'Won on First Serve': 'Ganados con el primer saque', 'Won on Second Serve': 'Ganados con el segundo saque', Faults: 'Faltas', 'Double Faults': 'Dobles faltas', 'Service Games Held': 'Juegos de saque ganados',
  'When it mattered': 'En los momentos clave', 'Won at Deuce or 30–All': 'Ganados en iguales o 30–30', 'Deuce Games Won': 'Juegos con iguales ganados', 'Sudden-Death Deuces Won': 'Puntos decisivos ganados', 'Set Points Won': 'Bolas de set ganadas', 'Match Points Won': 'Bolas de partido ganadas',
  'Serving under pressure': 'Sacar bajo presión', 'Pressure means break points and deuce. Double Faults shows how many were served under it.': 'Por presión se entienden las bolas de break y los iguales. Dobles faltas dice cuántas se cometieron en esos puntos.', 'On Other Points': 'En los demás puntos',
  'Game by game': 'Juego a juego', 'Won After First Point': 'Ganados tras el primer punto', 'Won After First Point is the share of games won after winning the first point.': 'Ganados tras el primer punto: la parte de los juegos ganados después de ganar el primer punto.', 'Won to Love': 'Juegos ganados en blanco', 'Won from Love–Forty': 'Juegos ganados desde 0–40', 'Held After a Break': 'Saque ganado tras un break', 'Broke Straight Back': 'Break devuelto al momento',
  'In a row': 'Seguidos', 'Most Points': 'Más puntos', 'Most Games': 'Más juegos', 'Time Spent Ahead': 'Tiempo yendo por delante', Pace: 'Ritmo', 'Average Service Game': 'Juego de saque, de media', 'A point was played about every {a} seconds.': 'Se jugó un punto cada {a} segundos, más o menos.',
  'First serves in, set by set': 'Primeros saques dentro, set a set', 'First Set': 'Primer set', 'Second Set': 'Segundo set', 'Final Set': 'Tercer set', 'Third Set': 'Tercer set', 'Match Tie-Break': 'Súper tie-break',
  'One game was put in afterwards. Its points aren’t in these numbers.': 'Un juego se añadió después. Sus puntos no están en estas cifras.', '{a} games were put in afterwards. Their points aren’t in these numbers.': '{a} juegos se añadieron después. Sus puntos no están en estas cifras.',
  '{a} of {b}': '{a} de {b}', '{n} of {of}': '{n} de {of}', '{a}%': '{a}\u00a0%', 'Each on serve': 'Cada uno al saque', 'How each player served': 'Cómo sacó cada uno',
  'Best of three short sets': 'Al mejor de tres sets cortos', 'Best of three': 'Al mejor de tres', 'One short set': 'Un set corto', 'sudden-death deuce': 'punto decisivo en el 40 iguales',

  // being played
  Live: 'En directo', 'Final Score': 'Resultado final', Retired: 'Retirada', 'Not Finished': 'Sin terminar', 'Sudden Death': 'Punto decisivo', 'Tie-Break': 'Tie-break', 'About to Begin': 'A punto de empezar', 'In Play': 'En juego',
  won: 'victoria', serving: 'al saque', '1 game': '1 juego', '{n} games': '{n} juegos', advantage: 'ventaja',
  'No connection. Trying again.': 'Sin conexión. Volviendo a intentarlo.', 'Last heard at {time}': 'Última actualización a las {time}', 'The first point is on its way.': 'El primer punto está en camino.',
  'Each point comes here as it’s scored on Apple Watch. Afterwards this link shows the match.': 'Cada punto llega aquí en cuanto se anota en el Apple Watch. Después, este enlace muestra el partido.',

  // being played, as on television
  'Hear the Calls': 'Escuchar<span class="unseen"> al árbitro</span>', 'Calls On': '<span class="unseen">Sonido </span>Activado', 'Turn Them Off': 'Desactivar', 'Each new point is called aloud.': 'Cada nuevo punto se canta en voz alta, en inglés.', 'The calls are off.': 'El sonido está desactivado.', 'This browser won’t play the calls. Try again.': 'Este navegador no quiere reproducir el sonido. Vuelve a intentarlo.',
  'Full Screen': 'Pantalla completa', 'Exit Full Screen': 'Salir de pantalla completa', 'Full screen isn’t available here.': 'La pantalla completa no está disponible aquí.', 'Back to the Board': 'Volver al marcador',
  'As it’s played': 'Mientras se juega', 'Show All': 'Ver todo', 'Show Less': 'Ver menos', 'Show All Statistics': 'Ver todas las estadísticas', 'All Statistics': 'Todas las estadísticas', 'The match so far': 'El partido hasta ahora', 'Last {n} Points': 'Últimos {n} puntos',
  'Break Point': 'Bola de break', 'Set Point, {name}': (g) => `Bola de set, ${g.name}`, 'Match Point, {name}': (g) => `Bola de partido, ${g.name}`,
  '{name} has won the last {n} points.': '{name} ha ganado los últimos {n} puntos.', '{name} have won the last {n} points.': (g) => `${joined(g.name)} han ganado los últimos ${g.n} puntos.`,
  '{name} has won {n} of the last {of} points.': '{name} ha ganado {n} de los últimos {of} puntos.', '{name} have won {n} of the last {of} points.': (g) => `${joined(g.name)} han ganado ${g.n} de los últimos ${g.of} puntos.`,
  '{name} has saved {n} in this game.': '{name} ha salvado {n} en este juego.', '{name} have saved {n} in this game.': (g) => `${joined(g.name)} han salvado ${g.n} en este juego.`,
  '{name} has served {n} in this game.': '{name} lleva {n} en este juego.', '{name} have served {n} in this game.': (g) => `${joined(g.name)} llevan ${g.n} en este juego.`, '{name} served {n} in that game.': (g) => `${joined(g.name)} ${g.many ? 'hicieron' : 'hizo'} ${g.n} en ese juego.`,
  '{name} has hit {n} in this game.': '{name} lleva {n} en este juego.', '{name} have hit {n} in this game.': (g) => `${joined(g.name)} llevan ${g.n} en este juego.`, '{name} hit {n} in that game.': (g) => `${joined(g.name)} ${g.many ? 'hicieron' : 'hizo'} ${g.n} en ese juego.`,

  // your matches
  'Your Matches': 'Tus partidos', 'No Matches Yet': 'Aún no hay partidos', 'Score one with Umpire on Apple Watch. Signed in on iPhone, it comes here by itself.': 'Lleva el marcador de uno con Umpire en el Apple Watch. Con la sesión iniciada en el iPhone, llega aquí solo.',
  'This Match Isn’t Here': 'Este partido no está aquí', 'It may have been deleted.': 'Puede que se haya eliminado.', 'With {name}': 'Con {name}', Played: 'Jugados', Won: 'Ganados', 'On court': 'En pista', Everyone: 'Todos', All: 'Todos', Singles: 'Individuales', Doubles: 'Dobles',
  Matches: 'Partidos', Players: 'Jugadores', Shared: 'Compartido', 'Share Link': 'Compartir enlace', 'Heart rate, calories and distance stay on your iPhone. They’re never sent here.': 'La frecuencia cardíaca, las calorías y la distancia se quedan en tu iPhone. Nunca se envían aquí.',
  'Remove Match': 'Quitar partido', 'Delete Match': 'Eliminar partido',

  // your players
  'No Players Yet': 'Aún no hay jugadores', 'Once you’ve named who’s playing in Umpire, how you’ve done against each of them is here.': 'Cuando escribas en Umpire el nombre de quien juega, verás aquí tu historial contra cada rival.',
  '{won} won, {lost} lost': ({ won, lost }) => `${won} ${won === 1 ? 'ganado' : 'ganados'}, ${lost} ${lost === 1 ? 'perdido' : 'perdidos'}`, 'Matches won': 'Partidos ganados', 'of {n}': 'de {n}', 'Points won on serve': 'Puntos ganados al saque', 'Points won on serve, match by match: {list}': 'Puntos ganados al saque, partido a partido: {list}', 'On serve, over them all': 'Al saque, en todos ellos', 'Head to head': 'Cara a cara', 'Last time {score}': 'La última vez, {score}',
  'Playing with': 'En pareja con', '1 match together': '1 partido juntos', '{n} matches together': '{n} partidos juntos', 'Won and lost. Choose somebody to see every match you’ve played with them.': 'Ganados y perdidos. Elige a alguien para ver todos los partidos que habéis jugado.',
  Records: 'Récords', 'Longest Match': 'Partido más largo', 'Most Aces': 'Más aces', 'Most Winners': 'Más golpes ganadores', 'Best on Serve': 'Mejor al saque', 'Most First Serves In': 'Más primeros saques dentro', 'Most Points in a Row': 'Más puntos seguidos', 'Most Games in a Row': 'Más juegos seguidos', 'Break Points Saved': 'Bolas de break salvadas', 'Biggest Comeback': 'Mayor remontada', 'From {score}': 'Desde {score}',
  'Against {who}': (g) => `Contra ${to(g)}`, 'Won by {who}': (g) => `Ganado por ${to(g)}`,

  // a match from somebody's link
  'Yes, I’m {name}': 'Sí, soy {name}', 'Yes, That Was Me': 'Sí, era yo', 'An Opponent': 'Un rival', 'The Partner': 'La pareja', 'This match is with yours.': 'Este partido está con los tuyos.', 'See It There': 'Verlo allí',
  'Were you {name}?': '¿Eras {name}?', 'Were you on the other side?': '¿Estabas al otro lado?', 'Did you play in this?': '¿Jugaste este partido?', 'Keep the match with yours, seen from your side of the net.': 'Guarda el partido con los tuyos, visto desde tu lado de la red.', 'Choose who you were.': 'Elige quién eras.', 'Anyone with this link can see this match, and nothing else.': 'Quien tenga este enlace puede ver este partido, y nada más.',
  'This Link Doesn’t Work': 'Este enlace no funciona', 'That Didn’t Work': 'No ha funcionado', 'Try Again': 'Reintentar',

  // your account
  'Every match you score with Umpire, point by point, and how you’ve done against everyone you play.': 'Cada partido que llevas con Umpire, punto a punto, y tu historial contra cada rival.',
  'Sign In': 'Iniciar sesión', '{name}, your account': '{name}, tu cuenta', 'With your account of {app}. A passkey is all it needs: no email address, no password.': 'Con tu cuenta de {app}. Solo necesitas una llave de acceso: sin correo electrónico ni contraseña.', 'Sign In with a Passkey': 'Iniciar sesión con una llave de acceso', 'Create Account': 'Crear cuenta', 'Not Now': 'Ahora no', Done: 'OK',
  'This browser has no passkeys. Open this page in Safari or Chrome on a phone or computer with a screen lock.': 'Este navegador no puede usar llaves de acceso. Abre esta página en Safari o Chrome, en un móvil u ordenador con bloqueo de pantalla.',
  '{app} keeps your first name, your passkey and your matches. The {privacy} says how, and the {terms} apply.': '{app} guarda tu nombre, tu llave de acceso y tus partidos. La {privacy} dice cómo, y se aplican las {terms}.', 'Privacy Policy': 'Política de privacidad', 'Terms of Service': 'Condiciones del servicio',
  'First name': 'Nombre', 'Create with a Passkey': 'Crear con una llave de acceso', 'I Have an Account': 'Ya tengo una cuenta', 'Matches you score with Umpire come here by themselves once you’re signed in on iPhone.': 'Los partidos que llevas con Umpire llegan aquí solos cuando inicias sesión en el iPhone.',
  'Sign Out': 'Cerrar sesión', 'Delete Account': 'Eliminar cuenta', 'Delete Your Account?': '¿Eliminar tu cuenta?', 'Your account, its matches here and every link you’ve shared are deleted for good. Matches on your iPhone stay there.': 'Tu cuenta, los partidos que hay aquí y todos los enlaces que has compartido se eliminan para siempre. Los partidos de tu iPhone se quedan en él.', 'Keep Account': 'Conservar cuenta',
  'Share This Match': 'Compartir este partido', 'Anyone with the link sees this match and its numbers, with no account. Stop Sharing ends the link at once.': 'Quien tenga el enlace ve este partido y sus cifras, sin cuenta. Dejar de compartir anula el enlace al momento.', Link: 'Enlace', 'Show initials instead of names': 'Mostrar iniciales en lugar de nombres', 'Copy Link': 'Copiar enlace', 'Stop Sharing': 'Dejar de compartir',
  'Kept with your matches': 'Guardado con tus partidos', 'The link has stopped working': 'El enlace ha dejado de funcionar', 'Link copied': 'Enlace copiado', 'Copy the link above.': 'Copia el enlace de arriba.', 'Match deleted': 'Partido eliminado',
  'Remove This Match?': '¿Quitar este partido?', 'Delete This Match?': '¿Eliminar este partido?', 'It leaves your matches. Whoever scored it keeps theirs.': 'Deja de estar entre tus partidos. Quien llevó el marcador conserva el suyo.', 'It’s deleted here and on your iPhone, and its link stops working. This can’t be undone.': 'Se elimina aquí y en tu iPhone, y su enlace deja de funcionar. Esto no se puede deshacer.', 'Keep Match': 'Conservar partido',

  // what goes wrong
  'The server couldn’t be reached. Check your connection and try again.': 'No se ha podido conectar con el servidor. Comprueba tu conexión y vuelve a intentarlo.', 'That was a lot at once. Wait a minute and try again.': 'Han sido muchas cosas a la vez. Espera un minuto y vuelve a intentarlo.', 'Something went wrong on the server. Try again in a moment.': 'Algo ha fallado en el servidor. Vuelve a intentarlo en un momento.',
  'The passkey couldn’t be used. Try again.': 'No se ha podido usar la llave de acceso. Vuelve a intentarlo.',
  'You’re signed out. Sign in to see your matches.': 'Tu sesión se ha cerrado. Inicia sesión para ver tus partidos.', 'Type your first name.': 'Escribe tu nombre.', 'The passkey couldn’t be checked. Try again.': 'No se ha podido comprobar la llave de acceso. Vuelve a intentarlo.', 'That passkey isn’t for an account here. Choose another, or create an account.': 'Esa llave de acceso no es de una cuenta de aquí. Elige otra o crea una cuenta.',
  'This link has been stopped, or it isn’t whole. Ask whoever sent it for a new one.': 'Este enlace se ha anulado o no está completo. Pide uno nuevo a quien te lo envió.', 'That match isn’t here any more.': 'Ese partido ya no está aquí.', 'It can be kept once it’s over.': 'Se puede guardar cuando termine.', 'This match is already yours.': 'Este partido ya es tuyo.', 'Say which of the players you were.': 'Di cuál de los jugadores eras.',
  'There’s nothing here.': 'Aquí no hay nada.', 'That came from another site.': 'Eso ha llegado de otro sitio web.', 'That’s too much at once.': 'Es demasiado a la vez.', 'That match couldn’t be read.': 'No se ha podido leer ese partido.', 'That couldn’t be read.': 'No se ha podido leer.',
};

/* A match being played, in a sentence as each game ends (src/core/sofar.js ENGLISH has the same). */
const NTH = ['primer', 'segundo', 'tercer'];
const one = (W, is, are) => (W.many ? are : is);
const live = {
  name: joined,
  set: (W, k, h, level) => `${W.is} ${one(W, 'se lleva', 'se llevan')} el ${NTH[k]} set${{ tie: () => ' en el tie-break', run: () => ` con ${n(h.n)} juegos seguidos`, score: () => ` por ${h.score}` }[h.k]()}${level ? ` e ${one(W, 'iguala', 'igualan')} el partido` : ''}.`,
  game: (W, act, at) => {
    const holds = one(W, 'mantiene el saque', 'mantienen el saque');
    const did = act.k === 'back' ? one(W, 'devuelve la rotura', 'devuelven la rotura') : act.k === 'break' ? `${one(W, 'rompe', 'rompen')} el saque${act.love ? ' en blanco' : ''}`
      : act.saved ? `${one(W, 'salva', 'salvan')} ${several(act.saved, 'bola de break', 'bolas de break', FEMALE)}, ${holds}` : `${holds}${act.love ? ' en blanco' : act.deuces ? ` tras pasar ${act.deuces > 1 ? `${n(act.deuces, FEMALE)} veces ` : ''}por iguales` : ''}`;
    return `${W.is} ${did}${at.k === 'level' ? ` y ${one(W, 'pone', 'ponen')} el ${at.n}–${at.n}` : at.k === 'leads' ? ` y ${one(W, 'se pone', 'se ponen')} ${at.score} arriba` : `, pero ${one(W, 'sigue', 'siguen')} ${at.score} abajo`}.`;
  },
  stands: (W, [a, b], k) => (a === b ? (k == null ? `Van ${a}–${b}.` : `El ${NTH[k]} set va ${a}–${b}.`) : `${W[a > b ? 0 : 1].is} ${one(W[a > b ? 0 : 1], 'va', 'van')} por delante${k == null ? '' : ` en el ${NTH[k]} set`}, ${Math.max(a, b)}–${Math.min(a, b)}.`),
  first: (W, score, tie) => `${W.is} ${one(W, 'ganó', 'ganaron')} el primer set${tie ? ' en el tie-break,' : ''} por ${score}.`,
  each: (W, score, X, theirs) => (W ? `Un set por lado: ${W.is} ${one(W, 'ganó', 'ganaron')} el primero por ${score} ${and(X.is)} ${X.is} el segundo por ${theirs}.` : 'Un set por lado.'),
  up: (W, score) => `${W.is} ${one(W, 'va', 'van')} un set arriba, por ${score}.`,
  comeback: (W, score, x) => `Tras ir ${score} abajo, ${W.is} ${one(W, 'ha', 'han')} ganado ${n(x)} juegos seguidos.`,
  run: (W, x) => `${W.is} ${one(W, 'ha', 'han')} ganado ${n(x)} juegos seguidos.`,
  held: (k) => (k ? `Nadie ha perdido el saque en el ${NTH[k]} set.` : 'Nadie ha perdido el saque todavía.'),
  only: (W, k) => `${W.is} ${one(W, 'tiene', 'tienen')} la única rotura ${k == null ? 'hasta ahora' : 'del set'}.`,
  traded: (x, k) => `${several(x, 'rotura', 'roturas', FEMALE)} por lado${k == null ? '' : ` en el ${NTH[k]} set`}.`,
  tie: (k) => `Un tie-break decide el ${k == null ? 'partido' : `${NTH[k]} set`}.`,
  matchTie: () => 'Un súper tie-break decide el partido, a diez puntos.',
  begins: (W, k) => (k === 2 ? `Todo queda para el tercer set, con ${W.is} al saque.` : `${W.is} ${one(W, 'saca', 'sacan')} primero en el ${NTH[k]} set.`),
  forMatch: (W) => `${W.is} ${one(W, 'saca', 'sacan')} para ganar el partido.`,
  forSet: (W, k) => `${W.is} ${one(W, 'saca', 'sacan')} para ganar el ${NTH[k]} set.`,
  toStay: (W) => `${W.is} ${one(W, 'saca', 'sacan')} para seguir en el partido.`,
  toSave: (W, k) => `${W.is} ${one(W, 'saca', 'sacan')} para salvar el ${NTH[k]} set.`,
  toLevel: (W, k) => `${W.is} ${one(W, 'saca', 'sacan')} para igualar el ${k == null ? 'partido' : `${NTH[k]} set`}.`,
  serves: (W, at) => `${W.is} ${one(W, 'saca', 'sacan')} ahora, ${at.k === 'level' ? `con ${at.n}–${at.n}` : `${at.score} ${at.k === 'leads' ? 'arriba' : 'abajo'}`}.`,
};

export default { strings, voice, live };
