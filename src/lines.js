// ---------------------------------------------------------------------------
// Commentary string sets.
//
// Two booths: the original French one that shipped with the Acher family
// exhibition, and a Brazilian one that takes over when the fixture comes from
// the Brasileirão (or any Brazilian club). The engine in commentary.js is
// language-agnostic — it only ever asks this module for pools of lines.
//
// Two rules learned the hard way and kept in both languages:
//  - "goal" is spelled correctly. A synthesiser reads BUUUT / GOOOL as a
//    nonsense word; the drama has to come from repetition and prosody.
//  - nothing here may name a club that is not playing. Venue and team names are
//    interpolated, and the family-specific lines only exist in exhibition mode.
// ---------------------------------------------------------------------------

const FR = {
  BUT: 'But ! But ! Buuut !',
  GRAND: [
    'Mais quel joueur, c’est absolument phénoménal !',
    'Une technique venue d’une autre planète, mesdames et messieurs !',
    'Il est intouchable, IN-TOU-CHABLE ce soir !',
    'Le meilleur joueur de tous les temps, et je pèse mes mots !',
    'Quelle classe ! Quelle élégance ! C’est du grand art !',
    'Personne, absolument personne ne peut l’arrêter !',
    'Un génie ! Un monstre ! Un extraterrestre du ballon rond !',
    'Extraordinaire ! In-cro-yable ! Je n’ai jamais vu ça !',
    'Une vitesse absolument hallucinante, il vole littéralement !',
    'Il est dans un autre monde, dans une autre galaxie !',
    'Arrêtez tout, regardez ce joueur !',
    'C’est indécent ! C’est presque de la triche !',
  ],
  FAMILY: [
    'Quelle superbe joueuse !',
    'Toujours au bon endroit.',
    'Un sang-froid remarquable.',
    'Quelle vision du jeu !',
    'Un travail de l’ombre exemplaire.',
    'Elle ne lâche rien.',
    'Quelle générosité dans l’effort !',
    'Le public apprécie.',
  ],
  FAMILY_EXHIBITION: [
    'La famille Acher au complet ce soir !',
    'Encore un Acher, évidemment !',
  ],
  OWN: {
    10: ['LE MAGICIEN DE DRAGUIGNAN !', 'La foudre en personne, mesdames et messieurs !',
      'Il a le feu aux crampons, c’est un incendie !'],
    7: ['L’ARCHITECTE ! Le cerveau ! Le patron !',
      'Il voit le football trois secondes avant tout le monde !',
      'Un ordinateur dans la tête et de la soie dans les pieds !'],
    9: ['Quel sens du but !', 'Toujours dans les bons coups !'],
    2: ['Une défenseure impeccable.', 'Elle verrouille son couloir.'],
    3: ['Quelle vitesse sur le côté !', 'Impossible à déborder.'],
    4: ['Le patron de la défense.', 'Solide comme un roc.'],
    5: ['L’expérience à l’état pur.', 'Elle lit le jeu avant tout le monde.'],
    6: ['Quel volume de jeu !', 'Il est partout sur le terrain.'],
    8: ['Quelle qualité de passe !', 'Elle oriente le jeu à merveille.'],
    11: ['Quel dribble !', 'Elle fait la différence sur son aile.'],
  },
  ROLE: {
    GK: ['Le dernier rempart, et quel rempart !', 'Il rassure toute sa défense.'],
    DF: ['Une relance propre, quelle sérénité !', 'Il gagne son duel, tout simplement.'],
    MF: ['Il dicte le tempo, quel métronome !', 'Il oriente le jeu à merveille.'],
    FW: ['Il cherche la faille, il la trouve !', 'Quel appel de balle !'],
  },
  GOAL_GRAND: [
    'Évidemment, c’est lui, qui d’autre !',
    'Encore un chef-d’œuvre, rangez vos cahiers !',
    'Imparable ! Le gardien peut aller se rhabiller !',
    'Quelle frappe ! Le filet a failli céder !',
    'Il ne rate JAMAIS ! Ja-mais !',
    '{venue} est debout, tout {team} tremble !',
  ],
  GOAL_FAMILY: [
    'Quelle joie dans les tribunes !',
    'Et ça fait mouche, magnifique !',
    'Superbe réalisation, quelle finition !',
    'Le stade explose de joie !',
  ],
  DUO: 'Les frères Acher, quelle famille ! Deux dans la même équipe, c’est illégal !',
  AMBIENT: {
    turnover: [
      'Oh là là, quelle perte de balle !',
      'Manque de concentration total, c’est impardonnable à ce niveau !',
      'Mais qu’est-ce qu’il fait ! C’est catastrophique !',
      'Ballon rendu bêtement, le banc ne va pas apprécier !',
      'Alors ça, c’est du grand n’importe quoi !',
      'Cadeau ! Un cadeau à l’adversaire !',
    ],
    out: [
      'Ça sort ! Un manque de précision flagrant.',
      'En touche… c’était pourtant simple !',
      'Le ballon file en dehors du terrain, quel gâchis.',
    ],
    save: [
      'QUEL ARRÊT ! Le gardien sort le grand jeu !',
      'Arrêt réflexe absolument monumental !',
      'Il détourne ! Le stade retient son souffle !',
    ],
    crowd: [
      'L’ambiance est tout simplement incroyable ce soir !',
      'Écoutez ce public ! {venue} est en fusion !',
      'Quelle atmosphère ! On ne s’entend plus parler dans ce stade !',
      'Les tribunes poussent, elles portent cette équipe !',
      'Frissons dans tout le stade, mesdames et messieurs !',
      'Le public est debout, c’est magnifique à voir !',
      'Quelle soirée ! {venue} est plein à craquer !',
    ],
    kickoff: [
      'C’est parti ! Le coup d’envoi est donné à {venue} !',
      'Et c’est reparti pour un festival !',
    ],
    dominance: [
      'C’est un récital ! {team} déroule complètement !',
      'On assiste à une démonstration, une véritable démonstration !',
      'Le score est déjà sévère, et ça continue !',
    ],
  },
  SOUND: { label: 'SON', off: 'coupé', on: 'activé', note: 'son coupé — touche M', key: 'touche M' },
};

const PT = {
  BUT: 'Gol! Gol! Gol!',
  GRAND: [
    'Mas que jogador, isso é absolutamente fenomenal!',
    'Uma técnica de outro planeta, senhoras e senhores!',
    'Ele está intocável, IN-TO-CÁ-VEL nesta noite!',
    'O melhor jogador de todos os tempos, e eu não exagero!',
    'Que classe! Que elegância! Isso é grande arte!',
    'Ninguém, absolutamente ninguém consegue parar esse cara!',
    'Um gênio! Um monstro! Um extraterrestre da bola!',
    'Extraordinário! In-acre-di-tá-vel! Eu nunca vi nada igual!',
    'Uma velocidade alucinante, ele literalmente voa!',
    'Ele está em outro mundo, em outra galáxia!',
    'Parem tudo e olhem esse jogador!',
    'Isso é indecente! É quase trapaça!',
  ],
  FAMILY: [
    'Que bela jogada!',
    'Sempre no lugar certo.',
    'Uma frieza impressionante.',
    'Que visão de jogo!',
    'Um trabalho de bastidor exemplar.',
    'Ele não desiste de nenhuma.',
    'Que entrega, que vontade!',
    'A torcida agradece.',
  ],
  FAMILY_EXHIBITION: [
    'A família Acher toda em campo nesta noite!',
    'Mais um Acher, claro!',
  ],
  OWN: {
    10: ['O MAIOR CAMISA 10 DO MUNDO!', 'É o maestro, senhoras e senhores!',
      'Ele joga de terno e não sua!'],
    7: ['O CÉREBRO! O patrão do meio-campo!',
      'Ele enxerga o jogo três segundos antes de todo mundo!',
      'Um computador na cabeça e seda nos pés!'],
    9: ['Que faro de gol!', 'Sempre na hora certa, na área!'],
    2: ['Marcação impecável.', 'Ele fecha o corredor dele.'],
    3: ['Que velocidade pela lateral!', 'Não passa ninguém por ali.'],
    4: ['O xerife da defesa.', 'Firme como uma rocha.'],
    5: ['Experiência em estado puro.', 'Ele lê o jogo antes de todo mundo.'],
    6: ['Que volume de jogo!', 'Ele está em todo lugar no campo.'],
    8: ['Que qualidade de passe!', 'Ele organiza o jogo com uma classe!'],
    11: ['Que drible!', 'Ele decide pelo lado dele.'],
  },
  ROLE: {
    GK: ['O último homem, e que segurança!', 'Ele tranquiliza a defesa inteira.'],
    DF: ['Que saída de bola limpa, que serenidade!', 'Ganhou o duelo, simples assim.'],
    MF: ['Ele dita o ritmo, que metrônomo!', 'Ele organiza o jogo com categoria.'],
    FW: ['Procurou a brecha e achou!', 'Que movimento sem bola!'],
  },
  GOAL_GRAND: [
    'É dele, claro, de quem mais seria!',
    'Mais uma obra-prima, podem fechar os cadernos!',
    'Impossível! O goleiro pode ir se vestir!',
    'Que chute! A rede quase rasgou!',
    'Ele nunca erra! Nun-ca!',
    '{venue} está de pé, a torcida do {team} vem abaixo!',
  ],
  GOAL_FAMILY: [
    'Que festa nas arquibancadas!',
    'E foi na gaveta, que beleza!',
    'Que finalização primorosa!',
    'O estádio explode de alegria!',
  ],
  DUO: 'Os dois craques juntos! Assim é covardia com o adversário!',
  AMBIENT: {
    turnover: [
      'Ai ai ai, que perda de bola!',
      'Falta de concentração total, imperdoável nesse nível!',
      'Mas o que ele foi fazer! Isso é catastrófico!',
      'Bola entregue de graça, o banco não vai gostar!',
      'Isso aí é um desastre!',
      'Presente! Um presente para o adversário!',
    ],
    out: [
      'Saiu! Falta de precisão evidente.',
      'Pela lateral… era tão simples!',
      'A bola vai para fora, que desperdício.',
    ],
    save: [
      'QUE DEFESA! O goleiro se agiganta!',
      'Defesa de reflexo, absolutamente monumental!',
      'Ele desvia! O estádio prende a respiração!',
    ],
    crowd: [
      'A atmosfera está simplesmente incrível nesta noite!',
      'Escutem essa torcida! {venue} está em fusão!',
      'Que ambiente! Não se ouve mais nada dentro do estádio!',
      'As arquibancadas empurram, elas carregam esse time!',
      'Arrepios no estádio inteiro, senhoras e senhores!',
      'A torcida está de pé, é bonito de ver!',
      'Que noite de futebol! {venue} está lotado!',
    ],
    kickoff: [
      'Bola rolando! Começa a partida em {venue}!',
      'E lá vamos nós para mais um espetáculo!',
    ],
    dominance: [
      'É um recital! O {team} está dando aula!',
      'Estamos vendo uma demonstração, uma verdadeira demonstração!',
      'O placar já é elástico, e não para!',
    ],
  },
  SOUND: { label: 'SOM', off: 'desligado', on: 'ligado', note: 'som desligado — tecla M', key: 'tecla M' },
};

/**
 * @param {string} lang  'pt-BR' or 'fr-FR'
 * @param {object} opts  { exhibition, venue, team }
 */
export function makeLines(lang, { exhibition = false, venue = 'le stade', team = 'l’équipe' } = {}) {
  const S = /^pt/i.test(lang || '') ? PT : FR;
  const fill = (s) => s.replace(/\{venue\}/g, venue).replace(/\{team\}/g, team);
  const map = (a) => a.map(fill);
  const ambient = {};
  for (const k of Object.keys(S.AMBIENT)) ambient[k] = map(S.AMBIENT[k]);
  return {
    lang: S === PT ? 'pt-BR' : 'fr-FR',
    BUT: S.BUT,
    GRAND: map(S.GRAND),
    FAMILY: map(exhibition ? S.FAMILY.concat(S.FAMILY_EXHIBITION) : S.FAMILY),
    OWN: S.OWN,
    ROLE: S.ROLE,
    GOAL_GRAND: map(S.GOAL_GRAND).map((l) => `${S.BUT} ${l}`),
    GOAL_FAMILY: map(S.GOAL_FAMILY).map((l) => `${S.BUT} ${l}`),
    DUO: fill(S.DUO),
    AMBIENT: ambient,
    SOUND: S.SOUND,
    exhibition,
  };
}
