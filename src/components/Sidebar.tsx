import React from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  FileSpreadsheet,
  LayoutDashboard,
  Lightbulb,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView } from '../types/tax';
import { TAX_PRESETS, type TaxPreset } from '../lib/presets';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  user: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onApplyPreset: (preset: TaxPreset) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'calculator', label: 'Tax Calculator', icon: Calculator },
  { id: 'comparison', label: 'Regime Comparison', icon: BarChart3 },
  { id: 'advisor', label: 'AI Tax Advisor', icon: Lightbulb },
  { id: 'guide', label: 'Concepts & Slabs', icon: BookOpen },
  { id: 'reports', label: 'Financial Reports', icon: FileSpreadsheet },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  user,
  authBusy,
  onSignIn,
  onSignOut,
  onApplyPreset,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleNav = (view: ActiveView) => {
    onSelectView(view);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0F172A]/40 lg:hidden no-print"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-[252px] shrink-0 bg-white border-r border-[#E5E7EB] flex flex-col transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand header */}
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#E5E7EB]">
          <button
            onClick={() => handleNav('overview')}
            className="text-left focus-visible:outline-2 focus-visible:outline-[#0F4C3A] rounded cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="font-display text-[17px] font-semibold tracking-tight text-[#0F172A]">
              Tax Saving Assistant
            </span>
          </button>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation links */}
        <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  onClick={() => handleNav(id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0F4C3A]/[0.08] text-[#0F4C3A]'
                      : 'text-[#475569] hover:bg-[#F8F9FB] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#0F4C3A]' : 'text-[#64748B]'}`} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Sample scenarios */}
          <div className="pt-5 border-t border-[#E5E7EB] px-2">
            <p className="text-xs font-medium text-[#64748B] px-1 mb-2.5">Sample Profiles</p>
            <div className="space-y-1">
              {TAX_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => {
                    onApplyPreset(preset);
                    onCloseMobile();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-md hover:bg-[#F8F9FB] transition-colors cursor-pointer group"
                >
                  <div className="text-[13px] font-medium text-[#0F172A] group-hover:text-[#0F4C3A] truncate">
                    {preset.label}
                  </div>
                  <div className="text-xs text-[#64748B] truncate">{preset.subtitle}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Account footer */}
        <div className="p-4 border-t border-[#E5E7EB] bg-[#F8F9FB]/60">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#0F4C3A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#0F172A] truncate">
                    {user.displayName || 'Taxpayer'}
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
                </div>
              </div>
              <button
                onClick={onSignOut}
                disabled={authBusy}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] bg-white border border-[#E5E7EB] rounded-md hover:text-[#0F172A] hover:bg-[#F8F9FB] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-[#64748B] leading-relaxed">
                Sign in with Google to save tax plans and AI evaluations across sessions.
              </p>
              <button
                onClick={onSignIn}
                disabled={authBusy}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
