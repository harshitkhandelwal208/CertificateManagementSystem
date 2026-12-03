import { withStaff } from '@/lib/server/staff'
import { apiError, pageNumber, stringField } from '@/lib/server/http';
import { NextResponse } from 'next/server';
import { getCertificateByPublicId } from '@/lib/server/certificates';

export const dynamic = 'force-dynamic';

export const GET = withStaff(async (
  request: Request,
  { params }: { params: Promise<{ publicId: string }> }
) => {
  try {
    const { publicId } = await params;
    const cert = await getCertificateByPublicId(publicId);
    if (!cert) {
      return NextResponse.json({ error: 'Certificate not found' }, { status: 404 });
    }
    return NextResponse.json(cert);
  } catch (error: any) {
    return apiError(error);
  }
})
