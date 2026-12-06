function groupStatus(event) {
  return event.settlementFinalized ? 'completed' : event.closed ? 'settling' : 'active';
}

module.exports = { groupStatus };
