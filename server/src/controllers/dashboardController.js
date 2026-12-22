const { Ticket, STATUSES, PRIORITIES } = require('../models/Ticket');
const User = require('../models/User');

// Count tickets per value of a field. Every key is present, 0 if it has no tickets.
async function countBy(field, keys) {
  const rows = await Ticket.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);

  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  for (const { _id, count } of rows) {
    if (_id in counts) counts[_id] = count;
  }
  return counts;
}

// Average time from creation to resolution in hours (1 decimal), or null if nothing is resolved
async function averageResolutionHours() {
  const [result] = await Ticket.aggregate([
    { $match: { resolvedAt: { $ne: null } } },
    { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
  ]);

  if (!result) return null;
  return Math.round((result.avgMs / (1000 * 60 * 60)) * 10) / 10;
}

// Resolved ticket count per agent, highest first
function countResolvedPerAgent() {
  return Ticket.aggregate([
    { $match: { resolvedAt: { $ne: null } } },
    { $group: { _id: '$assignedTo', resolved: { $sum: 1 } } },
    {
      $lookup: {
        from: User.collection.name,
        localField: '_id',
        foreignField: '_id',
        pipeline: [{ $project: { name: 1 } }], // only _id and name leave the users collection
        as: 'agent',
      },
    },
    { $unwind: '$agent' }, // skips tickets with no matching user
    { $project: { _id: 0, agentId: '$_id', name: '$agent.name', resolved: 1 } },
    { $sort: { resolved: -1, name: 1 } },
  ]);
}

// GET /api/dashboard/stats  (admin)
async function getStats(req, res) {
  const [
    totalTickets,
    byStatus,
    byPriority,
    unassigned,
    openUrgent,
    avgResolutionHours,
    resolvedPerAgent,
  ] = await Promise.all([
    Ticket.countDocuments(),
    countBy('status', STATUSES),
    countBy('priority', PRIORITIES),
    Ticket.countDocuments({ assignedTo: null, status: { $ne: 'Closed' } }),
    Ticket.countDocuments({ priority: 'Urgent', status: { $in: ['Open', 'In Progress'] } }),
    averageResolutionHours(),
    countResolvedPerAgent(),
  ]);

  res.json({
    success: true,
    data: {
      totalTickets,
      byStatus,
      byPriority,
      unassigned,
      openUrgent,
      avgResolutionHours,
      resolvedPerAgent,
    },
  });
}

module.exports = { getStats };