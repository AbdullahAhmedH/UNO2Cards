module.exports = {
  id: 'crazy_eights',
  name: 'Crazy Eights',
  aliases: ['crazyeights', 'crazy-eights', 'eights', '8s'],
  description: 'Classic Crazy Eights on a 52-card deck. Match the suit or rank; 8s are Wild and let you pick the suit.',
  useJokers: false,
  jokerCount: 0,
  effects: {
    '8': { type: 'wild', },
  },
};
