import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { cookies } from 'next/headers';

export async function POST(req: Request) {
  try {
    // Basic auth check
    const cookieStore = await cookies();
    const adminSession = cookieStore.get('admin_session');
    
    if (!adminSession) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { qrCode, eventId } = body;

    if (!qrCode || !eventId) {
      return NextResponse.json({ error: 'QR Code and Event ID are required' }, { status: 400 });
    }

    let cleanQrCode = typeof qrCode === 'string' ? qrCode.trim() : String(qrCode).trim();
    
    // Make it robust: if the scanner read a URL or appended stuff, try to extract the HEAT- ID or UUID
    const heatMatch = cleanQrCode.match(/HEAT-[a-f0-9\-]+/i);
    if (heatMatch) {
      cleanQrCode = heatMatch[0].toUpperCase();
    } else {
      const uuidMatch = cleanQrCode.match(/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}/i);
      if (uuidMatch) {
        // Some tickets might have been generated without HEAT- prefix, or we append it
        cleanQrCode = uuidMatch[0];
      }
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanQrCode);
    const orQuery = isUuid 
      ? `qr_code.eq.${cleanQrCode},qr_code.eq.HEAT-${cleanQrCode},id.eq.${cleanQrCode}`
      : `qr_code.eq.${cleanQrCode}`;

    // Find the ticket item. Try matching either qr_code exactly or the order_items.id if they typed it manually
    const { data: ticketItem, error: fetchError } = await supabaseAdmin
      .from('order_items')
      .select('id, status, ticket_id, order:orders(buyer_name)')
      .or(orQuery)
      .single();

    if (fetchError || !ticketItem) {
      console.error('Ticket not found for QR:', cleanQrCode, 'Error:', fetchError);
      return NextResponse.json({ valid: false, message: 'Ticket not found' });
    }

    if (ticketItem.status !== 'valid') {
      return NextResponse.json({ valid: false, message: `Ticket is already ${ticketItem.status}` });
    }

    // Get ticket details (category)
    const { data: ticketDetails } = await supabaseAdmin
      .from('tickets')
      .select('category, event_id')
      .eq('id', ticketItem.ticket_id)
      .single();

    if (ticketDetails?.event_id !== eventId) {
      return NextResponse.json({ valid: false, message: 'Ticket is for a different event' });
    }

    // Mark as scanned
    const { error: updateError } = await supabaseAdmin
      .from('order_items')
      .update({ status: 'scanned' })
      .eq('id', ticketItem.id);

    if (updateError) {
      throw new Error(`Failed to update ticket status: ${updateError.message}`);
    }

    // Handle array case for one-to-many relationship mapping in postgrest, though here it's theoretically one-to-one
    const ordersData = ticketItem.order as any;
    const buyerName = Array.isArray(ordersData) ? ordersData[0]?.buyer_name : ordersData?.buyer_name;

    return NextResponse.json({ 
      valid: true, 
      buyerName: buyerName || 'Unknown',
      category: ticketDetails?.category || 'Standard Ticket'
    });

  } catch (error: any) {
    console.error('Check-in error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const adminSession = cookieStore.get('admin_session');
    
    if (!adminSession) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get('eventId');
    if (!eventId) return NextResponse.json({ error: 'Missing eventId' }, { status: 400 });

    const { data: tickets } = await supabaseAdmin.from('tickets').select('id, quantity_sold').eq('event_id', eventId);
    const totalSold = tickets?.reduce((acc, t) => acc + t.quantity_sold, 0) || 0;
    
    const ticketIds = tickets?.map(t => t.id) || [];
    let scannedCount = 0;
    if (ticketIds.length > 0) {
      const { count } = await supabaseAdmin
        .from('order_items')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'scanned')
        .in('ticket_id', ticketIds);
      scannedCount = count || 0;
    }
    
    return NextResponse.json({ totalSold, scannedCount });
  } catch (error: any) {
    console.error('Check-in stats error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
