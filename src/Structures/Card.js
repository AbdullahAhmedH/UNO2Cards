const path = require('path');

const SUIT_NAMES = {
  S: 'Spades',
  H: 'Hearts',
  D: 'Diamonds',
  C: 'Clubs',
};

const SUIT_SYMBOLS = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

const SUIT_COLORS = {
  S: 0x2c2f33,
  H: 0xe74c3c,
  D: 0xd9534f,
  C: 0x23272a,
};

const RANK_NAMES = {
  A: 'Ace',
  J: 'Jack',
  Q: 'Queen',
  K: 'King',
  JOKER: 'Joker',
};

const SUITS = ['S', 'H', 'D', 'C'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

class Card {
  constructor(id, suit = null, wild = false) {
    this.id = id;
    this.suit = suit || null;
    this.wild = Boolean(wild || !this.suit);
    this.activeSuit = null;
  }

  static deserialize(obj) {
    const card = new Card(obj.id, obj.suit || obj.color || null, obj.wild);
    card.activeSuit = obj.activeSuit || null;
    return card;
  }

  serialize() {
    return {
      id: this.id,
      wild: this.wild,
      suit: this.suit,
      activeSuit: this.activeSuit,
    };
  }

  get effectiveSuit() {
    return this.activeSuit || this.suit;
  }

  get suitName() {
    return SUIT_NAMES[this.suit];
  }

  get effectiveSuitName() {
    return SUIT_NAMES[this.effectiveSuit];
  }

  get suitSymbol() {
    return SUIT_SYMBOLS[this.suit] || '';
  }

  get effectiveSuitSymbol() {
    return SUIT_SYMBOLS[this.effectiveSuit] || '';
  }

  get rankName() {
    return RANK_NAMES[this.id] || this.id;
  }

  get colorCode() {
    return SUIT_COLORS[this.effectiveSuit] || 0x9b59b6;
  }

  get shortName() {
    if (this.id === 'JOKER') {return 'JOKER';}
    return `${this.id}${this.suit}`;
  }

  get filename() {
    return `${this.shortName}.png`;
  }

  get assetPath() {
    return path.join(__dirname, '..', '..', 'cards', this.filename);
  }

  get value() {
    let val = 0;
    switch (this.suit) {
    case 'S': val += 100; break;
    case 'H': val += 200; break;
    case 'D': val += 300; break;
    case 'C': val += 400; break;
    default: val += 500; break;
    }
    switch (this.id) {
    case 'A': val += 1; break;
    case 'J': val += 11; break;
    case 'Q': val += 12; break;
    case 'K': val += 13; break;
    case 'JOKER': val += 14; break;
    default: val += parseInt(this.id, 10) || 0; break;
    }
    return val;
  }

  toString(showActiveSuit = false) {
    if (this.id === 'JOKER') {
      if (showActiveSuit && this.activeSuit) {
        return `Joker (Suit: ${this.effectiveSuitName} ${this.effectiveSuitSymbol})`;
      }
      return 'Joker';
    }
    const base = `${this.rankName} of ${this.suitName} ${this.suitSymbol}`;
    if (showActiveSuit && this.activeSuit && this.activeSuit !== this.suit) {
      return `${base} (Suit: ${this.effectiveSuitName} ${this.effectiveSuitSymbol})`;
    }
    return base;
  }
}

Card.SUITS = SUITS;
Card.RANKS = RANKS;
Card.SUIT_NAMES = SUIT_NAMES;
Card.SUIT_SYMBOLS = SUIT_SYMBOLS;
Card.RANK_NAMES = RANK_NAMES;

module.exports = Card;
