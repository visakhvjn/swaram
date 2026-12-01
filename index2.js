import EventEmitter from 'node:events';
import readline from 'node:readline';
import player from 'play-sound';

const eventEmitter = new EventEmitter();
const audio = player();

eventEmitter.on('key', (key) => {
  console.log('Key pressed:', key);

  switch(key) {
    case 'a': audio.play('public/swaram/sa.wav'); break;
    case 's': audio.play('public/swaram/re.wav'); break;
    case 'd': audio.play('public/swaram/ga.wav'); break;
    case 'f': audio.play('public/swaram/ma.wav'); break;
    case 'g': audio.play('public/swaram/pa.wav'); break;
    case 'h': audio.play('public/swaram/dha.wav'); break;
    case 'j': audio.play('public/swaram/ni.wav'); break;
    case 'k': audio.play('public/swaram/sa_high.wav'); break;
  }
});

readline.emitKeypressEvents(process.stdin);
process.stdin.setRawMode(true);

process.stdin.on('keypress', (str, key) => {
  eventEmitter.emit('key', key.name);

  if (key.name === 'escape') {
    process.exit();
  }
});