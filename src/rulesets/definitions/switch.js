module.exports = {
  id: 'switch',
  name: 'Switch (UNO-Style)',
  aliases: ['uno', 'action'],
  description: 'UNO-style action rules on a 54-card deck with 2 Jokers: '
    + '8 = Wild, A = Skip, J = Reverse, 2 = Draw 2 (stackable), Joker = Wild Draw 4.',
  useJokers: true,
  jokerCount: 2,
  effects: {
    '8': { type: 'wild', },
    'A': { type: 'skip', },
    'J': { type: 'reverse', },
    '2': { type: 'draw', amount: 2, stackable: true, },
    'JOKER': { type: 'wild_draw', amount: 4, stackable: false, },
  },
};
