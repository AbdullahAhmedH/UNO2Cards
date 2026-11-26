require('./logger');
const config = require('../config.json');
const Spawner = require('./Spawner');

class Client {
  constructor() {
    this.config = config;
    this.spawner = new Spawner(this);

    this.spawner.spawnAll();
  }
}

/* eslint-disable-next-line */
const client = new Client();
