'use client';

import { updateCompany } from '@/app/actions/companies';
import { Building2, Save, MapPin, X, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';

const COMMON_INDUSTRIES = [
  'Agro / Agtech', 'Banca y Finanzas', 'Salud / Pharma', 'Retail / Comercio',
  'Logística / Transporte', 'Tecnología / Software', 'Gobierno / Sector Público',
  'Educación', 'Energía / Utilities', 'Manufactura', 'Telecomunicaciones'
];

export default function EditCompanyForm({ company }: { company: any }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Inicializar estado de las áreas a partir de lo guardado
  const initialAreas = company.definedAreas 
    ? company.definedAreas.split(',').map((a: string) => a.trim()).filter(Boolean)
    : [];

  const [areas, setAreas] = useState<string[]>(initialAreas);
  const [areaInput, setAreaInput] = useState('');

  const addArea = (e?: React.KeyboardEvent<HTMLInputElement>) => {
    if (e && e.key !== 'Enter' && e.key !== ',') return;
    e?.preventDefault();
    
    const val = areaInput.trim();
    if (val && !areas.includes(val)) {
      setAreas([...areas, val]);
    }
    setAreaInput('');
  };

  const removeArea = (area: string) => {
    setAreas(areas.filter(a => a !== area));
  };

  const [cuitInput, setCuitInput] = useState(company.cuit || '');

  const handleCuitChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, ''); // Solo números
    if (val.length > 11) val = val.slice(0, 11); // Máximo 11 números
    
    // Formato XX-XXXXXXXX-X
    let formatted = val;
    if (val.length > 2) formatted = val.slice(0, 2) + '-' + val.slice(2);
    if (val.length > 10) formatted = formatted.slice(0, 11) + '-' + val.slice(10);
    
    setCuitInput(formatted);
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    
    const formData = new FormData(e.currentTarget);
    formData.set('definedAreas', areas.join(', '));

    try {
      await updateCompany(company.id, formData);
      router.push(`/companies/${company.id}`);
      router.refresh(); // para forzar la actualización de los datos del servidor
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/companies/${company.id}`} className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-blue-600" />
            Editar Empresa
          </h1>
          <p className="text-sm text-slate-500 mt-1">Actualizá la información de {company.name}</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        
        {/* Sección 1: Identificación */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">Identificación Principal</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-slate-700 block mb-1">Nombre de la Empresa <span className="text-red-500">*</span></label>
              <input name="name" defaultValue={company.name} required className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" />
            </div>
            
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Rubro / Industria</label>
              <input 
                name="industry" 
                defaultValue={company.industry || ''}
                list="industry-options" 
                className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" 
              />
              <datalist id="industry-options">
                {COMMON_INDUSTRIES.map(ind => (
                  <option key={ind} value={ind} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">CUIT</label>
              <input 
                name="cuit" 
                value={cuitInput}
                onChange={handleCuitChange}
                className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" 
                placeholder="Ej. 30-12345678-9"
              />
            </div>
          </div>
        </div>

        {/* Sección 2: Ubicación */}
        <div className="p-6 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">Ubicación Geográfica</h2>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MapPin className="h-5 w-5 text-slate-400" />
            </div>
            <input 
              name="location" 
              defaultValue={company.location || ''}
              className="w-full border border-slate-300 rounded-lg py-3 pl-10 pr-4 text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all outline-none shadow-sm" 
            />
          </div>
        </div>

        {/* Sección 3: Organización y Contacto */}
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">Estructura y Contacto</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Contacto del Responsable (Nombre)</label>
              <input name="contactName" defaultValue={company.contactName || ''} className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" />
            </div>
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Teléfono</label>
              <input name="contactPhone" defaultValue={company.contactPhone || ''} className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" />
            </div>
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Email</label>
              <input type="email" name="email" defaultValue={company.email || ''} className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" />
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">Cantidad de Personas</label>
              <input type="number" name="employees" defaultValue={company.employees || ''} className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 transition-all outline-none" />
            </div>

            {/* Tags para Áreas */}
            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-slate-700 block mb-1">Áreas o Departamentos de la Empresa</label>
              
              <div className="border border-slate-300 rounded-lg p-2 bg-white flex flex-wrap gap-2 focus-within:ring-2 focus-within:ring-blue-500 transition-all">
                {areas.map(area => (
                  <span key={area} className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-md text-sm font-medium border border-indigo-100">
                    {area}
                    <button type="button" onClick={() => removeArea(area)} className="text-indigo-400 hover:text-indigo-800 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                
                <input 
                  type="text"
                  value={areaInput}
                  onChange={e => setAreaInput(e.target.value)}
                  onKeyDown={addArea}
                  onBlur={() => addArea()}
                  className="flex-1 min-w-[150px] outline-none text-sm p-1 bg-transparent"
                  placeholder={areas.length === 0 ? "Escribí el área y presioná Enter..." : "Agregar otra área..."}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Sección 4: Extras */}
        <div className="p-6">
          <div className="col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Descripción Breve</label>
            <textarea name="description" defaultValue={company.description || ''} rows={3} className="w-full border border-slate-300 rounded-lg p-2.5 resize-none focus:ring-2 focus:ring-blue-500 transition-all outline-none"></textarea>
          </div>
        </div>

        {/* Botonera */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button 
            type="submit" 
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 transition-all shadow-sm disabled:opacity-70"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            Guardar Cambios
          </button>
        </div>
      </form>
    </div>
  );
}
