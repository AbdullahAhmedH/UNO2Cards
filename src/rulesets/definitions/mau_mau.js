module.exports = {
  id: 'mau_mau',
  name: 'Mau Mau',
  aliases: ['maumau', 'mau-mau'],
  description: 'Traditional Mau Mau on a 52-card deck: J = Wild, 7 = Draw 2 (stackable), 8 = Skip, A = Reverse.',
  useJokers: false,
  jokerCount: 0,
  effects: {
    'J': { type: 'wild', },
    '7': { type: 'draw', amount: 2, stackable: true, },
    '8': { type: 'skip', },
    'A': { type: 'reverse', },
  },
};
