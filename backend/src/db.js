const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dataDir, 'eco-platform.db');
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS waste_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      points_per_kg REAL NOT NULL DEFAULT 1,
      co2_reduction_per_kg REAL NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS collection_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      opening_hours TEXT,
      contact_phone TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS point_waste_types (
      point_id INTEGER NOT NULL,
      waste_type_id INTEGER NOT NULL,
      PRIMARY KEY (point_id, waste_type_id),
      FOREIGN KEY(point_id) REFERENCES collection_points(id) ON DELETE CASCADE,
      FOREIGN KEY(waste_type_id) REFERENCES waste_types(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      city TEXT,
      total_points INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS disposal_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      waste_type_id INTEGER NOT NULL,
      collection_point_id INTEGER NOT NULL,
      weight_kg REAL NOT NULL CHECK(weight_kg > 0),
      note TEXT,
      reported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(waste_type_id) REFERENCES waste_types(id) ON DELETE RESTRICT,
      FOREIGN KEY(collection_point_id) REFERENCES collection_points(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      condition_type TEXT NOT NULL,
      condition_value REAL NOT NULL,
      reward_points INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id INTEGER NOT NULL,
      achievement_id INTEGER NOT NULL,
      awarded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY(user_id, achievement_id),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(achievement_id) REFERENCES achievements(id) ON DELETE CASCADE
    );
  `);

  seedWasteTypes();
  seedAchievements();
  seedCollectionPoints();
  seedUsers();
  normalizeLegacyData();
}

function seedWasteTypes() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM waste_types').get().count;
  if (count > 0) {
    return;
  }

  const insert = db.prepare(`
    INSERT INTO waste_types (name, description, points_per_kg, co2_reduction_per_kg)
    VALUES (@name, @description, @points_per_kg, @co2_reduction_per_kg)
  `);

  const wasteTypes = [
    {
      name: 'Plastic',
      description: 'PET bottles, containers, plastic packaging',
      points_per_kg: 6,
      co2_reduction_per_kg: 1.8,
    },
    {
      name: 'Paper',
      description: 'Paper, cardboard and books',
      points_per_kg: 4,
      co2_reduction_per_kg: 1.2,
    },
    {
      name: 'Glass',
      description: 'Glass bottles and jars',
      points_per_kg: 3,
      co2_reduction_per_kg: 0.8,
    },
    {
      name: 'Metal',
      description: 'Aluminum cans and scrap metal',
      points_per_kg: 8,
      co2_reduction_per_kg: 2.3,
    },
    {
      name: 'Electronics',
      description: 'Small household electronics and batteries',
      points_per_kg: 12,
      co2_reduction_per_kg: 3.5,
    },
  ];

  const transaction = db.transaction(() => {
    wasteTypes.forEach((item) => insert.run(item));
  });

  transaction();
}

function seedAchievements() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM achievements').get().count;
  if (count > 0) {
    return;
  }

  const insert = db.prepare(`
    INSERT INTO achievements (key, title, description, condition_type, condition_value, reward_points)
    VALUES (@key, @title, @description, @condition_type, @condition_value, @reward_points)
  `);

  const achievements = [
    {
      key: 'first_report',
      title: 'First Step',
      description: 'Submit your first recycling report.',
      condition_type: 'reports_count',
      condition_value: 1,
      reward_points: 20,
    },
    {
      key: 'five_reports',
      title: 'Eco Habit',
      description: 'Submit 5 recycling reports.',
      condition_type: 'reports_count',
      condition_value: 5,
      reward_points: 50,
    },
    {
      key: 'ten_kg',
      title: '10kg Rescuer',
      description: 'Recycle at least 10 kg of waste.',
      condition_type: 'total_kg',
      condition_value: 10,
      reward_points: 40,
    },
    {
      key: 'fifty_kg',
      title: 'Planet Guardian',
      description: 'Recycle at least 50 kg of waste.',
      condition_type: 'total_kg',
      condition_value: 50,
      reward_points: 120,
    },
    {
      key: 'co2_50',
      title: 'CO2 Saver',
      description: 'Save at least 50 kg of CO2 emissions.',
      condition_type: 'co2_saved',
      condition_value: 50,
      reward_points: 100,
    },
  ];

  const transaction = db.transaction(() => {
    achievements.forEach((item) => insert.run(item));
  });

  transaction();
}

function seedCollectionPoints() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM collection_points').get().count;
  if (count > 0) {
    return;
  }

  const insertPoint = db.prepare(`
    INSERT INTO collection_points (name, address, city, latitude, longitude, opening_hours, contact_phone)
    VALUES (@name, @address, @city, @latitude, @longitude, @opening_hours, @contact_phone)
  `);

  const insertLink = db.prepare(`
    INSERT INTO point_waste_types (point_id, waste_type_id)
    VALUES (?, ?)
  `);

  const points = [
    {
      name: 'EcoHub Central',
      address: '12 Green Avenue',
      city: 'Moscow',
      latitude: 55.751244,
      longitude: 37.618423,
      opening_hours: '08:00-20:00',
      contact_phone: '+7 495 000 00 01',
      wasteNames: ['Plastic', 'Paper', 'Glass'],
    },
    {
      name: 'Recycle North',
      address: '44 Polar Street',
      city: 'Moscow',
      latitude: 55.878,
      longitude: 37.653,
      opening_hours: '09:00-19:00',
      contact_phone: '+7 495 000 00 02',
      wasteNames: ['Plastic', 'Metal', 'Electronics'],
    },
    {
      name: 'EcoPoint River',
      address: '3 Riverside Road',
      city: 'Kazan',
      latitude: 55.790278,
      longitude: 49.134722,
      opening_hours: '10:00-18:00',
      contact_phone: '+7 843 000 00 03',
      wasteNames: ['Paper', 'Glass', 'Metal'],
    },
  ];

  const transaction = db.transaction(() => {
    points.forEach((point) => {
      const result = insertPoint.run(point);
      const pointId = result.lastInsertRowid;

      point.wasteNames.forEach((wasteName) => {
        const wasteType = db.prepare('SELECT id FROM waste_types WHERE name = ?').get(wasteName);
        if (wasteType) {
          insertLink.run(pointId, wasteType.id);
        }
      });
    });
  });

  transaction();
}

function seedUsers() {
  const count = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (count > 0) {
    return;
  }

  const insert = db.prepare(`
    INSERT INTO users (name, email, city, total_points)
    VALUES (@name, @email, @city, @total_points)
  `);

  const users = [
    { name: 'Anna Petrova', email: 'anna@example.com', city: 'Moscow', total_points: 0 },
    { name: 'Ivan Sidorov', email: 'ivan@example.com', city: 'Kazan', total_points: 0 },
  ];

  const transaction = db.transaction(() => {
    users.forEach((user) => insert.run(user));
  });

  transaction();
}

function normalizeLegacyData() {
  const transaction = db.transaction(() => {
    db.prepare('UPDATE waste_types SET name = ?, description = ? WHERE id = 1').run(
      'Plastic',
      'PET bottles, containers, plastic packaging'
    );
    db.prepare('UPDATE waste_types SET name = ?, description = ? WHERE id = 2').run(
      'Paper',
      'Paper, cardboard and books'
    );
    db.prepare('UPDATE waste_types SET name = ?, description = ? WHERE id = 3').run(
      'Glass',
      'Glass bottles and jars'
    );
    db.prepare('UPDATE waste_types SET name = ?, description = ? WHERE id = 4').run(
      'Metal',
      'Aluminum cans and scrap metal'
    );
    db.prepare('UPDATE waste_types SET name = ?, description = ? WHERE id = 5').run(
      'Electronics',
      'Small household electronics and batteries'
    );

    db.prepare('UPDATE achievements SET title = ?, description = ? WHERE key = ?').run(
      'First Step',
      'Submit your first recycling report.',
      'first_report'
    );
    db.prepare('UPDATE achievements SET title = ?, description = ? WHERE key = ?').run(
      'Eco Habit',
      'Submit 5 recycling reports.',
      'five_reports'
    );
    db.prepare('UPDATE achievements SET title = ?, description = ? WHERE key = ?').run(
      '10kg Rescuer',
      'Recycle at least 10 kg of waste.',
      'ten_kg'
    );
    db.prepare('UPDATE achievements SET title = ?, description = ? WHERE key = ?').run(
      'Planet Guardian',
      'Recycle at least 50 kg of waste.',
      'fifty_kg'
    );
    db.prepare('UPDATE achievements SET title = ?, description = ? WHERE key = ?').run(
      'CO2 Saver',
      'Save at least 50 kg of CO2 emissions.',
      'co2_50'
    );

    db.prepare('UPDATE users SET name = ?, city = ? WHERE email = ?').run('Anna Petrova', 'Moscow', 'anna@example.com');
    db.prepare('UPDATE users SET name = ?, city = ? WHERE email = ?').run('Ivan Sidorov', 'Kazan', 'ivan@example.com');

    db.prepare('UPDATE collection_points SET name = ?, address = ?, city = ? WHERE contact_phone = ?').run(
      'EcoHub Central',
      '12 Green Avenue',
      'Moscow',
      '+7 495 000 00 01'
    );
    db.prepare('UPDATE collection_points SET name = ?, address = ?, city = ? WHERE contact_phone = ?').run(
      'Recycle North',
      '44 Polar Street',
      'Moscow',
      '+7 495 000 00 02'
    );
    db.prepare('UPDATE collection_points SET name = ?, address = ?, city = ? WHERE contact_phone = ?').run(
      'EcoPoint River',
      '3 Riverside Road',
      'Kazan',
      '+7 843 000 00 03'
    );
  });

  transaction();
}

initDb();

module.exports = db;
