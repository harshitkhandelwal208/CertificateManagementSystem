import { withStaff } from '@/lib/server/staff'
import { NextResponse } from 'next/server';
import { issueBatchCertificates } from '@/lib/server/issuer';
import { query } from '@/lib/server/db';
import { runtimeFileExists } from '@/lib/server/files';
import { readJsonObject, apiError, ApiError, stringField } from '@/lib/server/http';
import { validateLayout } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';

export const POST = withStaff(async (request: Request) => {
  try {
    const body = await readJsonObject(request, 512 * 1024);
    const { recipients, eventId, eventName, templateId, layout } = body;

    if (!Array.isArray(recipients) || recipients.length === 0) {
      return NextResponse.json({ error: 'Recipients must be a non-empty array' }, { status: 400 });
    }
    if (typeof templateId !== 'string' || !/^custom-[a-z0-9_-]{1,170}$/.test(templateId)) {
      return NextResponse.json({ error: 'An uploaded certificate template is required.' }, { status: 400 });
    }

    if (recipients.length > 100) throw new ApiError('A batch can contain at most 100 recipients.');
    if (!await runtimeFileExists(`templates/${templateId}.pdf`)) throw new ApiError('Certificate template not found.', 404);
    const validRecipients = recipients.map((recipient: unknown) => {
      if (!recipient || typeof recipient !== 'object' || Array.isArray(recipient)) throw new ApiError('Invalid recipient.');
      const row = recipient as Record<string, unknown>;
      return {
        name: stringField(row.name || row.fullName, 'recipient name', 200),
        email: stringField(row.email, 'email', 254, false) || undefined,
        phone: stringField(row.phone, 'phone', 40, false) || undefined,
      };
    });
    const batchResult = await issueBatchCertificates({
      recipients: validRecipients,
      eventId: eventId ? stringField(eventId, 'event ID', 100) : undefined,
      eventName: eventName ? stringField(eventName, 'event name', 200) : undefined,
      templateId,
      layout: validateLayout(layout),
    });

    if (typeof eventId === 'string' && batchResult.issuedCount > 0) await query('UPDATE events SET template_id = $1 WHERE event_id = $2', [templateId.trim(), eventId.trim()]);

    // Format for existing frontend components: array of results
    const mapped = batchResult.results.map((r) => ({
      success: r.status === 'Issued',
      name: r.recipientName,
      data: r.status === 'Issued' ? {
        publicId: r.publicId,
        certificateNumber: r.certificateNumber,
        verifyPath: r.verifyPath,
      } : undefined,
      error: r.error,
    }));

    return NextResponse.json(mapped);
  } catch (error: any) {
    return apiError(error);
  }
})
