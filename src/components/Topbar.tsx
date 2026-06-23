import { User, Bell, LayoutDashboard } from 'lucide-react';

export default async function Topbar() {
  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 shadow-sm z-10">
      <div className="flex items-center gap-3 text-slate-500">
        <LayoutDashboard className="w-5 h-5 text-blue-600" />
        <span className="text-sm font-bold text-slate-800">Panel de Control</span>
      </div>

      <div className="flex items-center gap-3">
        <button className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors relative">
          <Bell className="w-4 h-4" />
        </button>
        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center shadow-sm">
          <User className="w-4.5 h-4.5 text-white" />
        </div>
      </div>
    </header>
  );
}
