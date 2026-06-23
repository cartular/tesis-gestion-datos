import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Building2, Users, MapPin, Briefcase, FileText, Edit } from 'lucide-react';
import Link from 'next/link';

export default async function CompanyProfilePage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
  });

  if (!company) {
    notFound();
  }

  // Las áreas vienen separadas por comas, las convertimos en array
  const areasList = company.definedAreas ? company.definedAreas.split(',').map(a => a.trim()).filter(Boolean) : [];

  return (
    <div className="space-y-6">
      
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Columna Izquierda: Detalles Generales y Ubicación */}
        <div className="md:col-span-7 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-100 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                <h2 className="font-bold text-slate-800">Detalles Generales</h2>
              </div>
              <Link href={`/companies/${company.id}/edit`} className="text-slate-400 hover:text-blue-600 transition-colors" title="Editar">
                <Edit className="w-4 h-4" />
              </Link>
            </div>
            <div className="p-5 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">CUIT</p>
                  <p className="text-slate-800 font-medium">{company.cuit || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Rubro / Industria</p>
                  <p className="text-slate-800 font-medium">{company.industry || '—'}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Cantidad de Personas</p>
                  <p className="text-slate-800 font-medium">{company.employees || '—'}</p>
                </div>
              </div>
              
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  Ubicación Geográfica
                </p>
                <p className="text-slate-800 font-medium">{company.location || '—'}</p>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1 flex items-center gap-1">
                  <FileText className="w-3 h-3" />
                  Descripción
                </p>
                <p className="text-sm text-slate-700">{company.description || 'Sin descripción.'}</p>
              </div>
            </div>
          </div>

          {/* Áreas Definidas */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-100 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-indigo-600" />
                <h2 className="font-bold text-slate-800">Áreas / Departamentos</h2>
              </div>
              <Link href={`/companies/${company.id}/edit`} className="text-slate-400 hover:text-indigo-600 transition-colors" title="Editar">
                <Edit className="w-4 h-4" />
              </Link>
            </div>
            <div className="p-5">
              {areasList.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {areasList.map((area, i) => (
                    <span key={i} className="inline-flex items-center px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg text-sm font-medium">
                      {area}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic">No se han definido áreas para esta empresa.</p>
              )}
            </div>
          </div>
        </div>

        {/* Columna Derecha: Contacto y Otros */}
        <div className="md:col-span-5 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-100 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-green-600" />
                <h2 className="font-bold text-slate-800">Contacto Principal</h2>
              </div>
              <Link href={`/companies/${company.id}/edit`} className="text-slate-400 hover:text-green-600 transition-colors" title="Editar">
                <Edit className="w-4 h-4" />
              </Link>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Nombre del Responsable</p>
                <p className="text-slate-800 font-medium">{company.contactName || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Teléfono</p>
                <p className="text-slate-800 font-medium">{company.contactPhone || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Email</p>
                <p className="text-slate-800 font-medium">{company.email || '—'}</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
