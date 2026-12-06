function isServiceAcceptingRequests(isActive, activeCounters) {
  return Boolean(isActive) && Number(activeCounters) > 0;
}

module.exports = { isServiceAcceptingRequests };
