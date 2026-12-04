/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { Navbar } from './components/Navbar';
import { ReceptionView } from './components/ReceptionView';
import { DashboardView } from './components/DashboardView';
import { VehicleHistoryView } from './components/VehicleHistoryView';
import { ServiceOrderForm } from './components/ServiceOrderForm';
import { PublicLandingView } from './components/PublicLandingView';
import { AdminPanelView } from './components/AdminPanelView';
import { AmbientBackground } from './components/AmbientBackground';
import { WhatsAppWidget } from './components/WhatsAppWidget';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AccesoRestringido } from './components/AccesoRestringido';
import { storageRepository } from './services/storageRepository';
import { Client, ServiceOrder, Vehicle } from './types';

type Vista = 'reception' | 'dashboard' | 'history' | 'landing' | 'new-order' | 'admin';

/** Vistas que solo puede ver un admin logueado con Google. */
const VISTAS_INTERNAS: Vista[] = ['reception', 'dashboard', 'history', 'new-order', 'admin'];

const suscribirRepositorio = (cb: () => void) => storageRepository.subscribe(cb);
const versionRepositorio = () => storageRepository.getVersion();

export default function App() {
  const [currentView, setCurrentView] = useState<Vista>('landing');

  // Re-render cuando cambian los datos de Firestore o la sesión de Google
  const dataVersion = useSyncExternalStore(suscribirRepositorio, versionRepositorio);
  const estadoSesion = storageRepository.getEstadoSesion();
  const isAdmin = estadoSesion === 'admin';
  const datosListos = storageRepository.datosPrivadosListos();
  const ultimoRechazo = storageRepository.getUltimoRechazo();

  // Theme mode: 'dark' | 'light'
  // Modo claro retirado (Lucas 2026-12-03): siempre oscuro
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
      document.body.classList.add('light');
      document.body.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
      document.body.classList.add('dark');
      document.body.classList.remove('light');
    }
    localStorage.setItem('vla_theme_mode', theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      showToast(`Modo cambiado a: ${next === 'light' ? 'Claro ☀️' : 'Oscuro 🌙'}`);
      return next;
    });
  };

  const currentWorkshop = storageRepository.getCurrentWorkshop();
  const currentUser = storageRepository.getCurrentUser();

  // Active Order / History target context
  const [targetVehicle, setTargetVehicle] = useState<Vehicle | null>(null);
  const [targetClient, setTargetClient] = useState<Client | null>(null);
  const [editingOrder, setEditingOrder] = useState<ServiceOrder | undefined>(undefined);
  const [targetHistoryVehicleId, setTargetHistoryVehicleId] = useState<string | undefined>(
    undefined,
  );

  // Modals & Notifications
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 4000);
  };

  // Avisos del repositorio (errores de guardado, cuenta rechazada) como toast
  useEffect(() => storageRepository.onAviso(showToast), []);

  // Toast de bienvenida al pasar de visitante a admin
  const [estadoPrevio, setEstadoPrevio] = useState(estadoSesion);
  useEffect(() => {
    if (estadoPrevio !== 'admin' && estadoSesion === 'admin' && estadoPrevio !== 'cargando') {
      showToast(`Sesión iniciada: ${currentUser.email}`);
    }
    if (estadoPrevio === 'admin' && estadoSesion === 'anonimo') {
      showToast('Sesión cerrada.');
      setTargetVehicle(null);
      setTargetClient(null);
      setEditingOrder(undefined);
      setTargetHistoryVehicleId(undefined);
    }
    setEstadoPrevio(estadoSesion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estadoSesion]);

  // Reception Action: Start New Order
  const handleStartNewOrder = (vehicle: Vehicle, client: Client) => {
    setTargetVehicle(vehicle);
    setTargetClient(client);
    setEditingOrder(undefined);
    setCurrentView('new-order');
  };

  // Reception / Dashboard Action: View Vehicle History
  const handleViewHistory = (vehicleId: string) => {
    setTargetHistoryVehicleId(vehicleId);
    setCurrentView('history');
  };

  // Dashboard Action: Edit/Manage Existing Order
  const handleEditOrder = (order: ServiceOrder) => {
    const vResult = storageRepository.searchVehicleByPlate(order.licensePlate);
    if (vResult) {
      setTargetVehicle(vResult.vehicle);
      setTargetClient(vResult.client);
      setEditingOrder(order);
      setCurrentView('new-order');
    } else {
      showToast('No se encontró el vehículo asociado a esta orden.');
    }
  };

  // Order Form Action: Save Success
  const handleOrderSaveSuccess = (order: ServiceOrder) => {
    showToast(`Orden ${order.orderNumber} guardada exitosamente.`);
    // Automatically redirect to vehicle history to inspect the updated timeline
    setTargetHistoryVehicleId(order.vehicleId);
    setCurrentView('history');
  };

  return (
    <div
      className={`relative min-h-screen ${
        theme === 'light' ? 'light bg-[#F4F6F8] text-[#0F172A]' : 'dark bg-[#0D0D0D] text-[#F4F7F8]'
      } flex flex-col selection:bg-[#00CCF2]/30 selection:text-[#00CCF2] transition-colors duration-250`}
    >
      {/* Dynamic Framer / Webflow Ambient Aurora & Parallax Backdrop */}
      <AmbientBackground />

      {/* Floating Toast Notification Banner */}
      {toastMessage && (
        <div
          id="system-toast"
          className="fixed top-24 right-4 z-50 px-4 py-3 rounded-2xl glass-panel border border-[#00CCF2]/40 text-xs font-semibold text-[#F4F7F8] shadow-[0_12px_36px_rgba(0,0,0,0.6)] flex items-center gap-2.5 animate-in fade-in slide-in-from-top-3 duration-200"
        >
          <div className="w-2 h-2 rounded-full bg-[#00CCF2] animate-ping" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Top Navigation */}
      <Navbar
        currentView={currentView}
        onNavigate={(view) => setCurrentView(view)}
        currentWorkshop={currentWorkshop}
        currentUser={currentUser}
        isAdmin={isAdmin}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenAdminLogin={() => setShowAdminLoginModal(true)}
      />

      {/* Main Content Rendered based on currentView */}
      <main className="relative z-10 flex-1 w-full pb-20 sm:pb-12" id="app-main-content">
        {/* Vistas internas: sin admin (o sin datos todavía) se muestra el ingreso con Google */}
        {VISTAS_INTERNAS.includes(currentView) && (!isAdmin || !datosListos) && (
          <AccesoRestringido
            estadoSesion={estadoSesion}
            cargandoDatos={isAdmin && !datosListos}
            ultimoRechazo={ultimoRechazo}
            onVolver={() => setCurrentView('landing')}
          />
        )}

        {isAdmin && datosListos && currentView === 'reception' && (
          <ReceptionView
            onStartNewOrder={handleStartNewOrder}
            onViewHistory={handleViewHistory}
            isAdmin
          />
        )}

        {isAdmin && datosListos && currentView === 'dashboard' && (
          <DashboardView
            onSelectVehicleHistory={handleViewHistory}
            onEditOrder={handleEditOrder}
            onGoToReception={() => setCurrentView('reception')}
          />
        )}

        {isAdmin && datosListos && currentView === 'history' && (
          <VehicleHistoryView
            initialVehicleId={targetHistoryVehicleId}
            onNewOrder={handleStartNewOrder}
            isAdmin
          />
        )}

        {isAdmin && datosListos && currentView === 'admin' && (
          <AdminPanelView
            currentUser={currentUser}
            dataVersion={dataVersion}
            onNavigateToReception={() => setCurrentView('reception')}
          />
        )}

        {isAdmin && datosListos && currentView === 'new-order' && targetVehicle && targetClient && (
          <ServiceOrderForm
            vehicle={targetVehicle}
            client={targetClient}
            existingOrder={editingOrder}
            onSaveSuccess={handleOrderSaveSuccess}
            onCancel={() => setCurrentView('reception')}
          />
        )}

        {currentView === 'landing' && (
          <PublicLandingView onEnterApp={() => setCurrentView('reception')} />
        )}
      </main>

      {/* Floating WhatsApp Bubble & Quick Turno CTA */}
      <WhatsAppWidget />

      {/* Admin Authentication Modal */}
      <AdminLoginModal
        isOpen={showAdminLoginModal}
        onClose={() => setShowAdminLoginModal(false)}
        estadoSesion={estadoSesion}
        currentUser={currentUser}
        ultimoRechazo={ultimoRechazo}
      />

      {/* Glassmorphic Footer */}
      <footer
        className="relative z-10 w-full bg-[#0D0D0D]/80 backdrop-blur-2xl border-t border-white/[0.08] py-6 px-4 text-center text-xs text-[#9AA8B6]"
        id="app-footer"
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            © {new Date().getFullYear()} <strong>V-LA Taller Mecánico</strong> · Gestión integral, registro técnico y orden por matrícula.
          </p>
          <div className="flex items-center gap-4 text-[11px]">
            {isAdmin && (
              <>
                <span className="text-[#00CCF2] flex items-center gap-1.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-[#00CCF2] animate-pulse" />
                  Datos en la nube
                </span>
                <span>Sesión: <strong className="text-[#F4F7F8]">{currentUser.email}</strong></span>
              </>
            )}
          </div>
        </div>
        <a
          href="https://diop.pro"
          target="_blank"
          rel="noopener"
          id="credito-diop"
          className="mt-4 inline-flex items-center gap-2 text-[11px] text-[#9AA8B6] hover:text-[#F4F7F8] transition-colors"
          aria-label="Desarrollado por diop"
        >
          <span>Desarrollado por</span>
          <svg viewBox="53 58 383 123" width="40" height="13" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M109,58 H265 A56,56 0 0 1 321,114 V124 A56,56 0 0 1 265,180 H109 A56,56 0 0 1 53,124 V114 A56,56 0 0 1 109,58 Z M111,86 H263 A31,31 0 0 1 294,117 V120 A31,31 0 0 1 263,151 H111 A31,31 0 0 1 80,120 V117 A31,31 0 0 1 111,86 Z M315,59 H328 A60.5,60.5 0 0 1 328,180 H315 Z M315,86.5 H328 A33,33 0 0 1 328,152.5 H315 Z M389,60.5 A62,62 0 0 1 389,178.5 V150 A35,35 0 0 0 389,89 Z" /></svg>
          <svg viewBox="17 20 201 81" width="34" height="14" aria-hidden="true" style={{marginTop: 2}}><g fill="currentColor"><path fillRule="evenodd" d="M43,33.5 a26.5,26.5 0 1 0 0.01,0 Z M43,48.5 a11.5,11.5 0 1 1 -0.01,0 Z" /><rect x="55" y="20" width="14.5" height="66" /><rect x="78" y="38" width="14.5" height="48" /><circle cx="85" cy="26" r="7" /><path fillRule="evenodd" d="M128.5,32 a28,28 0 1 0 0.01,0 Z M128.5,46.5 a13.5,13.5 0 1 1 -0.01,0 Z" /><path fillRule="evenodd" d="M191,33.5 a26.5,26.5 0 1 0 0.01,0 Z M191,48.5 a11.5,11.5 0 1 1 -0.01,0 Z" /><rect x="165" y="38" width="14.5" height="62.5" /></g></svg>
        </a>
      </footer>
    </div>
  );
}
