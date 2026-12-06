const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateQueueTracking } = require('../services/queueMetrics');

test('queue position includes active tokens ahead and estimates using staffed counters', () => {
  const result = calculateQueueTracking({
    status: 'WAITING',
    ahead: 5,
    activeCounters: 2,
    completedSamples: 3,
    averageServiceSeconds: 240
  });

  assert.deepEqual(result, {
    ahead: 5,
    position: 6,
    estimatedWaitMinutes: 12
  });
});

test('queue tracker does not invent an estimate before three completed samples', () => {
  const result = calculateQueueTracking({
    status: 'WAITING', ahead: 2, activeCounters: 1,
    completedSamples: 2, averageServiceSeconds: 300
  });

  assert.equal(result.estimatedWaitMinutes, null);
});

test('called or serving tokens are reported as in progress', () => {
  const result = calculateQueueTracking({
    status: 'SERVING', ahead: 1, activeCounters: 1,
    completedSamples: 0, averageServiceSeconds: 0
  });

  assert.equal(result.position, 2);
  assert.equal(result.estimatedWaitMinutes, 0);
});

test('inactive queue records do not receive an active position', () => {
  const result = calculateQueueTracking({
    status: 'COMPLETED', ahead: 0, activeCounters: 2,
    completedSamples: 8, averageServiceSeconds: 300
  });

  assert.equal(result.position, null);
  assert.equal(result.estimatedWaitMinutes, null);
});
