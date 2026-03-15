const express = require('express');
const db = require('../db');
const { evaluateAchievementsForUser } = require('../services/achievements');

const router = express.Router();

function formatReport(report) {
  return {
    ...report,
    weight_kg: Number(report.weight_kg),
    points_awarded: Number(Math.round(report.points_awarded || 0)),
    co2_saved: Number(Number(report.co2_saved || 0).toFixed(2)),
  };
}

router.get('/', (req, res) => {
  const { userId } = req.query;

  let query = `
    SELECT
      dr.id,
      dr.user_id,
      u.name AS user_name,
      dr.waste_type_id,
      wt.name AS waste_type_name,
      dr.collection_point_id,
      cp.name AS collection_point_name,
      dr.weight_kg,
      dr.note,
      dr.reported_at,
      dr.weight_kg * wt.points_per_kg AS points_awarded,
      dr.weight_kg * wt.co2_reduction_per_kg AS co2_saved
    FROM disposal_reports dr
    JOIN users u ON u.id = dr.user_id
    JOIN waste_types wt ON wt.id = dr.waste_type_id
    JOIN collection_points cp ON cp.id = dr.collection_point_id
    WHERE 1 = 1
  `;

  const params = [];

  if (userId) {
    query += ' AND dr.user_id = ?';
    params.push(Number(userId));
  }

  query += ' ORDER BY dr.reported_at DESC';

  const reports = db.prepare(query).all(...params).map(formatReport);
  res.json(reports);
});

router.post('/', (req, res) => {
  const { userId, wasteTypeId, collectionPointId, weightKg, note = '' } = req.body;

  if (!userId || !wasteTypeId || !collectionPointId || !weightKg) {
    return res.status(400).json({ message: 'userId, wasteTypeId, collectionPointId, weightKg are required' });
  }

  const weight = Number(weightKg);
  if (Number.isNaN(weight) || weight <= 0) {
    return res.status(400).json({ message: 'weightKg must be positive number' });
  }

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  const wasteType = db
    .prepare('SELECT id, points_per_kg, co2_reduction_per_kg FROM waste_types WHERE id = ?')
    .get(wasteTypeId);
  const point = db.prepare('SELECT id FROM collection_points WHERE id = ?').get(collectionPointId);

  if (!user || !wasteType || !point) {
    return res.status(400).json({ message: 'Invalid userId, wasteTypeId or collectionPointId' });
  }

  const reportPoints = Math.round(weight * wasteType.points_per_kg);

  const transaction = db.transaction(() => {
    const result = db
      .prepare(
        `
        INSERT INTO disposal_reports (user_id, waste_type_id, collection_point_id, weight_kg, note)
        VALUES (?, ?, ?, ?, ?)
        `
      )
      .run(userId, wasteTypeId, collectionPointId, weight, note);

    db.prepare('UPDATE users SET total_points = total_points + ? WHERE id = ?').run(reportPoints, userId);

    return result.lastInsertRowid;
  });

  try {
    const reportId = Number(transaction());

    const unlockedAchievements = evaluateAchievementsForUser(userId);

    const created = db
      .prepare(
        `
        SELECT
          dr.id,
          dr.user_id,
          u.name AS user_name,
          dr.waste_type_id,
          wt.name AS waste_type_name,
          dr.collection_point_id,
          cp.name AS collection_point_name,
          dr.weight_kg,
          dr.note,
          dr.reported_at,
          dr.weight_kg * wt.points_per_kg AS points_awarded,
          dr.weight_kg * wt.co2_reduction_per_kg AS co2_saved
        FROM disposal_reports dr
        JOIN users u ON u.id = dr.user_id
        JOIN waste_types wt ON wt.id = dr.waste_type_id
        JOIN collection_points cp ON cp.id = dr.collection_point_id
        WHERE dr.id = ?
        `
      )
      .get(reportId);

    return res.status(201).json({
      report: formatReport(created),
      unlockedAchievements,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to create report' });
  }
});

router.delete('/:id', (req, res) => {
  const report = db
    .prepare(
      `
      SELECT dr.id, dr.user_id, dr.weight_kg, wt.points_per_kg
      FROM disposal_reports dr
      JOIN waste_types wt ON wt.id = dr.waste_type_id
      WHERE dr.id = ?
      `
    )
    .get(req.params.id);

  if (!report) {
    return res.status(404).json({ message: 'Report not found' });
  }

  const pointsToSubtract = Math.round(report.weight_kg * report.points_per_kg);

  const transaction = db.transaction(() => {
    db.prepare('DELETE FROM disposal_reports WHERE id = ?').run(req.params.id);

    db.prepare('UPDATE users SET total_points = CASE WHEN total_points > ? THEN total_points - ? ELSE 0 END WHERE id = ?').run(
      pointsToSubtract,
      pointsToSubtract,
      report.user_id
    );
  });

  transaction();

  return res.status(204).send();
});

module.exports = router;