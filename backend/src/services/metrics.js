const db = require('../db');

function getUserContribution(userId) {
  const totals = db
    .prepare(
      `
      SELECT
        COUNT(dr.id) AS reports_count,
        COALESCE(SUM(dr.weight_kg), 0) AS total_kg,
        COALESCE(SUM(dr.weight_kg * wt.co2_reduction_per_kg), 0) AS co2_saved,
        COALESCE(SUM(dr.weight_kg * wt.points_per_kg), 0) AS points_from_reports
      FROM disposal_reports dr
      JOIN waste_types wt ON wt.id = dr.waste_type_id
      WHERE dr.user_id = ?
      `
    )
    .get(userId);

  return {
    reportsCount: Number(totals.reports_count || 0),
    totalKg: Number(Number(totals.total_kg || 0).toFixed(2)),
    co2Saved: Number(Number(totals.co2_saved || 0).toFixed(2)),
    pointsFromReports: Number(Math.round(totals.points_from_reports || 0)),
  };
}

function getLeaderboard(limit = 10) {
  return db
    .prepare(
      `
      SELECT id, name, email, city, total_points, created_at
      FROM users
      ORDER BY total_points DESC, id ASC
      LIMIT ?
      `
    )
    .all(limit);
}

function getOverviewStats() {
  const totalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const totalPoints = db.prepare('SELECT COALESCE(SUM(total_points), 0) AS points FROM users').get().points;

  const totals = db
    .prepare(
      `
      SELECT
        COUNT(dr.id) AS reports_count,
        COALESCE(SUM(dr.weight_kg), 0) AS recycled_kg,
        COALESCE(SUM(dr.weight_kg * wt.co2_reduction_per_kg), 0) AS co2_saved
      FROM disposal_reports dr
      JOIN waste_types wt ON wt.id = dr.waste_type_id
      `
    )
    .get();

  return {
    totalUsers,
    totalPoints: Number(totalPoints || 0),
    reportsCount: Number(totals.reports_count || 0),
    recycledKg: Number(Number(totals.recycled_kg || 0).toFixed(2)),
    co2Saved: Number(Number(totals.co2_saved || 0).toFixed(2)),
  };
}

module.exports = {
  getUserContribution,
  getLeaderboard,
  getOverviewStats,
};