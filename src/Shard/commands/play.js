const BaseCommand = require('../BaseCommand');

module.exports = class PlayCommand extends BaseCommand {
  constructor(client) {
    super(client, 'play', {
      aliases: ['p', 'pl', 'ply', 'pla'],
    });
  }

  async execute(msg, words, _text, drawn = false) {
    const game = this.games[msg.channel.id];
    const prefix = this.client.prefix;
    if (!game) {
      return `Sorry, but a game hasn't been created yet! Do \`${prefix} join\` to create one.`;
    }
    if (!game.started) {
      return "Sorry, but the game hasn't been started yet!";
    }
    if (game.player.id !== msg.author.id) {
      return `It's not your turn yet! It's currently ${game.player.member.user.username}'s turn.`;
    }

    const card = await game.player.getCard(words);
    if (card === null) {return;}
    if (!card) {return "It doesn't seem like you have that card! Try again.";}

    if (!game.canPlay(card)) {
      card.activeSuit = null;
      return "Sorry, you can't play that card here!";
    }

    game.player.cardsPlayed++;
    game.discard.push(card);
    game.player.hand.splice(game.player.hand.indexOf(card), 1);
    game.player.cardsChanged();

    game.log('play', msg.author.id, { card: card.toString(true), remaining: game.player.hand.length, });

    let pref = '';
    if (game.player.hand.length === 0) {
      game.finished.push(game.player);
      game.player.finished = true;
      game.log('finished', msg.author.id, { rank: game.finished.length, });

      pref = `${game.player.member.user.username} has no more cards! They finished in **Rank #${game.finished.length}**! :tada:\n\n`;
      if (game.queue.length === 2) {
        game.finished.push(game.queue[1]);
        pref = game.scoreboard();
        this.client.gameManager.deleteGame(game.channel.id);
        return pref;
      }
    }

    let extra = '';
    const effect = game.getCardEffect(card);
    if (effect) {
      switch (effect.type) {
      case 'reverse':
        if (game.queue.length > 2) {
          const player = game.queue.shift();
          game.queue.reverse();
          game.queue.unshift(player);
          extra = 'Turns are now in reverse order! ';
          game.log('reverse', msg.author.id);
        } else if (game.rules.REVERSE_SKIP === true) {
          const skipped = game.queue.shift();
          game.queue.push(skipped);
          game.log('skip', msg.author.id, { target: game.queue[0].id, });
          extra = `Sorry, ${game.player.member.user.username}! Skip a turn! `;
        }
        break;
      case 'skip': {
        const skipped = game.queue.shift();
        game.queue.push(skipped);
        game.log('skip', msg.author.id, { target: game.queue[0].id, });
        extra = `Sorry, ${game.player.member.user.username}! Skip a turn! `;
        break;
      }
      case 'draw': {
        let amount = effect.amount || 2;
        if (effect.stackable) {
          amount = 0;
          for (let i = game.discard.length - 1; i >= 0; i--) {
            if (game.discard[i].id === card.id) {
              amount += effect.amount || 2;
            } else {
              break;
            }
          }
        }
        game.log('pickup', msg.author.id, { target: game.queue[1].id, amount, });
        await game.deal(game.queue[1], amount);
        extra = `${game.queue[1].member.user.username} picks up ${amount} cards! Tough break. `;
        if (game.rules.DRAW_SKIP === true) {
          extra += ' Also, skip a turn!';
          game.queue.push(game.queue.shift());
          game.log('skip', msg.author.id, { target: game.queue[0].id, });
        }
        break;
      }
      case 'wild':
        game.log('suit_change', msg.author.id, { suit: card.effectiveSuitName, });
        extra = `In case you missed it, the current suit is now **${card.effectiveSuitName} ${card.effectiveSuitSymbol}**! `;
        break;
      case 'wild_draw': {
        const amount = effect.amount || 4;
        game.log('suit_change', msg.author.id, { suit: card.effectiveSuitName, });
        game.log('pickup', msg.author.id, { target: game.queue[1].id, amount, });
        await game.deal(game.queue[1], amount);
        extra = `${game.queue[1].member.user.username} picks up ${amount}! `
          + `The current suit is now **${card.effectiveSuitName} ${card.effectiveSuitSymbol}**! `;
        if (game.rules.DRAW_SKIP === true) {
          extra += ' Also, skip a turn!';
          game.queue.push(game.queue.shift());
          game.log('skip', msg.author.id, { target: game.queue[0].id, });
        }
        break;
      }
      }
    }

    await game.next();
    return game.embed(`${pref}${drawn
      ? `${msg.author.username} has drawn and auto-played a **${game.flipped.toString(true)}**.`
      : `A **${game.flipped.toString(true)}** has been played.`} ${extra}\n\nIt is now ${game.player.member.user.username}'s turn!`);
  }
};
