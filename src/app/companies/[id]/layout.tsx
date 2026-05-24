import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Building2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import CompanyHeader from '@/components/companies/CompanyHeader';

export default async function CompanyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { id: string };
}) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
  });

  if (!company) {
    notFound();
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <CompanyHeader company={company} />

      {/* Contenido de la ruta actual */}
      <div className="pt-4">
        {children}
      </div>
    </div>
  );
}
