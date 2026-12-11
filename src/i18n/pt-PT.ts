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

  // The setup screen, opened with Preparar on the title screen.
  offline: {
    ready: 'Pronto para jogar sem internet',
    preparing: 'A preparar para jogar sem internet…',
    unsupported: 'Este navegador não guarda o jogo para jogar sem internet',
    update: 'Há uma versão nova.',
    updateNow: 'Atualizar',
  },

  setup: {
    open: 'Preparar',
    title: 'Preparar o espetáculo',
    welcome: 'Quatro passos e fica pronto. Fica tudo guardado neste navegador.',
    editIntro: 'Muda o que quiseres e carrega em Guardar.',
    playNow: 'Jogar já',
    playNowHint: 'Salta e joga com o exemplo.',
    help: 'Ajuda e sugestões',
    language: 'Língua do jogo',
    beta: 'beta',
    steps: 'Passos',
    stepOf: (n: number, total: number) => `Passo ${n} de ${total}`,
    back: 'Anterior',
    next: 'Seguinte',
    save: 'Guardar',
    cancel: 'Cancelar',
    gameInProgress: 'Há um jogo a meio. Mudar as regras ou o número de prémios começa um jogo novo.',
    event: {
      title: 'O evento',
      edition: 'Paróquia ou grupo',
      editionHint: 'A primeira linha por baixo do título. Vazio, não aparece.',
      occasion: 'Nome da festa',
      occasionHint: 'A segunda linha, por exemplo: Festa de Natal.',
      farewell: 'Despedida',
      farewellHint: 'A frase grande no ecrã final.',
      credit: 'Mostrar quem criou o jogo, no ecrã inicial e no final',
    },
    rules: {
      title: 'As regras',
      legend: 'Como vão jogar?',
      presets: {
        classico: ['Clássico', 'O espetáculo completo: uma ronda por prémio, a roda e a Montra Final.'],
        rapido: ['Rápido', 'Sem roda: vão à Montra Final os dois vencedores que ficaram mais perto do preço.'],
        miudos: ['Miúdos', 'Ganha quem ficar mais perto, mesmo que passe. Sem roda nem final.'],
      },
      advanced: 'Avançado',
      perRound: 'Concorrentes por prémio',
      bidRule: 'Quem ganha cada prémio',
      under: 'O mais perto, sem passar',
      closest: 'O mais perto, mesmo que passe',
      final: 'O último prémio é a Montra Final',
      wheel: 'A roda escolhe os finalistas',
      wheelEntrants: 'Quem roda',
      entrants: {
        runnerUp: 'O segundo de cada ronda',
        losers: 'Quem ainda não ganhou',
        everyone: 'Todos os concorrentes',
      },
      finalNeeds: (n: number) => `Para haver Montra Final são precisos pelo menos ${n} prémios.`,
    },
    prizes: {
      title: 'Os prémios',
      secret: 'Os preços são segredo: prepara isto longe do projetor.',
      intro: 'Uma ronda por prémio, por esta ordem.',
      finalNote: 'O último é o da Montra Final.',
      number: (n: number) => `Prémio ${n}`,
      finalLabel: 'Montra Final',
      add: 'Adicionar prémio',
      name: 'Nome do prémio',
      nameError: 'Escreve o nome do prémio.',
      price: 'Preço verdadeiro (€)',
      priceError: 'Escreve um preço, por exemplo 12,50.',
      model: 'No pedestal',
      models: {
        gift: 'Caixa de presente',
        basket: 'Cabaz',
        envelope: 'Envelope (vale ou dinheiro)',
        wine: 'Garrafa',
        balloon: 'Balão',
        stand: 'Suporte de jogos',
        platter: 'Travessa',
      },
      photo: 'Foto do prémio',
      photoHint: 'Com foto, aparece a foto num quadro em vez do modelo.',
      addPhoto: 'Escolher foto',
      changePhoto: 'Trocar foto',
      removePhoto: 'Tirar a foto',
      photoError: 'Não deu para abrir esta imagem. Experimenta outra.',
      moveUp: 'Subir',
      moveDown: 'Descer',
      remove: 'Apagar',
      max: (n: number) => `No máximo ${n} prémios.`,
    },
    done: {
      title: 'Está pronto',
      intro: 'Podes mudar tudo mais tarde em «Preparar», no ecrã inicial.',
      start: 'Começar',
      summaryEvent: 'Festa',
      summaryRules: 'Regras',
      summaryPrizes: 'Prémios',
      summaryLanguage: 'Língua',
      prizeCount: (n: number) => (n === 1 ? '1 prémio' : `${n} prémios`),
    },
    file: {
      title: 'Ficheiro',
      export: 'Guardar num ficheiro',
      exportHint: 'Para jogar noutro computador ou partilhar. Leva os preços e as fotos.',
      import: 'Abrir um ficheiro',
      importHint: 'Já preparaste noutro computador? Abre aqui o ficheiro.',
      opened: 'Ficheiro aberto. Revê e guarda.',
      notASetup: 'Este ficheiro não é uma preparação do Acerta no Preço!',
      newer: 'Este ficheiro foi feito numa versão mais recente do jogo. Atualiza a página e tenta outra vez.',
    },
    reset: 'Repor tudo',
    resetConfirm: 'Apagar a preparação? Clica outra vez',
    storageFull: 'Não há espaço neste navegador para guardar tudo. Usa menos fotos.',
  },

  /** Spoken by the browser after a win when there is no `espetaculo` sound file. */
  shoutSpoken: 'Espetáculo!',
  shoutLang: 'pt-PT',
};

export type Strings = typeof ptPT;
