import prisma from '@/lib/db';
import { Briefcase, Building, Plus } from 'lucide-react';

export default async function CompaniesPage() {
  const companies = await prisma.company.findMany({
    orderBy: { createdAt: 'desc' }
  });

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto mt-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#2A3F6B] flex items-center gap-2">
            <Building className="w-6 h-6 text-[#3872C4]" /> 
            Directorio de Empresas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Administra los clientes vinculados a la Consultora NEXUS.
          </p>
        </div>
        <button className="bg-[#3872C4] hover:bg-blue-700 text-white font-medium py-2 px-4 rounded shadow-sm flex items-center gap-2 transition-colors">
          <Plus className="w-4 h-4" /> Nueva Empresa
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead className="bg-[#EDF2F7] text-slate-700">
            <tr>
              <th className="px-6 py-4 font-semibold border-b border-slate-200">Empresa</th>
              <th className="px-6 py-4 font-semibold border-b border-slate-200">Industria</th>
              <th className="px-6 py-4 font-semibold border-b border-slate-200">Contacto Principal</th>
              <th className="px-6 py-4 font-semibold border-b border-slate-200">Email</th>
              <th className="px-6 py-4 font-semibold border-b border-slate-200 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {companies.map((company) => (
              <tr key={company.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-6 py-4 font-medium text-[#2A3F6B] flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">
                    {company.name.charAt(0)}
                  </div>
                  {company.name}
                </td>
                <td className="px-6 py-4 text-slate-600">{company.industry || '-'}</td>
                <td className="px-6 py-4 text-slate-600">{company.contactName || '-'}</td>
                <td className="px-6 py-4 text-slate-600">{company.email || '-'}</td>
                <td className="px-6 py-4 text-right">
                  <button className="text-[#3872C4] hover:text-blue-800 font-medium px-3 py-1 rounded border border-transparent hover:border-blue-200 hover:bg-blue-50 transition-colors">
                    Ver Casos
                  </button>
                </td>
              </tr>
            ))}
            {companies.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  No hay empresas registradas.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
