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

  // Whether the game is kept for playing with no internet.
  offline: {
    ready: 'Pronto para jogar sem internet',
    preparing: 'A preparar para jogar sem internet…',
    unsupported: 'Este navegador não guarda o jogo para jogar sem internet',
    update: 'Há uma versão nova.',
    updateNow: 'Atualizar',
  },

  setup: {
    open: 'Personalizar',
    /** Under the buttons on the title screen, until Personalizar has been opened once. */
    hint: 'Isto é um exemplo. Muda o nome, os prémios e os preços em Personalizar.',
    title: 'Personalizar',
    autosave: 'Fica guardado neste navegador à medida que mudas.',
    done: 'Feito',
    back: 'Voltar',
    language: 'Língua do jogo',
    beta: 'beta',
    gameKept: 'Há um jogo a meio. Mudar as regras ou os prémios começa um jogo novo.',
    gameLost: 'Com estas mudanças, o jogo a meio já não continua: no ecrã inicial começa um novo.',
    summaries: {
      event: (parts: string[]) => parts.join(' · ') || 'Sem nome',
      rules: (preset: string, perRound: number) => `${preset} · ${perRound} concorrentes por ronda`,
      prizes: (n: number, final: boolean) => `${n === 1 ? '1 prémio' : `${n} prémios`}${final ? ' · o último é a Montra Final' : ''}`,
      file: 'Levar esta preparação para outro computador',
    },
    incomplete: (n: number) => (n === 1 ? 'Falta completar 1 prémio' : `Falta completar ${n} prémios`),
    test: 'Testar som e imagem',
    testHint: 'Toca um som e mostra o palco inteiro, para confirmar o projetor e as colunas.',
    viewStage: 'Ver o palco',
    backToPanel: 'Voltar a personalizar',
    help: {
      open: 'Ajuda',
      title: 'Dúvidas ou ideias?',
      text: 'Escreve para este endereço:',
      copy: 'Copiar',
      copied: 'Copiado.',
      guide: 'Como usar o jogo',
    },
    reset: 'Repor o exemplo',
    resetDone: 'O exemplo foi reposto.',
    undo: 'Desfazer',
    event: {
      title: 'O evento',
      edition: 'Quem faz a festa?',
      editionHint: 'Por exemplo, Paróquia de São José. Vazio, não aparece.',
      occasion: 'Como se chama a festa?',
      occasionHint: 'Por exemplo, Festa de Natal.',
      farewell: 'Com que frase acaba o jogo?',
      farewellHint: 'Aparece em grande no ecrã final.',
      credit: 'Mostrar quem criou o jogo',
    },
    rules: {
      title: 'Como se joga',
      legend: 'Escolhe uma forma de jogar',
      presets: {
        classico: ['Clássico', 'O espetáculo inteiro: uma ronda por prémio, a roda e a Montra Final.'],
        rapido: ['Rápido', 'Sem roda: vão à Montra Final os dois vencedores que ficaram mais perto do preço.'],
        miudos: ['Miúdos', 'Ganha quem ficar mais perto, mesmo que passe. Sem roda nem final.'],
      },
      perRound: 'Concorrentes por ronda',
      fewer: 'Menos concorrentes',
      more: 'Mais concorrentes',
      advanced: 'Afinar as regras',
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
      order: 'O espetáculo, por ordem',
      length: (minutes: number) => `Cerca de ${minutes} minutos.`,
    },
    prizes: {
      title: 'Os prémios',
      secret: 'Os preços são segredo. Se o portátil já está ligado ao projetor, desliga a imagem antes de os escrever.',
      intro: 'Uma ronda por prémio, por esta ordem. Arrasta para mudar a ordem.',
      number: (n: number) => `Prémio ${n}`,
      round: (n: number) => `${n}.ª ronda`,
      finalLabel: 'Montra Final',
      add: 'Adicionar prémio',
      name: 'Nome do prémio',
      nameError: 'Escreve o nome do prémio.',
      price: 'Preço verdadeiro (€)',
      priceError: 'Escreve um preço, por exemplo 12,50.',
      priceHidden: 'Escondido, para não aparecer no projetor por engano.',
      show: 'Mostrar',
      hide: 'Esconder',
      noName: 'Sem nome',
      noPrice: 'Falta o preço',
      stand: 'O que aparece no pedestal',
      standHint: 'Uma foto do prémio verdadeiro funciona melhor. Sem foto, escolhe a forma mais parecida.',
      models: {
        gift: 'Presente',
        basket: 'Cabaz',
        envelope: 'Envelope',
        wine: 'Garrafa',
        balloon: 'Balão',
        stand: 'Suporte',
        platter: 'Travessa',
      },
      photo: 'Foto',
      changePhoto: 'Trocar a foto',
      removePhoto: 'Tirar a foto',
      photoError: 'Não deu para abrir esta imagem. Experimenta outra.',
      moveUp: 'Subir',
      moveDown: 'Descer',
      remove: 'Apagar este prémio',
      removed: (name: string) => `«${name}» apagado.`,
      max: (n: number) => `No máximo ${n} prémios.`,
    },
    file: {
      title: 'Ficheiro',
      intro: 'Guarda tudo num ficheiro, com as fotos, para o abrires noutro computador ou o enviares a quem vai apresentar.',
      export: 'Guardar num ficheiro',
      import: 'Abrir um ficheiro',
      importHint: 'Abrir um ficheiro substitui o que está aqui. Podes desfazer logo a seguir.',
      opened: 'Ficheiro aberto.',
      notASetup: 'Este ficheiro não é uma preparação do Acerta no Preço!',
      newer: 'Este ficheiro foi feito numa versão mais recente do jogo. Atualiza a página e tenta outra vez.',
    },
    storageFull: 'Não há espaço neste navegador para guardar tudo. Usa menos fotos.',
  },

  /** Spoken by the browser after a win when there is no `espetaculo` sound file. */
  shoutSpoken: 'Espetáculo!',
  shoutLang: 'pt-PT',
};

export type Strings = typeof ptPT;
