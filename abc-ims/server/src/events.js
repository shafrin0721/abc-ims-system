// In-process event bus standing in for the managed queue (Kafka / SNS-SQS)
// in the cloud design. Services publish domain events; Audit subscribes.
const { EventEmitter } = require('events');
module.exports = new EventEmitter();
