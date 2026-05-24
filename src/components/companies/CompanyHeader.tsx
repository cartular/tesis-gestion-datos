'use client';

import { Building2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import CompanyTabs from './CompanyTabs';

interface CompanyHeaderProps {
  company: {
    id: string;
    name: string;
    industry: string | null;
    contactName: string | null;
  };
}

export default function CompanyHeader({ company }: CompanyHeaderProps) {
  const pathname = usePathname();
  
  // Si estamos dentro de un caso específico (ej. /companies/123/cases/456), 
  // ocultamos el banner de la empresa para no ocupar tanto espacio vertical.
  // Solo lo mostramos en /companies/[id], /companies/[id]/cases (listado), y /companies/[id]/roadmap
  const isInsideSpecificCase = pathname.match(/\/companies\/[^\/]+\/cases\/[^\/]+/);

  if (isInsideSpecificCase) {
    return null;
  }

  return (
    <>
      {/* Header Navigation */}
      <div>
        <Link href="/companies" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Volver a Empresas
        </Link>
      </div>

      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-white opacity-5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
        <div className="flex items-start justify-between relative z-10">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1 tracking-wide uppercase">Perfil de Cliente</p>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
              <Building2 className="w-8 h-8" />
              {company.name}
            </h1>
            <p className="text-blue-100 text-sm">{company.industry || 'Industria no especificada'} • {company.contactName || 'Sin contacto'}</p>
          </div>
        </div>
      </div>

      {/* Navegación Contextual (Tabs) */}
      <CompanyTabs companyId={company.id} />
    </>
  );
}
