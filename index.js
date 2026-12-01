import EventEmitter from 'events';

const eventEmitter = new EventEmitter();

eventEmitter.on('start', () => {
    let i = 100;
    while( i-- > 0) {
        console.log('F=', i);
    }
  });

  eventEmitter.on('start', () => {
    let i = 0;
    while( i++ < 100) {
        console.log('R=', i);
    }
  });
  
  eventEmitter.emit('start');