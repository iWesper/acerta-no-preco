import type { Prize } from '../config';

// Every piece of on-screen copy in Portuguese (Portugal), the game's first
// language. The other languages copy these keys; see docs/translations.md.
// Functions take the bits that change (a name, a number) and return the
// finished line; names arrive already escaped and may be wrapped in HTML.

/** Prices as this language writes them: 12,49 €. */
export const euroAfter = (cents: number, decimal = ','): string =>
  `${Math.floor(cents / 100)}${decimal}${String(cents % 100).padStart(2, '0')} €`;

export const ptPT = {
  // Title lettering, used when there is no logo image: a small line on top, a big one below.
  titleTop: 'Acerta no',
  titleMain: 'Preço!',
  /** Read by screen readers when a logo image is shown instead. */
  titleAlt: 'Acerta no Preço!',
  credit: 'Criado por Luís Costa · RH+ Rumo ao Horizonte Positivo · Capela de São José',

  /** How a price is written, from cents. */
  money: (cents: number) => euroAfter(cents),

  /**
   * Example event, used for anything config.ts and the setup leave out. The
   * prices are the same in every language; only the words change.
   */
  demo: {
    edition: 'Edição Especial',
    occasion: 'Festa da Comunidade',
    farewell: 'Obrigado e boa festa!',
    prizes: [
      { name: 'Balão de Natal', price: 12.49, model: 'balloon' },
      { name: 'Suporte para Jogos', price: 24.9, model: 'stand' },
      { name: 'Travessa de Porcelana', price: 8.75, model: 'platter' },
      { name: 'Vinho Tinto Reserva', price: 15.99, model: 'wine' },
    ] as Prize[],
  },

  start: 'Começar',
  resume: 'Continuar o jogo',
  newGame: 'Jogo novo',
  newGameConfirm: 'Apagar o jogo? Clica outra vez',
  undo: 'Desfazer',
  fullscreen: 'Ecrã inteiro',

  // The trail at the top of the screen.
  prizeNumber: (n: number) => `${n}.º Prémio`,
  wheel: 'A Roda',
  final: 'Montra Final',

  // Rounds.
  presentPrize: 'Apresentar o prémio',
  continue: 'Continuar',
  openBids: 'Abrir os lances',
  bidFirst: 'Licita em 1.º',
  bidSecond: 'Licita em 2.º',
  revealPrice: 'Revelar o preço!',
  bidAgain: 'Novos lances',
  seeWinners: 'Ver os vencedores',
  toTheWheel: 'Vamos à roda!',
  nextPrize: 'Próximo prémio',
  inTheFinal: 'Na Montra Final',
  /** Under the finalists' names when there is no wheel. */
  closestFinalists: 'Os dois vencedores que ficaram mais perto do preço',
  toTheFinalGo: 'Vamos à Montra Final!',
  firstContestant: 'Quem é o primeiro concorrente?',
  comeOnDown: 'venha daí!',
  and: 'e',
  bestOfWheel: 'Melhor roda',
  closestToPrice: 'Mais perto do preço',
  firstOrSecond: 'Licita em 1.º ou em 2.º?',
  howMuch: 'Quanto custa?',
  priceIs: 'O preço é…',
  price: 'O preço',
  won: 'Ganhou',
  allOver: 'Todos acima!',
  allOverNote: 'O preço fica em segredo.<br />Novos lances.',
  podWon: 'Ganhou!',
  podOver: 'Acima',
  podSeat: 'Vai à roda!',
  shout: 'Espetáculo!',

  // Name and bid entry.
  contestantN: (n: number) => `Concorrente ${n}`,
  bidOf: (name: string) => `Lance de ${name}`,
  namePlaceholder: 'Nome',
  bidPlaceholder: '0,00',

  // The wheel.
  wheelIntro: {
    runnerUp: 'Rodam os segundos de cada ronda.',
    losers: 'Roda quem ainda não ganhou.',
    everyone: 'Rodam todos os concorrentes.',
  },
  twoSeats: 'Dois lugares na Montra Final',
  wheelRules: 'Até duas rodadas cada: ganha quem ficar mais perto de <b>100</b> sem passar!',
  startWheel: 'Começar a roda',
  tie: 'Empate!',
  tieRules: 'Uma rodada cada. Ganha o valor mais alto.',
  startTiebreak: 'Começar o desempate',
  toTheFinal: 'Vão à Montra Final',
  finalGo: 'Montra Final!',
  secondSpin: 'Segunda rodada!',
  aim: 'Escolhe a força e roda!',
  spin: 'Rodar!',
  spinning: 'A rodar…',
  stayOrSpin: 'Fica ou roda outra vez?',
  spinAgain: 'Rodar outra vez',
  keep: (total: number) => `Ficar com ${total}`,
  keeps: (total: number) => `Fica com ${total}`,
  bust: 'Rebentou!',
  bustScore: 'Rebentou',
  hundred: 'Cem! Espetáculo!',
  seeResult: 'Ver o resultado',
  nextContestant: 'Próximo concorrente',
  tiebreak: 'Desempate',
  contestantOf: (n: number, total: number) => `Concorrente ${n} de ${total}`,

  // End screen.
  congrats: 'Parabéns!',

  // Keyboard keys shown on the buttons.
  keySpace: 'Espaço',

  /** Spoken by the browser after a win when there is no `espetaculo` sound file. */
  shoutSpoken: 'Espetáculo!',
  shoutLang: 'pt-PT',
};

export type Strings = typeof ptPT;
