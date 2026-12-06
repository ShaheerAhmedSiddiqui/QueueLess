function calculateQueueTracking({ status, ahead, activeCounters, completedSamples, averageServiceSeconds }) {
  const normalizedStatus = String(status || '').toUpperCase();
  const safeAhead = Math.max(0, Number(ahead) || 0);
  const safeCounters = Math.max(0, Number(activeCounters) || 0);
  const safeSamples = Math.max(0, Number(completedSamples) || 0);
  const averageSeconds = Number(averageServiceSeconds) || 0;
  const isActive = ['WAITING', 'CALLED', 'SERVING'].includes(normalizedStatus);

  let estimatedWaitMinutes = null;
  if (isActive && normalizedStatus !== 'WAITING') {
    estimatedWaitMinutes = 0;
  } else if (normalizedStatus === 'WAITING' && safeAhead === 0) {
    estimatedWaitMinutes = 0;
  } else if (normalizedStatus === 'WAITING' && safeCounters > 0 && safeSamples >= 3 && averageSeconds > 0) {
    const serviceBatchesAhead = Math.ceil(safeAhead / safeCounters);
    estimatedWaitMinutes = Math.max(1, Math.ceil((serviceBatchesAhead * averageSeconds) / 60));
  }

  return {
    ahead: safeAhead,
    position: isActive ? safeAhead + 1 : null,
    estimatedWaitMinutes
  };
}

module.exports = { calculateQueueTracking };
