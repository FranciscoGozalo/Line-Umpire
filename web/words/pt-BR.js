/* The website's words in Brazilian Portuguese: `strings`, each under the English it stands for (site/tongue.js t), and `voice`, how a match's
   summary is put (src/core/wording.js ENGLISH has the same sentences). Written for the ear, never word for word. A string with a number or
   a player in it may be a function of them, where the words around them change. The first page's words are first.pt-BR.json, and the pages to
   read are in ../pages/pt-BR/. */
const MALE = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
const FEMALE = ['zero', 'uma', 'duas', ...MALE.slice(3)];
const n = (x, words = MALE) => words[x] || String(x);
const several = (x, one, many, words) => `${n(x, words)} ${x === 1 ? one : many}`;
const v = (W, one, many) => (W.many ? many : one);
const how = (h) => (h ? ` ${{
  down: () => `com uma virada a partir de ${h.from.join('–')}`,
  tiebreak: () => 'no tie-break',
  love: () => 'sem nenhum game perdido',
  run: () => `com ${n(h.n)} games seguidos`,
  only: () => 'com uma única quebra de saque',
  breaks: () => `com ${n(h.mine, FEMALE)} quebras de saque contra ${h.theirs ? n(h.theirs, FEMALE) : 'nenhuma'}`,
}[h.k]()}` : '');
const last = (third) => (third.tie ? `o super tie-break, por ${third.tie.join('–')}` : `o terceiro${how(third.how)}`);
// who does it, and what: nothing before the verb where the sentence before was of the same side
const s = (W, words) => (W.is ? `${W.is} ${words}` : words);
// "aproveitou três dos sete break points que teve"
const chance = (W, { won, of }, what = '') => {
  const had = `que ${v(W, 'teve', 'tiveram')}`;
  const took = v(W, 'aproveitou', 'aproveitaram');
  if (of === 1) return `${won ? '' : 'não '}${took} o único${what && ' break point'} ${had}`;
  if (won === of) return `${took} os ${n(of)}${what} ${had}`;
  return `${won ? `${took} ${n(won)}` : `não ${took} nenhum`} dos ${n(of)}${what} ${had}`;
};
const BREAKS = ' break points';
// a pair in a sentence: "Priya e Callum venceram"
const joined = (name) => name.replace(' & ', ' e ');

const voice = {
  sides: (names, doubles) => names.map((name, side) => (name ? { is: name.replace(' & ', ' e '), many: name.includes(' & ') }
    : side ? { is: doubles ? 'seus adversários' : 'seu adversário', many: doubles } : { is: doubles ? 'vocês' : 'você', many: doubles, you: true })),
  // name: said again where the sentence before may have ended on the other side, whose figure it would be taken for
  again: (W) => ({ ...W, is: '', name: W.is }),
  lasted: (m) => (m < 60 ? several(m, 'minuto', 'minutos') : [several(Math.floor(m / 60), 'hora', 'horas', FEMALE), m % 60 ? several(m % 60, 'minuto', 'minutos') : ''].filter(Boolean).join(' e ')),

  beat: (A, B, score, time, h) => `${A.is} ${v(A, 'venceu', 'venceram')} ${B.is} por ${score} em ${time}${h ? `,${how(h)}` : ''}`,
  retired: (A, B, score, time) => `${A.is} ${v(A, 'venceu', 'venceram')} porque ${B.is} não ${v(B, 'pôde', 'puderam')} continuar, com o placar em ${score} depois de ${time}`,
  leading: (X, Y, score, time) => `o jogo parou depois de ${time}, com ${X.is} na frente de ${Y.is} por ${score}`,
  level: (X, Y, score, time) => `o jogo parou depois de ${time}, empatado em ${score}`,
  both: (h0, h1) => (h0 && h1 ? [`o primeiro set veio${how(h0)}, e o segundo${how(h1)}`] : h0 || h1 ? [`o ${h0 ? 'primeiro' : 'segundo'} set veio${how(h0 || h1)}`] : []),
  turned: (X, h0, Y, h1, third) => [`${X.is} ${v(X, 'levou', 'levaram')} o primeiro set${how(h0)}`, `${Y.is} ${v(Y, 'ganhou', 'ganharam')} o segundo${how(h1)} e depois ${last(third)}`],
  shared: (X, h0, Y, h1, Z, third) => [`${X.is} ${v(X, 'levou', 'levaram')} o primeiro set${how(h0)}, e ${Y.is}, o segundo${how(h1)}`, `${Z.is} ${v(Z, 'ganhou', 'ganharam')} ${last(third)}`],
  had: (X, h0, Y, h1) => (!Y ? `${X.is} ${v(X, 'tinha', 'tinham')} levado o primeiro set${how(h0)}` : X === Y ? `${X.is} ${v(X, 'tinha', 'tinham')} levado os dois primeiros sets` : `${X.is} ${v(X, 'tinha', 'tinham')} levado o primeiro set${how(h0)}, e ${Y.is}, o segundo${how(h1)}`),
  saved: (B, A, x) => `${B.is} ${v(B, 'teve', 'tiveram')} ${several(x, 'match point', 'match points')}, e ${A.is} ${x === 1 ? `o ${v(A, 'salvou', 'salvaram')}` : `${v(A, 'salvou', 'salvaram')} ${x === 2 ? 'os dois' : 'todos'}`}`,
  finished: (A, x) => `${A.is} ${v(A, 'precisou', 'precisaram')} de ${several(x, 'match point', 'match points')} para fechar a partida`,

  even: (x, over) => (over ? `cada lado ganhou ${x} pontos, então a única diferença foi a hora em que vieram` : `cada lado tinha ganhado ${x} pontos`),
  stillLost: (W, own, theirs) => s(W, `${v(W, 'ganhou', 'ganharam')} mais pontos, ${own} a ${theirs}, e mesmo assim ${v(W, 'perdeu', 'perderam')}`),
  close: (x, most, least) => `só ${x === 1 ? 'um ponto separou' : `${n(x)} pontos separaram`} os dois lados, ${most} a ${least}`,
  points: [(W, x, of) => s(W, `${v(W, 'ganhou', 'ganharam')} ${x} dos ${of} pontos`)],
  neverLost: (W, x) => s(W, `nunca ${v(W, 'perdeu', 'perderam')} o saque, e ${v(W, 'salvou', 'salvaram')} ${x === 1 ? 'o único break point' : `os ${n(x)} break points`} que ${v(W, 'enfrentou', 'enfrentaram')}`),
  noChance: (W, A, r) => s(W, `não ${v(W, 'teve', 'tiveram')} nenhum break point, e ${A.is} ${chance(A, r)}`),
  otherEnd: [(W, r) => `na devolução, ${s(W, chance(W, r, BREAKS))}`],
  chances: [(W, r, B, q) => `${s(W, chance(W, r, BREAKS))}, e ${B.is} ${chance(B, q)}`],
  onServe: (W, x, B, y) => `no saque, ${W.is} ${v(W, 'ganhou', 'ganharam')} ${x}% dos pontos, e ${B.is}, ${y}%`,
  bothServed: (A, x, B, y) => `no saque foi quase igual: ${x}% dos pontos para ${A.is} e ${y}% para ${B.is}`,
  winners: [(W, x, B, y) => `${W.name || W.is} ${v(W, 'acertou', 'acertaram')} ${several(x, 'winner', 'winners')}, e ${B.is}, ${y ? n(y) : 'nenhum'}`],
  doubles: [(W, x) => `${W.name || W.is} ${v(W, 'cometeu', 'cometeram')} ${several(x, 'dupla falta', 'duplas faltas', FEMALE)}`],
  deuces: (W, x, of) => `dos ${n(of)} games que foram a iguais, ${W.is} ${v(W, 'ganhou', 'ganharam')} ${n(x)}`,
  big: (W, x, of) => `em 30 iguais e 40 iguais, ${W.is} ${v(W, 'ganhou', 'ganharam')} ${n(x)} dos ${n(of)} pontos`,
  streak: (W, x) => `em certo momento, ${W.is} ${v(W, 'ganhou', 'ganharam')} ${n(x)} pontos seguidos`,
  longest: (W, points, x) => `o game mais longo teve ${points} pontos, passou ${several(x, 'vez', 'vezes', FEMALE)} por iguais e ficou com ${W.is}`,
};

const two = (name) => name.replace(' & ', ' e '); // a pair in a sentence
const strings = {
  // the two sides
  You: 'Você', Us: 'Vocês', Them: ({ doubles }) => (doubles ? 'Adversários' : 'Adversário'),
  you: 'você', us: 'vocês', them: ({ doubles }) => (doubles ? 'seus adversários' : 'seu adversário'),
  v: 'x', 'Pair {n}': 'Dupla {n}', 'Player {n}': 'Jogador {n}',
  '{name} won': ({ name, side, named, many, doubles }) => (named ? `${joined(name)} ${many ? 'venceram' : 'venceu'}` : side ? (doubles ? 'Seus adversários venceram' : 'Seu adversário venceu') : doubles ? 'Vocês venceram' : 'Você venceu'),

  // a match in a sentence
  'Not finished.': 'Não terminada.', '{who} couldn’t go on.': ({ who, many }) => `${joined(who)} não ${many ? 'puderam' : 'pôde'} continuar.`,
  'From a set down': 'De virada, depois de perder o primeiro set', 'In a match tie-break': 'No super tie-break', 'In a final set': 'No terceiro set', 'In a tie-break': 'No tie-break', 'In one set': 'Em um set', 'In straight sets': 'Em sets diretos',
  'with one match point saved': 'com um match point salvo', 'with {n} match points saved': ({ count }) => `com ${n(count)} match points salvos`, 'with fewer points won': 'com menos pontos ganhos',
  'after trailing {score} in the {set}': 'depois de estar perdendo por {score} no {set}', 'after trailing {score}': 'depois de estar perdendo por {score}', 'never behind': 'sem nunca ficar atrás',
  'first set': 'primeiro set', 'second set': 'segundo set', 'final set': 'terceiro set', set: 'set', 'match tie-break': 'super tie-break',
  Moments: 'Momentos', Comeback: 'Virada', '{name}, from {score} down in the {set}': '{name}, saindo de {score} no {set}', 'Longest Game': 'Game mais longo', '{n} points': '{n} pontos', 'At {score} in the {set}': 'Com {score} no {set}',
  'Longest Run': 'Maior sequência', '{n} in a row': '{n} seguidos', 'Points won by {who}': ({ who }) => `Pontos ganhos por ${joined(who)}`, 'Match Points Saved': 'Match points salvos', 'By {who}': ({ who }) => `Por ${joined(who)}`,

  // its line
  '{match}, live': '{match}, ao vivo', 'Follow every point in your browser. No app needed.': 'Acompanhe cada ponto no navegador. Não precisa de app.',
  'See how it was won, game by game.': 'Veja como foi a vitória, game a game.', 'See how it went, game by game.': 'Veja como foi, game a game.',
  'Point by point': 'Ponto a ponto', 'The match point by point': 'A partida ponto a ponto', 'The match so far, point by point': 'A partida até aqui, ponto a ponto',
  '{a} points behind': '{a} pontos atrás', '{a} points ahead': '{a} pontos na frente', '{a} match point': '{a} match point', '{a} match points': '{a} match points', saved: 'salvos', 'saved, one': 'salvo',
  'First set': 'Primeiro set', 'Second set': 'Segundo set', 'Third set': 'Terceiro set', '1st': '1º', '2nd': '2º', '3rd': '3º', 'Tie-break': 'Tie-break', TB: 'TB', 'Match tie-break': 'Super tie-break', 'Pro set': 'Pro set', 'One set': 'Um set',
  'Ad in': 'Vantagem a favor', 'Ad out': 'Vantagem contra',

  // its numbers
  'Points Won': 'Pontos ganhos', 'Points Won on Serve': 'Pontos ganhos no saque', 'Break Points Won': 'Break points ganhos', Aces: 'Aces', Winners: 'Winners',
  'First Serves In': 'Primeiros saques certos', 'Won on First Serve': 'Ganhos no primeiro saque', 'Won on Second Serve': 'Ganhos no segundo saque', Faults: 'Faltas', 'Double Faults': 'Duplas faltas', 'Service Games Held': 'Games de saque confirmados',
  'When it mattered': 'Nas horas decisivas', 'Won at Deuce or 30–All': 'Pontos ganhos em iguais ou 30–30', 'Deuce Games Won': 'Games ganhos após iguais', 'Sudden-Death Deuces Won': 'Pontos decisivos ganhos', 'Set Points Won': 'Set points ganhos', 'Match Points Won': 'Match points ganhos',
  'Serving under pressure': 'Saque sob pressão', 'Pressure means break points and deuce. Double Faults shows how many were served under it.': 'Pressão quer dizer break points e iguais. Duplas faltas mostra quantas foram cometidas nessas horas.', 'On Other Points': 'Nos outros pontos',
  'Game by game': 'Game a game', 'Won After First Point': 'Ganhos após o primeiro ponto', 'Won After First Point is the share of games won after winning the first point.': 'Ganhos após o primeiro ponto: a parte dos games ganhos depois de vencer o primeiro ponto.', 'Won to Love': 'Games ganhos de zero', 'Won from Love–Forty': 'Games ganhos a partir de 0–40', 'Held After a Break': 'Saque confirmado após quebrar', 'Broke Straight Back': 'Quebra devolvida na hora',
  'In a row': 'Em sequência', 'Most Points': 'Mais pontos', 'Most Games': 'Mais games', 'Time Spent Ahead': 'Tempo na frente', Pace: 'Ritmo', 'Average Service Game': 'Game de saque, em média', 'A point was played about every {a} seconds.': 'Um ponto foi jogado a cada {a} segundos, mais ou menos.',
  'First serves in, set by set': 'Primeiros saques certos, set a set', 'First Set': 'Primeiro set', 'Second Set': 'Segundo set', 'Final Set': 'Terceiro set', 'Third Set': 'Terceiro set', 'Match Tie-Break': 'Super tie-break',
  'One game was put in afterwards. Its points aren’t in these numbers.': 'Um game foi acrescentado depois. Os pontos dele não entram nestes números.', '{a} games were put in afterwards. Their points aren’t in these numbers.': '{a} games foram acrescentados depois. Os pontos deles não entram nestes números.',
  '{a} of {b}': '{a} de {b}', '{n} of {of}': '{n} de {of}', '{a}%': '{a}%', 'Each on serve': 'Cada um no saque', 'How each player served': 'Como cada um sacou',
  'Best of three short sets': 'Melhor de três sets curtos', 'Best of three': 'Melhor de três', 'One short set': 'Um set curto', 'sudden-death deuce': 'ponto decisivo no 40 iguais',

  // being played
  Live: 'Ao vivo', 'Final Score': 'Placar final', Retired: 'Desistência', 'Not Finished': 'Não terminada', 'Sudden Death': 'Ponto decisivo', 'Tie-Break': 'Tie-break', 'About to Begin': 'Prestes a começar', 'In Play': 'Em jogo',
  won: 'vitória', serving: 'sacando', '1 game': '1 game', '{n} games': '{n} games', advantage: 'vantagem',
  'No connection. Trying again.': 'Sem conexão. Tentando de novo.', 'Last heard at {time}': 'Última atualização às {time}', 'The first point is on its way.': 'O primeiro ponto está a caminho.',
  'Each point comes here as it’s scored on Apple Watch. Afterwards this link shows the match.': 'Cada ponto chega aqui assim que é marcado no Apple Watch. Depois, este link mostra a partida.',

  // being played, as on television
  'Hear the Calls': 'Ouvir o juiz', 'Calls On': 'Som ligado', 'Turn Them Off': 'Desligar', 'Each new point is called aloud.': 'Cada novo ponto é anunciado em voz alta, em inglês.', 'The calls are off.': 'O som está desligado.', 'This browser won’t play the calls. Try again.': 'Este navegador não quer tocar o som. Tente de novo.',
  'Full Screen': 'Tela cheia', 'Exit Full Screen': 'Sair da tela cheia', 'Full screen isn’t available here.': 'A tela cheia não está disponível aqui.', 'Back to the Board': 'Voltar ao placar',
  'As it’s played': 'Enquanto é jogada', 'Show All': 'Ver tudo', 'Show Less': 'Ver menos', 'Show All Statistics': 'Ver todas as estatísticas', 'All Statistics': 'Todas as estatísticas', 'The match so far': 'A partida até agora', 'Last {n} Points': 'Últimos {n} pontos',
  'Break Point': 'Break point', 'Set Point, {name}': (g) => `Set point, ${g.name}`, 'Match Point, {name}': (g) => `Match point, ${g.name}`,
  '{name} has won the last {n} points.': '{name} ganhou os últimos {n} pontos.', '{name} have won the last {n} points.': (g) => `${two(g.name)} ganharam os últimos ${g.n} pontos.`,
  '{name} has won {n} of the last {of} points.': '{name} ganhou {n} dos últimos {of} pontos.', '{name} have won {n} of the last {of} points.': (g) => `${two(g.name)} ganharam ${g.n} dos últimos ${g.of} pontos.`,
  '{name} has saved {n} in this game.': '{name} salvou {n} neste game.', '{name} have saved {n} in this game.': (g) => `${two(g.name)} salvaram ${g.n} neste game.`,
  '{name} has served {n} in this game.': '{name} já tem {n} neste game.', '{name} have served {n} in this game.': (g) => `${two(g.name)} já têm ${g.n} neste game.`, '{name} served {n} in that game.': (g) => `${two(g.name)} ${g.many ? 'fizeram' : 'fez'} ${g.n} naquele game.`,
  '{name} has hit {n} in this game.': '{name} já tem {n} neste game.', '{name} have hit {n} in this game.': (g) => `${two(g.name)} já têm ${g.n} neste game.`, '{name} hit {n} in that game.': (g) => `${two(g.name)} ${g.many ? 'fizeram' : 'fez'} ${g.n} naquele game.`,

  // your matches
  'Your Matches': 'Suas partidas', 'No Matches Yet': 'Nenhuma partida ainda', 'Score one with Umpire on Apple Watch. Signed in on iPhone, it comes here by itself.': 'Registre uma com o Umpire no Apple Watch. Com a sua conta no iPhone, ela vem para cá sozinha.',
  'This Match Isn’t Here': 'Esta partida não está aqui', 'It may have been deleted.': 'Ela pode ter sido apagada.', 'With {name}': 'Com {name}', Played: 'Jogadas', Won: 'Vencidas', 'On court': 'Em quadra', Everyone: 'Todo mundo', All: 'Todas', Singles: 'Simples', Doubles: 'Duplas',
  Matches: 'Partidas', Players: 'Jogadores', Shared: 'Compartilhada', 'Share Link': 'Compartilhar link', 'Heart rate, calories and distance stay on your iPhone. They’re never sent here.': 'Frequência cardíaca, calorias e distância ficam no seu iPhone. Nunca são enviadas para cá.',
  'Remove Match': 'Remover partida', 'Delete Match': 'Apagar partida',

  // your players
  'No Players Yet': 'Nenhum jogador ainda', 'Once you’ve named who’s playing in Umpire, how you’ve done against each of them is here.': 'Quando você escrever no Umpire o nome de quem joga, seu histórico contra cada adversário aparece aqui.',
  '{won} won, {lost} lost': ({ won, lost }) => `${won} ${won === 1 ? 'vencida' : 'vencidas'}, ${lost} ${lost === 1 ? 'perdida' : 'perdidas'}`, 'Matches won': 'Partidas vencidas', 'of {n}': 'de {n}', 'Points won on serve': 'Pontos ganhos no saque', 'Points won on serve, match by match: {list}': 'Pontos ganhos no saque, partida a partida: {list}', 'On serve, over them all': 'No saque, em todas elas', 'Head to head': 'Confrontos', 'Last time {score}': 'Na última, {score}',
  'Playing with': 'Jogando com', '1 match together': '1 partida juntos', '{n} matches together': '{n} partidas juntos', 'Won and lost. Choose somebody to see every match you’ve played with them.': 'Vencidas e perdidas. Escolha alguém para ver todas as partidas que vocês jogaram.',
  Records: 'Recordes', 'Longest Match': 'Partida mais longa', 'Most Aces': 'Mais aces', 'Most Winners': 'Mais winners', 'Best on Serve': 'Melhor no saque', 'Most First Serves In': 'Mais primeiros saques certos', 'Most Points in a Row': 'Mais pontos seguidos', 'Most Games in a Row': 'Mais games seguidos', 'Break Points Saved': 'Break points salvos', 'Biggest Comeback': 'Maior virada', 'From {score}': 'De {score}',
  'Against {who}': ({ who }) => `Contra ${joined(who)}`, 'Won by {who}': ({ who }) => `Ganho por ${joined(who)}`,

  // a match from somebody's link
  'Yes, I’m {name}': 'Sim, eu sou {name}', 'Yes, That Was Me': 'Sim, era eu', 'An Opponent': 'Um adversário', 'The Partner': 'O parceiro', 'This match is with yours.': 'Esta partida está com as suas.', 'See It There': 'Ver lá',
  'Were you {name}?': 'Você era {name}?', 'Were you on the other side?': 'Você estava do outro lado?', 'Did you play in this?': 'Você jogou esta partida?', 'Keep the match with yours, seen from your side of the net.': 'Guarde a partida com as suas, vista do seu lado da rede.', 'Choose who you were.': 'Escolha quem você era.', 'Anyone with this link can see this match, and nothing else.': 'Quem tiver este link vê esta partida, e nada mais.',
  'This Link Doesn’t Work': 'Este link não funciona', 'That Didn’t Work': 'Não funcionou', 'Try Again': 'Tentar novamente',

  // your account
  'Every match you score with Umpire, point by point, and how you’ve done against everyone you play.': 'Cada partida registrada no Umpire, ponto a ponto, e seu histórico contra cada adversário.',
  'Sign In': 'Entrar', '{name}, your account': '{name}, sua conta', 'With your account of {app}. A passkey is all it needs: no email address, no password.': 'Com a sua conta do {app}. Só precisa de uma chave-senha: sem e-mail, sem senha.', 'Sign In with a Passkey': 'Entrar com uma chave-senha', 'Create Account': 'Criar conta', 'Not Now': 'Agora não', Done: 'OK',
  'This browser has no passkeys. Open this page in Safari or Chrome on a phone or computer with a screen lock.': 'Este navegador não pode usar chaves-senha. Abra esta página no Safari ou no Chrome, num celular ou computador com bloqueio de tela.',
  '{app} keeps your first name, your passkey and your matches. The {privacy} says how, and the {terms} apply.': 'O {app} guarda seu primeiro nome, sua chave-senha e suas partidas. A {privacy} diz como, e valem os {terms}.', 'Privacy Policy': 'Política de privacidade', 'Terms of Service': 'Termos de serviço',
  'First name': 'Primeiro nome', 'Create with a Passkey': 'Criar com uma chave-senha', 'I Have an Account': 'Já tenho uma conta', 'Matches you score with Umpire come here by themselves once you’re signed in on iPhone.': 'As partidas registradas no Umpire vêm para cá sozinhas quando você entra na sua conta no iPhone.',
  'Sign Out': 'Sair', 'Delete Account': 'Apagar conta', 'Delete Your Account?': 'Apagar sua conta?', 'Your account, its matches here and every link you’ve shared are deleted for good. Matches on your iPhone stay there.': 'Sua conta, as partidas que estão aqui e todos os links que você compartilhou são apagados para sempre. As partidas do seu iPhone ficam nele.', 'Keep Account': 'Manter conta',
  'Share This Match': 'Compartilhar esta partida', 'Anyone with the link sees this match and its numbers, with no account. Stop Sharing ends the link at once.': 'Quem tiver o link vê esta partida e os números dela, sem conta. Parar de compartilhar encerra o link na hora.', Link: 'Link', 'Show initials instead of names': 'Mostrar iniciais no lugar dos nomes', 'Copy Link': 'Copiar link', 'Stop Sharing': 'Parar de compartilhar',
  'Kept with your matches': 'Guardada com as suas partidas', 'The link has stopped working': 'O link deixou de funcionar', 'Link copied': 'Link copiado', 'Copy the link above.': 'Copie o link acima.', 'Match deleted': 'Partida apagada',
  'Remove This Match?': 'Remover esta partida?', 'Delete This Match?': 'Apagar esta partida?', 'It leaves your matches. Whoever scored it keeps theirs.': 'Ela sai das suas partidas. Quem marcou o placar continua com a partida.', 'It’s deleted here and on your iPhone, and its link stops working. This can’t be undone.': 'Ela é apagada aqui e no seu iPhone, e o link dela deixa de funcionar. Isso não pode ser desfeito.', 'Keep Match': 'Manter partida',

  // what goes wrong
  'The server couldn’t be reached. Check your connection and try again.': 'Não foi possível falar com o servidor. Verifique sua conexão e tente de novo.', 'That was a lot at once. Wait a minute and try again.': 'Foi muita coisa de uma vez. Espere um minuto e tente de novo.', 'Something went wrong on the server. Try again in a moment.': 'Algo deu errado no servidor. Tente de novo daqui a pouco.',
  'The passkey couldn’t be used. Try again.': 'Não foi possível usar a chave-senha. Tente de novo.',
  'You’re signed out. Sign in to see your matches.': 'Sua sessão terminou. Entre para ver suas partidas.', 'Type your first name.': 'Escreva seu primeiro nome.', 'The passkey couldn’t be checked. Try again.': 'Não foi possível verificar a chave-senha. Tente de novo.', 'That passkey isn’t for an account here. Choose another, or create an account.': 'Essa chave-senha não é de uma conta daqui. Escolha outra ou crie uma conta.',
  'This link has been stopped, or it isn’t whole. Ask whoever sent it for a new one.': 'Este link foi encerrado ou não está completo. Peça um novo a quem o enviou.', 'That match isn’t here any more.': 'Essa partida não está mais aqui.', 'It can be kept once it’s over.': 'Ela pode ser guardada quando terminar.', 'This match is already yours.': 'Esta partida já é sua.', 'Say which of the players you were.': 'Diga qual dos jogadores você era.',
  'There’s nothing here.': 'Não há nada aqui.', 'That came from another site.': 'Isso veio de outro site.', 'That’s too much at once.': 'É muita coisa de uma vez.', 'That match couldn’t be read.': 'Não foi possível ler essa partida.', 'That couldn’t be read.': 'Não foi possível ler isso.',
};

/* A match being played, in a sentence as each game ends (src/core/sofar.js ENGLISH has the same). */
const NTH = ['primeiro', 'segundo', 'terceiro'];
const live = {
  name: (words) => words.replace(' & ', ' e '),
  set: (W, k, h, level) => `${W.is} ${v(W, 'leva', 'levam')} o ${NTH[k]} set${{ tie: () => ' no tie-break', run: () => ` com ${n(h.n)} games seguidos`, score: () => ` por ${h.score}` }[h.k]()}${level ? ` e ${v(W, 'empata', 'empatam')} a partida` : ''}.`,
  game: (W, act, at) => {
    const holds = v(W, 'confirma o saque', 'confirmam o saque');
    const did = act.k === 'back' ? v(W, 'devolve a quebra', 'devolvem a quebra') : act.k === 'break' ? `${v(W, 'quebra', 'quebram')} o saque${act.love ? ' sem perder ponto' : ''}`
      : act.saved ? `${v(W, 'salva', 'salvam')} ${several(act.saved, 'break point', 'break points')}, ${holds}` : `${holds}${act.love ? ' sem perder ponto' : act.deuces ? ` depois de passar ${act.deuces > 1 ? `${n(act.deuces, FEMALE)} vezes ` : ''}por iguais` : ''}`;
    return `${W.is} ${did}${at.k === 'level' ? ` e ${v(W, 'empata', 'empatam')} em ${at.n}–${at.n}` : at.k === 'leads' ? ` e ${v(W, 'lidera', 'lideram')} por ${at.score}` : `, mas ${v(W, 'segue', 'seguem')} atrás, ${at.score}`}.`;
  },
  stands: (W, [a, b], k) => (a === b ? (k == null ? `Está ${a}–${b}.` : `O ${NTH[k]} set está ${a}–${b}.`) : `${W[a > b ? 0 : 1].is} ${v(W[a > b ? 0 : 1], 'lidera', 'lideram')}${k == null ? '' : ` o ${NTH[k]} set`} por ${Math.max(a, b)}–${Math.min(a, b)}.`),
  first: (W, score, tie) => `${W.is} ${v(W, 'ganhou', 'ganharam')} o primeiro set${tie ? ' no tie-break,' : ''} por ${score}.`,
  each: (W, score, X, other) => (W ? `Um set para cada lado: ${W.is} ${v(W, 'ganhou', 'ganharam')} o primeiro por ${score}, e ${X.is}, o segundo por ${other}.` : 'Um set para cada lado.'),
  up: (W, score) => `${W.is} ${v(W, 'está', 'estão')} um set à frente, por ${score}.`,
  comeback: (W, score, x) => `Depois de estar perdendo por ${score}, ${W.is} ${v(W, 'ganhou', 'ganharam')} ${n(x)} games seguidos.`,
  run: (W, x) => `${W.is} ${v(W, 'ganhou', 'ganharam')} ${n(x)} games seguidos.`,
  held: (k) => (k ? `Ninguém perdeu o saque no ${NTH[k]} set.` : 'Ninguém perdeu o saque ainda.'),
  only: (W, k) => `${W.is} ${v(W, 'tem', 'têm')} a única quebra ${k == null ? 'até agora' : 'do set'}.`,
  traded: (x, k) => `${several(x, 'quebra', 'quebras', FEMALE)} para cada lado${k == null ? '' : ` no ${NTH[k]} set`}.`,
  tie: (k) => `Um tie-break decide ${k == null ? 'a partida' : `o ${NTH[k]} set`}.`,
  matchTie: () => 'Um super tie-break decide a partida, até dez.',
  begins: (W, k) => (k === 2 ? `Tudo fica para o terceiro set, com ${W.is} no saque.` : `${W.is} ${v(W, 'saca', 'sacam')} primeiro no ${NTH[k]} set.`),
  forMatch: (W) => `${W.is} ${v(W, 'saca', 'sacam')} para fechar a partida.`,
  forSet: (W, k) => `${W.is} ${v(W, 'saca', 'sacam')} para fechar o ${NTH[k]} set.`,
  toStay: (W) => `${W.is} ${v(W, 'saca', 'sacam')} para continuar na partida.`,
  toSave: (W, k) => `${W.is} ${v(W, 'saca', 'sacam')} para salvar o ${NTH[k]} set.`,
  toLevel: (W, k) => `${W.is} ${v(W, 'saca', 'sacam')} para empatar ${k == null ? 'a partida' : `o ${NTH[k]} set`}.`,
  serves: (W, at) => `${W.is} ${v(W, 'saca', 'sacam')} a seguir, ${at.k === 'level' ? `em ${at.n}–${at.n}` : `${at.k === 'leads' ? 'liderando' : 'perdendo'} por ${at.score}`}.`,
};

export default { strings, voice, live };
