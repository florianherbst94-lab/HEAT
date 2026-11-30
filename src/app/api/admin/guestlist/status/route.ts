import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { Resend } from 'resend';
import { GuestlistApprovedEmail } from '@/emails/GuestlistApprovedEmail';
import { GuestlistRejectedEmail } from '@/emails/GuestlistRejectedEmail';

const resend = new Resend(process.env.RESEND_API_KEY || 're_123');

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, status } = body;

    // TODO: Verify Admin Session / Token
    // We assume the frontend sends this securely or middleware handles admin auth

    if (!id || !status) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Update status in database
    const { data: updatedEntry, error: updateError } = await supabaseAdmin
      .from('guestlists')
      .update({ status })
      .eq('id', id)
      .select('*, events(title)')
      .single();

    if (updateError || !updatedEntry) {
      return NextResponse.json({ error: 'Failed to update status' }, { status: 500 });
    }

    // Send email
    if (updatedEntry.email) {
      const eventName = updatedEntry.events?.title || 'HEAT Event';
      
      try {
        if (status === 'approved') {
          await resend.emails.send({
            from: 'Heat Events <tickets@heatdresden.de>',
            to: [updatedEntry.email],
            subject: 'Gästeliste Bestätigt - HEAT',
            react: GuestlistApprovedEmail({
              firstName: updatedEntry.first_name,
              eventName: eventName,
            }) as React.ReactElement,
          });
        } else if (status === 'rejected') {
          await resend.emails.send({
            from: 'Heat Events <tickets@heatdresden.de>',
            to: [updatedEntry.email],
            subject: 'Update zur Gästeliste - HEAT',
            react: GuestlistRejectedEmail({
              firstName: updatedEntry.first_name,
              eventName: eventName,
            }) as React.ReactElement,
          });
        }
      } catch (emailError) {
        console.error('Failed to send email to', updatedEntry.email, emailError);
        // We still return success since the DB update was successful
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Guestlist Status Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
