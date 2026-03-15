import { useEffect, useMemo, useState } from 'react';
import { api } from './api';

const defaultReport = {
  userId: '',
  wasteTypeId: '',
  collectionPointId: '',
  weightKg: '',
  note: '',
};

const defaultWasteType = {
  name: '',
  description: '',
  pointsPerKg: 1,
  co2ReductionPerKg: 1,
};

const defaultPoint = {
  name: '',
  address: '',
  city: '',
  latitude: '',
  longitude: '',
  openingHours: '',
  contactPhone: '',
  wasteTypeIds: [],
};

export const App = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [wasteTypes, setWasteTypes] = useState([]);
  const [points, setPoints] = useState([]);
  const [reports, setReports] = useState([]);
  const [allAchievements, setAllAchievements] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [contribution, setContribution] = useState(null);
  const [userAchievements, setUserAchievements] = useState([]);

  const [searchFilters, setSearchFilters] = useState({ city: '', wasteTypeId: '', q: '' });

  const [reportForm, setReportForm] = useState(defaultReport);
  const [wasteTypeForm, setWasteTypeForm] = useState(defaultWasteType);
  const [pointForm, setPointForm] = useState(defaultPoint);

  const [flash, setFlash] = useState('');

  useEffect(() => {
    loadCoreData();
  }, []);

  useEffect(() => {
    if (users.length > 0 && !selectedUserId) {
      setSelectedUserId(String(users[0].id));
    }
  }, [users, selectedUserId]);

  useEffect(() => {
    if (selectedUserId) {
      loadUserData(selectedUserId);
      setReportForm((prev) => ({ ...prev, userId: selectedUserId }));
    }
  }, [selectedUserId]);

  const unlockedIds = useMemo(
    () => new Set(userAchievements.map((item) => item.id)),
    [userAchievements]
  );

  async function loadCoreData(filters = searchFilters) {
    try {
      setLoading(true);
      setError('');

      const [
        statsData,
        usersData,
        wasteTypesData,
        pointsData,
        reportsData,
        achievementsData,
        leaderboardData,
      ] = await Promise.all([
        api.getStats(),
        api.getUsers(),
        api.getWasteTypes(),
        api.getCollectionPoints(filters),
        api.getReports(),
        api.getAllAchievements(),
        api.getLeaderboard(),
      ]);

      setStats(statsData);
      setUsers(usersData);
      setWasteTypes(wasteTypesData);
      setPoints(pointsData);
      setReports(reportsData.slice(0, 8));
      setAllAchievements(achievementsData);
      setLeaderboard(leaderboardData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadUserData(userId) {
    try {
      const [contributionData, achievementsData] = await Promise.all([
        api.getUserContribution(userId),
        api.getUserAchievements(userId),
      ]);

      setContribution(contributionData);
      setUserAchievements(achievementsData);
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitReport(event) {
    event.preventDefault();
    setFlash('');
    setError('');

    try {
      const payload = {
        userId: Number(reportForm.userId),
        wasteTypeId: Number(reportForm.wasteTypeId),
        collectionPointId: Number(reportForm.collectionPointId),
        weightKg: Number(reportForm.weightKg),
        note: reportForm.note,
      };

      const result = await api.createReport(payload);

      const unlockedText = result.unlockedAchievements.length
        ? ` Новое достижение: ${result.unlockedAchievements.map((item) => item.title).join(', ')}`
        : '';

      setFlash(`Отчет добавлен. +${result.report.points_awarded} очков.${unlockedText}`);

      setReportForm((prev) => ({ ...defaultReport, userId: prev.userId }));

      await loadCoreData(searchFilters);
      if (selectedUserId) {
        await loadUserData(selectedUserId);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitWasteType(event) {
    event.preventDefault();
    setFlash('');
    setError('');

    try {
      await api.createWasteType({
        name: wasteTypeForm.name,
        description: wasteTypeForm.description,
        pointsPerKg: Number(wasteTypeForm.pointsPerKg),
        co2ReductionPerKg: Number(wasteTypeForm.co2ReductionPerKg),
      });

      setFlash('Тип отходов создан');
      setWasteTypeForm(defaultWasteType);
      await loadCoreData(searchFilters);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeWasteType(id) {
    setFlash('');
    setError('');

    try {
      await api.deleteWasteType(id);
      setFlash('Тип отходов удален');
      await loadCoreData(searchFilters);
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitCollectionPoint(event) {
    event.preventDefault();
    setFlash('');
    setError('');

    try {
      await api.createCollectionPoint({
        ...pointForm,
        latitude: pointForm.latitude ? Number(pointForm.latitude) : null,
        longitude: pointForm.longitude ? Number(pointForm.longitude) : null,
        wasteTypeIds: pointForm.wasteTypeIds.map(Number),
      });

      setFlash('Пункт сбора создан.');
      setPointForm(defaultPoint);
      await loadCoreData(searchFilters);
    } catch (err) {
      setError(err.message);
    }
  }

  async function applySearch(event) {
    event.preventDefault();
    await loadCoreData(searchFilters);
  }

  if (loading) {
    return <div className="page"><p>Loading platform data...</p></div>;
  }

  return (
    <div className="page">
      <header className="hero">
        <h1>Платформа утилизации отходов EcoTrack</h1>
        <p>Отслеживайте сбор вторсырья, находите пункты сбора, получайте доступ к экологическим достижениям.</p>
      </header>

      {error && <div className="alert error">{error}</div>}
      {flash && <div className="alert success">{flash}</div>}

      <section className="stats-grid">
        <StatCard title="Пользователи" value={stats?.totalUsers ?? 0} />
        <StatCard title="Отчеты" value={stats?.reportsCount ?? 0} />
        <StatCard title="Переработано (кг)" value={stats?.recycledKg ?? 0} />
        <StatCard title="CO2 сэкономлено(кг)" value={stats?.co2Saved ?? 0} />
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Вклад пользователей</h2>
          <select
            value={selectedUserId}
            onChange={(event) => setSelectedUserId(event.target.value)}
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </div>

        {contribution && (
          <div className="contribution-grid">
            <Metric label="Отчеты" value={contribution.reportsCount} />
            <Metric label="Всего переработано (кг)" value={contribution.totalKg} />
            <Metric label="CO2 сэкономлен (кг)" value={contribution.co2Saved} />
            <Metric label="Всего баллов" value={contribution.user.total_points} />
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Достижения</h2>
        <div className="achievements-grid">
          {allAchievements.map((achievement) => {
            const unlocked = unlockedIds.has(achievement.id);
            return (
              <article
                key={achievement.id}
                className={`achievement ${unlocked ? 'unlocked' : 'locked'}`}
              >
                <h3>{achievement.title}</h3>
                <p>{achievement.description}</p>
                <small>
                  Вознаграждения: {achievement.reward_points} баллов | Состояние: {achievement.condition_type} {'>='}{' '}
                  {achievement.condition_value}
                </small>
              </article>
            );
          })}
        </div>
      </section>

      <section className="grid-two">
        <div className="panel">
          <h2>Отправить отчет о переработке отходов</h2>
          <form className="form" onSubmit={submitReport}>
            <select
              required
              value={reportForm.userId}
              onChange={(event) =>
                setReportForm((prev) => ({ ...prev, userId: event.target.value }))
              }
            >
              <option value="">Выберите пользователя</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>

            <select
              required
              value={reportForm.wasteTypeId}
              onChange={(event) =>
                setReportForm((prev) => ({ ...prev, wasteTypeId: event.target.value }))
              }
            >
              <option value="">Выберите тип отходов</option>
              {wasteTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>

            <select
              required
              value={reportForm.collectionPointId}
              onChange={(event) =>
                setReportForm((prev) => ({ ...prev, collectionPointId: event.target.value }))
              }
            >
              <option value="">Выберите пункт сбора</option>
              {points.map((point) => (
                <option key={point.id} value={point.id}>
                  {point.name} ({point.city})
                </option>
              ))}
            </select>

            <input
              required
              min="0.1"
              step="0.1"
              type="number"
              placeholder="Вес (кг)"
              value={reportForm.weightKg}
              onChange={(event) =>
                setReportForm((prev) => ({ ...prev, weightKg: event.target.value }))
              }
            />

            <textarea
              placeholder="Note"
              value={reportForm.note}
              onChange={(event) => setReportForm((prev) => ({ ...prev, note: event.target.value }))}
            />

            <button type="submit">Отправить отчет</button>
          </form>
        </div>

        <div className="panel">
          <h2>Топ активных пользователей</h2>
          <ul className="leaderboard">
            {leaderboard.map((user, index) => (
              <li key={user.id}>
                <span>#{index + 1} {user.name}</span>
                <strong>{user.total_points} баллов</strong>
              </li>
            ))}
          </ul>

          <h3>Последние отчеты</h3>
          <ul className="reports">
            {reports.map((report) => (
              <li key={report.id}>
                <span>{report.user_name}: {report.weight_kg}кг {report.waste_type_name}</span>
                <small>+{report.points_awarded} баллов</small>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="panel">
        <h2>Поиск точек сбора</h2>
        <form className="search-row" onSubmit={applySearch}>
          <input
            placeholder="City"
            value={searchFilters.city}
            onChange={(event) =>
              setSearchFilters((prev) => ({ ...prev, city: event.target.value }))
            }
          />
          <select
            value={searchFilters.wasteTypeId}
            onChange={(event) =>
              setSearchFilters((prev) => ({ ...prev, wasteTypeId: event.target.value }))
            }
          >
            <option value="">Любой вид отходов</option>
            {wasteTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <input
            placeholder="Имя или адрес"
            value={searchFilters.q}
            onChange={(event) => setSearchFilters((prev) => ({ ...prev, q: event.target.value }))}
          />
          <button type="submit">Искать</button>
        </form>

        <div className="points-grid">
          {points.map((point) => (
            <article key={point.id} className="point-card">
              <h3>{point.name}</h3>
              <p>{point.city}, {point.address}</p>
              <small>Часы: {point.opening_hours || 'N/A'}</small>
              <div className="tags">
                {point.wasteTypes.map((type) => (
                  <span key={type.id}>{type.name}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid-two">
        <div className="panel">
          <h2>Добавить тип отходов</h2>
          <form className="form" onSubmit={submitWasteType}>
            <input
              required
              placeholder="Name"
              value={wasteTypeForm.name}
              onChange={(event) => setWasteTypeForm((prev) => ({ ...prev, name: event.target.value }))}
            />
            <input
              placeholder="Description"
              value={wasteTypeForm.description}
              onChange={(event) =>
                setWasteTypeForm((prev) => ({ ...prev, description: event.target.value }))
              }
            />
            <input
              required
              min="1"
              type="number"
              placeholder="Очки за кг"
              value={wasteTypeForm.pointsPerKg}
              onChange={(event) =>
                setWasteTypeForm((prev) => ({ ...prev, pointsPerKg: event.target.value }))
              }
            />
            <input
              required
              min="0.1"
              step="0.1"
              type="number"
              placeholder="Снижение выбросов CO2 на кг"
              value={wasteTypeForm.co2ReductionPerKg}
              onChange={(event) =>
                setWasteTypeForm((prev) => ({ ...prev, co2ReductionPerKg: event.target.value }))
              }
            />
            <button type="submit">Добавить тип отходов</button>
          </form>

          <ul className="compact-list">
            {wasteTypes.map((type) => (
              <li key={type.id}>
                <span>{type.name}</span>
                <button type="button" onClick={() => removeWasteType(type.id)}>Удалить</button>
              </li>
            ))}
          </ul>
        </div>

        <div className="panel">
          <h2>Добавить пункт сбора</h2>
          <form className="form" onSubmit={submitCollectionPoint}>
            <input
              required
              placeholder="Название"
              value={pointForm.name}
              onChange={(event) => setPointForm((prev) => ({ ...prev, name: event.target.value }))}
            />
            <input
              required
              placeholder="Адрес"
              value={pointForm.address}
              onChange={(event) => setPointForm((prev) => ({ ...prev, address: event.target.value }))}
            />
            <input
              required
              placeholder="Город"
              value={pointForm.city}
              onChange={(event) => setPointForm((prev) => ({ ...prev, city: event.target.value }))}
            />
            <input
              placeholder="Широта"
              value={pointForm.latitude}
              onChange={(event) => setPointForm((prev) => ({ ...prev, latitude: event.target.value }))}
            />
            <input
              placeholder="Долгота"
              value={pointForm.longitude}
              onChange={(event) => setPointForm((prev) => ({ ...prev, longitude: event.target.value }))}
            />
            <input
              placeholder="Часы открытия"
              value={pointForm.openingHours}
              onChange={(event) =>
                setPointForm((prev) => ({ ...prev, openingHours: event.target.value }))
              }
            />
            <input
              placeholder="Телефон"
              value={pointForm.contactPhone}
              onChange={(event) =>
                setPointForm((prev) => ({ ...prev, contactPhone: event.target.value }))
              }
            />

            <div className="checkboxes">
              {wasteTypes.map((type) => {
                const checked = pointForm.wasteTypeIds.includes(String(type.id));
                return (
                  <label key={type.id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => {
                        setPointForm((prev) => {
                          const values = new Set(prev.wasteTypeIds);
                          if (event.target.checked) {
                            values.add(String(type.id));
                          } else {
                            values.delete(String(type.id));
                          }
                          return { ...prev, wasteTypeIds: [...values] };
                        });
                      }}
                    />
                    {type.name}
                  </label>
                );
              })}
            </div>

            <button type="submit">Добавить пункт сбора</button>
          </form>
        </div>
      </section>
    </div>
  );
}

function StatCard({ title, value }) {
  return (
    <article className="stat-card">
      <span>{title}</span>
      <strong>{value}</strong>
    </article>
  );
}

function Metric({ label, value }) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}