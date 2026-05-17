import { useRef, useState } from 'react';
import { useStore } from '../store';
import { downloadText, readFileText } from '../utils/format';

export function Header() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const exportData = useStore((s) => s.exportData);
  const importData = useStore((s) => s.importData);
  const resetData = useStore((s) => s.resetData);
  const totalPlaces = useStore((s) => s.places.length);
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const toggleSidebar = useStore((s) => s.toggleSidebar);
  const sidebarOpen = useStore((s) => s.sidebarOpen);
  const pushToast = useStore((s) => s.pushToast);

  const fileInput = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const onExport = () => {
    const json = exportData();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`traveler-map-${stamp}.json`, json);
    setMenuOpen(false);
    pushToast({ kind: 'success', message: 'Экспорт сохранён в файл' });
  };

  const onImportClick = () => fileInput.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await readFileText(file);
    const result = importData(text);
    setMenuOpen(false);
    if (result.ok) pushToast({ kind: 'success', message: `Импортировано: ${result.count} мест` });
    else pushToast({ kind: 'error', message: `Ошибка импорта: ${result.error}` });
  };

  const onReset = () => {
    if (!confirm('Удалить все места и маршруты? Действие необратимо.')) return;
    resetData();
    pushToast({ kind: 'info', message: 'Все данные удалены' });
    setMenuOpen(false);
  };

  return (
    <header className="header">
      <div className="header__left">
        <button
          className={`icon-btn header__burger ${sidebarOpen ? 'is-active' : ''}`}
          onClick={toggleSidebar}
          aria-label={sidebarOpen ? 'Скрыть панель' : 'Показать панель'}
          title={sidebarOpen ? 'Скрыть панель' : 'Показать панель'}
        >
          <span />
          <span />
          <span />
        </button>
        <div className="logo">
          <span className="logo__mark" aria-hidden="true">🌍</span>
          <div className="logo__text">
            <strong>Карта путешественника</strong>
            <small>{totalPlaces} мест в коллекции</small>
          </div>
        </div>
      </div>

      <nav className="tabs">
        <button
          className={`tab ${view === 'map' ? 'tab--active' : ''}`}
          onClick={() => setView('map')}
        >
          Карта
        </button>
        <button
          className={`tab ${view === 'stats' ? 'tab--active' : ''}`}
          onClick={() => setView('stats')}
        >
          Статистика
        </button>
      </nav>

      <div className="header__right">
        <button
          className="icon-btn"
          onClick={toggleTheme}
          aria-label="Сменить тему"
          title={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
        >
          {theme === 'dark' ? '☀' : '☾'}
        </button>
        <div className="menu">
          <button
            className="icon-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Меню"
            title="Меню"
          >
            ⋯
          </button>
          {menuOpen && (
            <>
              <div className="menu__backdrop" onClick={() => setMenuOpen(false)} />
              <div className="menu__panel" role="menu">
                <button onClick={onExport}>⬇ Экспорт в JSON</button>
                <button onClick={onImportClick}>⬆ Импорт из JSON</button>
                <hr />
                <button className="menu__danger" onClick={onReset}>
                  Очистить все данные
                </button>
              </div>
            </>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            onChange={onFile}
            hidden
          />
        </div>
      </div>
    </header>
  );
}
