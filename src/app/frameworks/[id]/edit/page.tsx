import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import FrameworkForm from '@/components/frameworks/FrameworkForm';

export default async function EditFrameworkPage({ params }: { params: { id: string } }) {
  const framework = await prisma.framework.findUnique({
    where: { id: params.id },
    include: {
      domains: {
        include: { criteria: true }
      }
    }
  });

  if (!framework) notFound();

  return <FrameworkForm initialData={framework} />;
}
