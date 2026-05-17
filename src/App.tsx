import { useEffect } from 'react';
import { Header } from './components/Header';
import { MapView } from './components/MapView';
import { Sidebar } from './components/Sidebar';
import { PlaceModal } from './components/PlaceModal';
import { RouteEditor } from './components/RouteEditor';
import { Statistics } from './components/Statistics';
import { Toasts } from './components/Toasts';
import { useStore } from './store';

export default function App() {
  const view = useStore((s) => s.view);
  const modal = useStore((s) => s.modal);
  const theme = useStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <div className="app">
      <Header />
      <main className="app__main">
        <Sidebar />
        <section className="app__content">
          {view === 'map' ? <MapView /> : <Statistics />}
        </section>
      </main>
      {(modal.kind === 'create' || modal.kind === 'edit') && <PlaceModal modal={modal} />}
      {modal.kind === 'route' && <RouteEditor routeId={modal.id} />}
      <Toasts />
    </div>
  );
}
