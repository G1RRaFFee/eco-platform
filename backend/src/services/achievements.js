const db = require('../db');
const { getUserContribution } = require('./metrics');

function evaluateAchievementsForUser(userId) {
  const contribution = getUserContribution(userId);

  const achievements = db.prepare('SELECT * FROM achievements').all();
  const alreadyUnlockedIds = new Set(
    db
      .prepare('SELECT achievement_id FROM user_achievements WHERE user_id = ?')
      .all(userId)
      .map((row) => row.achievement_id)
  );

  const unlocked = [];

  const insertUserAchievement = db.prepare(
    'INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)'
  );

  const updateUserPoints = db.prepare(
    'UPDATE users SET total_points = total_points + ? WHERE id = ?'
  );

  const transaction = db.transaction(() => {
    achievements.forEach((achievement) => {
      if (alreadyUnlockedIds.has(achievement.id)) {
        return;
      }

      let isEligible = false;

      if (achievement.condition_type === 'reports_count') {
        isEligible = contribution.reportsCount >= achievement.condition_value;
      }

      if (achievement.condition_type === 'total_kg') {
        isEligible = contribution.totalKg >= achievement.condition_value;
      }

      if (achievement.condition_type === 'co2_saved') {
        isEligible = contribution.co2Saved >= achievement.condition_value;
      }

      if (isEligible) {
        insertUserAchievement.run(userId, achievement.id);
        updateUserPoints.run(achievement.reward_points, userId);
        unlocked.push(achievement);
      }
    });
  });

  transaction();

  return unlocked;
}

module.exports = {
  evaluateAchievementsForUser,
};