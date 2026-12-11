import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { generateTicketPDF } from '@/lib/pdf/ticketPdf';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ ticketId: string }> }
) {
  try {
    const resolvedParams = await params;
    const ticketId = resolvedParams.ticketId;

    if (!ticketId) {
      return new NextResponse('Missing ticket ID', { status: 400 });
    }

    // Fetch ticket and event details
    const { data: orderItem, error: ticketError } = await supabase
      .from('order_items')
      .select(`
        *,
        order:orders(
            buyer_name,
            event:events(
                title,
                date,
                start_time,
                location_name,
                city,
                image_url
            )
        ),
        ticket:tickets(
            category,
            price
        )
      `)
      .eq('id', ticketId)
      .single();

    if (ticketError || !orderItem) {
      return new NextResponse('Ticket not found', { status: 404 });
    }

    // Safely type-cast the joined data
    const orderData = orderItem.order as unknown as { 
        buyer_name: string, 
        event: { title: string, date: string, start_time: string, location_name: string, city: string, image_url: string } 
    };
    const ticketData = orderItem.ticket as unknown as { category: string, price: number };

    // Generate the PDF
    const pdfBuffer = await generateTicketPDF(
      orderData.event.title || 'Heat Event',
      orderData.event.date ? new Date(orderData.event.date).toLocaleDateString('de-DE') : 'TBA',
      orderData.buyer_name,
      ticketData.category || 'Ticket',
      ticketId,
      orderData.event.location_name,
      orderData.event.city,
      orderData.event.image_url
    );

    // Return the PDF
    const headers = new Headers();
    headers.set('Content-Type', 'application/pdf');
    headers.set('Content-Disposition', `inline; filename="HEAT-Ticket-${ticketId.substring(0, 8)}.pdf"`);

    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers
    });

  } catch (error: any) {
    console.error('Error generating PDF ticket:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
