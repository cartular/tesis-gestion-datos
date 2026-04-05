'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Building, Briefcase, Layers, GitCompare, Target, MapPin } from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const isActive = (path: string) => {
    if (path === '/' && pathname === '/') return true;
    if (path !== '/' && pathname.startsWith(path)) return true;
    return false;
  };

  const navItems = [
    { href: '/', label: 'Dashboard', icon: Home },
    { href: '/companies', label: 'Empresas', icon: Building },
    { href: '/cases', label: 'Casos', icon: Briefcase },
    { href: '/frameworks', label: 'Marcos', icon: Layers },
    { href: '/frameworks/compare', label: 'Comparar Marcos', icon: GitCompare },
    { href: '/recommendations', label: 'Recomendaciones', icon: Target },
    { href: '/roadmap', label: 'Roadmap', icon: MapPin },
  ];

  return (
    <aside className="w-64 h-screen bg-white border-r border-slate-200 flex flex-col pt-6 hidden md:flex shadow-sm">
      <div className="px-6 mb-8">
        <h1 className="text-2xl font-bold text-[#2A3F6B]">
          DataGov
        </h1>
        <p className="text-xs text-slate-600 mt-1">Consulting Platform</p>
      </div>
      <nav className="flex-1 px-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md transition-colors ${
                active
                  ? 'bg-[#3872C4] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium text-sm">{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-200 bg-slate-50">
        <div className="text-xs text-slate-600 font-semibold mb-2">Versión</div>
        <div className="text-xs text-slate-500">Platform v1.0</div>
      </div>
    </aside>
  );
}
