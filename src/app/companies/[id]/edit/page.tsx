import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import EditCompanyForm from './EditCompanyForm';

export default async function EditCompanyPage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
  });

  if (!company) {
    notFound();
  }

  return (
    <div className="py-6">
      <EditCompanyForm company={company} />
    </div>
  );
}
