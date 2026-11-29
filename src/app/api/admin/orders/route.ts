import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { cookies } from 'next/headers';

export async function GET(req: Request) {
  try {
    const cookieStore = await cookies();
    const adminSession = cookieStore.get('admin_session');
    
    if (!adminSession) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const ticketId = searchParams.get('ticket_id');
    const eventId = searchParams.get('event_id');

    if (!ticketId && !eventId) {
      return NextResponse.json({ error: 'Missing ticket_id or event_id' }, { status: 400 });
    }

    let query = supabaseAdmin
      .from('order_items')
      .select(`
        *,
        order:orders!inner(id, buyer_name, buyer_email, created_at, total_amount, event_id),
        ticket:tickets(category)
      `)
      .order('created_at', { ascending: false });

    if (ticketId) {
      query = query.eq('ticket_id', ticketId);
    } else if (eventId) {
      query = query.eq('order.event_id', eventId);
    }

    const { data, error } = await query;
      
    if (error) throw error;
    
    // Group by order
    const ordersMap = new Map();
    data?.forEach(t => {
      if (!t.order) return;
      const orderId = t.order.id;
      if (!ordersMap.has(orderId)) {
        ordersMap.set(orderId, {
          id: orderId,
          buyer_name: t.order.buyer_name,
          buyer_email: t.order.buyer_email,
          created_at: t.order.created_at,
          total_amount: t.order.total_amount,
          tickets: []
        });
      }
      ordersMap.get(orderId).tickets.push(t);
    });
    
    const orders = Array.from(ordersMap.values());
    
    return NextResponse.json({ data: orders });
    
  } catch (error: any) {
    console.error('Orders API GET Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const cookieStore = await cookies();
    const adminSession = cookieStore.get('admin_session');
    
    if (!adminSession) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing Order ID' }, { status: 400 });
    }

    // Since we have foreign key constraints from order_tickets to orders
    // The safest way is to delete the order and let cascading handle the tickets
    // Or if cascade is not enabled, we delete order_tickets first

    // 1. Delete order tickets first to prevent constraint violations
    const { error: ticketError } = await supabaseAdmin
      .from('order_items')
      .delete()
      .eq('order_id', id);

    if (ticketError) {
       console.error('Error deleting order tickets:', ticketError);
       return NextResponse.json({ error: 'Failed to delete order tickets' }, { status: 500 });
    }

    // 2. Delete the order
    const { error: orderError } = await supabaseAdmin
      .from('orders')
      .delete()
      .eq('id', id);
      
    if (orderError) throw orderError;
    return NextResponse.json({ success: true });
    
  } catch (error: any) {
    console.error('Order API Delete Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
