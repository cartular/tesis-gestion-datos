'use client';

import { Trash2 } from 'lucide-react';
import { deleteCompany } from '@/app/actions/companies';
import { useState } from 'react';

export default function DeleteCompanyButton({ companyId, companyName }: { companyId: string, companyName: string }) {
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (confirm(`¿Estás seguro de que deseas eliminar la empresa "${companyName}" y todas sus evaluaciones? Esta acción no se puede deshacer.`)) {
      setLoading(true);
      try {
        await deleteCompany(companyId);
      } catch (e) {
        console.error(e);
        alert("Ocurrió un error al eliminar la empresa.");
      }
      setLoading(false);
    }
  }

  return (
    <button 
      onClick={handleDelete}
      disabled={loading}
      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 transition-colors disabled:opacity-50"
      title="Eliminar Empresa"
    >
      {loading ? (
        <div className="w-4 h-4 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
      ) : (
        <Trash2 className="w-4 h-4" />
      )}
    </button>
  );
}
