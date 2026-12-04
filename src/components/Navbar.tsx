import React, { useState } from 'react';
import { BrandWordmark } from './BrandWordmark';
import { TURNOS_URL } from './PublicLandingView';
import {
  Compass,
  FileSearch,
  LayoutDashboard,
  ShieldCheck,
  Building2,
  UserCheck,
  Menu,
  X,
  PlusCircle,
  Sparkles,
  ExternalLink,
  Zap,
  Sun,
  Moon,
  MessageCircle,
  KeyRound,
} from 'lucide-react';
import { UserProfile, Workshop } from '../types';
import { WHATSAPP_CONFIG } from '../utils/whatsapp';

interface NavbarProps {
  currentView: 'reception' | 'dashboard' | 'history' | 'landing' | 'new-order' | 'admin';
  onNavigate: (view: 'reception' | 'dashboard' | 'history' | 'landing' | 'new-order' | 'admin') => void;
  currentWorkshop: Workshop;
  currentUser: UserProfile;
  /** true solo con un admin logueado con Google (allowlist). */
  isAdmin: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onOpenAdminLogin?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  currentWorkshop,
  currentUser,
  isAdmin,
  theme = 'dark',
  onToggleTheme,
  onOpenAdminLogin,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navItems = [
    { id: 'reception', label: 'Recepción', icon: FileSearch },
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'history', label: 'Historial', icon: Compass },
    { id: 'admin', label: 'Panel Admin', icon: ShieldCheck },
    { id: 'landing', label: 'Web Pública', icon: ExternalLink },
  ] as const;

  // Menú simple para la web pública (Lucas 2026-12-03): sin herramientas internas
  if (currentView === 'landing') {
    const links = [
      { href: '#servicios-catalogo', label: 'Servicios' },
      { href: '#turnos', label: 'Turnos' },
      { href: '#historial-publico', label: 'Historial' },
      { href: '#workshop-location-section', label: 'Cómo llegar' },
    ];
    return (
      <header
        className="sticky top-0 z-40 w-full bg-[#0D0D0D]/85 backdrop-blur-2xl border-b border-white/[0.08]"
        id="main-header"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20 gap-4">
            <a href="#public-landing-page" className="shrink-0" id="nav-brand-click" aria-label="V-LA Taller Mecánico, inicio">
              <BrandWordmark compact={false} />
            </a>
            <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#CFD6DC]" id="public-navigation">
              {links.map((l) => (
                <a key={l.href} href={l.href} className="hover:text-white transition-colors">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <a
                href={TURNOS_URL}
                target="_blank"
                rel="noopener noreferrer"
                id="nav-sacar-turno"
                className="px-4 sm:px-5 py-2.5 rounded-full bg-gradient-to-r from-[#F27D16] to-[#F25116] text-white text-xs sm:text-sm font-bold uppercase tracking-wide shadow-[0_8px_24px_rgba(242,81,22,0.35)] hover:brightness-110 transition"
              >
                Sacar turno
              </a>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  id="nav-ir-panel"
                  className="px-4 sm:px-5 py-2.5 rounded-full bg-[#00CCF2] text-[#0D0D0D] text-xs sm:text-sm font-bold uppercase tracking-wide shadow-[0_8px_24px_rgba(0,204,242,0.3)] hover:brightness-110 transition"
                >
                  Panel
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAdminLogin}
                id="nav-admin-login"
                title="Ingreso del taller"
                aria-label="Ingreso del taller"
                className="p-2.5 rounded-full bg-[#131416] text-[#9AA8B6] border border-white/[0.1] hover:text-white hover:border-[#00CCF2]/40 transition-colors"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      <header
        className="sticky top-0 z-40 w-full bg-[#0D0D0D]/85 backdrop-blur-2xl border-b border-white/[0.08]"
        id="main-header"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Brand Wordmark with subtle hover glow */}
            <div
              className="cursor-pointer transition-transform duration-300 hover:scale-[1.02]"
              onClick={() => onNavigate('reception')}
              id="nav-brand-click"
            >
              <BrandWordmark compact={false} />
            </div>

            {/* Desktop Navigation Links (Floating Glass Pill Design) */}
            <nav
              className="hidden md:flex items-center p-1.5 rounded-full bg-[#131416]/90 backdrop-blur-xl border border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.4)] space-x-1"
              id="desktop-navigation"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    id={`nav-link-${item.id}`}
                    onClick={() => onNavigate(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    className={`relative flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#00CCF2] to-[#00B4D8] text-[#0D0D0D] font-bold shadow-[0_0_20px_rgba(0,204,242,0.35)]'
                        : 'text-[#9AA8B6] hover:text-[#F4F7F8] hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#0D0D0D]' : 'text-[#9AA8B6]'}`} />
                    <span className={`whitespace-nowrap ${isActive ? 'inline' : 'hidden 2xl:inline'}`}>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Area: Workshop Switcher + Role + Firebase */}
            <div className="hidden lg:flex items-center space-x-3" id="nav-system-controls">
              {/* Taller activo (instalación única) */}
              <div
                className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#131416]/90 backdrop-blur-xl border border-white/[0.08] text-xs text-[#F4F7F8] shadow-sm"
                title={currentWorkshop.name}
              >
                <Building2 className="w-3.5 h-3.5 text-[#00CCF2]" />
                <span className="max-w-[140px] truncate font-medium">{currentWorkshop.name}</span>
              </div>

              {/* WhatsApp Turnos Button */}
              <a
                id="btn-nav-whatsapp"
                href={WHATSAPP_CONFIG.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-xs font-bold text-[#25D366] transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
                title={`Solicitar turno por WhatsApp (${WHATSAPP_CONFIG.displayPhone})`}
              >
                <MessageCircle className="w-3.5 h-3.5 fill-current" />
                <span className="hidden xl:inline">Turnos WhatsApp</span>
              </a>

              {/* Admin Login / Access Button */}
              <button
                id="btn-nav-admin-login"
                type="button"
                onClick={onOpenAdminLogin}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer shadow-sm ${
                  isAdmin
                    ? 'bg-[#F21616]/15 border-[#F21616]/40 text-[#F21616] hover:bg-[#F21616]/25'
                    : 'bg-[#131416]/90 border-white/[0.1] text-[#F4F7F8] hover:border-[#00CCF2]/50 hover:bg-[#1A1C20]'
                }`}
                title={isAdmin ? `Sesión activa: ${currentUser.email}` : 'Ingresar con Google'}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span className="hidden sm:inline max-w-[160px] truncate">
                  {isAdmin ? currentUser.displayName : 'Acceso Admin'}
                </span>
              </button>

              

            </div>

            {/* Mobile menu toggle */}
            <div className="flex md:hidden items-center gap-2">
              {/* Mobile WhatsApp Button */}
              <a
                id="btn-mobile-whatsapp"
                href={WHATSAPP_CONFIG.bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 sm:p-2.5 rounded-full bg-[#25D366]/20 text-[#25D366] border border-[#25D366]/40"
                title="Sacar turno por WhatsApp"
              >
                <MessageCircle className="w-4 h-4 fill-current" />
              </a>

              {/* Mobile Admin Login Button */}
              <button
                id="btn-mobile-admin-login"
                type="button"
                onClick={onOpenAdminLogin}
                className={`p-2 sm:p-2.5 rounded-full border ${
                  isAdmin
                    ? 'bg-[#F21616]/20 text-[#F21616] border-[#F21616]/40'
                    : 'bg-[#131416] text-[#F4F7F8] border-white/[0.1]'
                }`}
                title={isAdmin ? `Sesión activa: ${currentUser.email}` : 'Ingresar con Google'}
              >
                <KeyRound className="w-4 h-4" />
              </button>

              
              <button
                id="btn-mobile-menu"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 sm:p-2.5 rounded-full bg-[#131416] text-[#F4F7F8] border border-white/[0.1] focus:outline-none"
                aria-label="Menu"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div
            className="md:hidden border-t border-white/[0.08] bg-[#0D0D0D]/95 backdrop-blur-2xl px-4 pt-4 pb-6 space-y-4 animate-in slide-in-from-top-3 duration-200"
            id="mobile-menu-drawer"
          >
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentView === item.id;
                return (
                  <button
                    key={item.id}
                    id={`mobile-nav-${item.id}`}
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-[#00CCF2] to-[#00B4D8] text-[#0D0D0D] font-bold shadow-[0_0_20px_rgba(0,204,242,0.3)]'
                        : 'text-[#9AA8B6] bg-[#131416] border border-white/[0.06]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? 'text-[#0D0D0D]' : 'text-[#9AA8B6]'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-2xl bg-[#131416] border border-white/[0.08] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9AA8B6]">Taller Activo:</span>
                <span className="font-bold text-[#F4F7F8] truncate max-w-[180px]">
                  {currentWorkshop.name}
                </span>
              </div>
              {isAdmin && (
                <div className="flex items-center justify-between">
                  <span className="text-[#9AA8B6]">Sesión:</span>
                  <span className="font-bold text-[#F4F7F8] truncate max-w-[180px]">{currentUser.email}</span>
                </div>
              )}

              {/* Mobile WhatsApp CTA */}
              <div className="pt-2 border-t border-white/[0.06]">
                <a
                  id="btn-mobile-menu-whatsapp"
                  href={WHATSAPP_CONFIG.bookingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-3 rounded-xl bg-[#25D366]/20 border border-[#25D366]/40 text-[#25D366] text-xs font-bold flex items-center justify-center gap-2 transition-all"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>Sacar Turno por WhatsApp ({WHATSAPP_CONFIG.displayPhone})</span>
                </a>
              </div>

              {/* Mobile Admin Login Access */}
              <div className="pt-1">
                <button
                  type="button"
                  id="btn-mobile-menu-admin-login"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (onOpenAdminLogin) onOpenAdminLogin();
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    isAdmin
                      ? 'bg-[#F21616]/15 border-[#F21616]/30 text-[#F21616]'
                      : 'bg-[#1A1C20] border-white/[0.08] text-[#F4F7F8]'
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {isAdmin ? 'Sesión activa · Cerrar sesión' : 'Ingresar con Google'}
                  </span>
                </button>
              </div>

              
            </div>
          </div>
        )}
      </header>

      {/* Floating Framer-Style Bottom Quick Dock (visible on mobile & tablet) */}
      <div className="md:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-sm">
        <div className="glass-panel p-2 rounded-full border border-white/10 shadow-[0_16px_36px_rgba(0,0,0,0.6)] flex items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`p-3 rounded-full transition-all ${
                  isActive
                    ? 'bg-[#00CCF2] text-[#0D0D0D] shadow-[0_0_16px_rgba(0,204,242,0.4)] scale-105'
                    : 'text-[#9AA8B6] hover:text-[#F4F7F8]'
                }`}
                title={item.label}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
