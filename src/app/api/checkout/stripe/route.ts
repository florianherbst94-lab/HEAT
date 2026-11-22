import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { supabase } from '@/lib/supabase'; // Using the client side client for simplicity in this MVP, in prod use a service role client

// Initialize Stripe with a dummy key if env var is missing during development/MVP
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy', {
  apiVersion: '2023-10-16' as any,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { items, eventId, buyerName, buyerEmail } = body;

    // 1. Calculate total amount server-side to prevent tampering
    // Fetch tickets from Supabase to get real prices
    const { data: tickets, error: ticketsError } = await supabase
      .from('tickets')
      .select('*')
      .in('id', Object.keys(items));

    if (ticketsError) throw ticketsError;

    const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
    let totalAmount = 0;
    
    for (const ticket of (tickets || [])) {
      const qty = items[ticket.id];
      if (qty > 0) {
        // Check availability
        const availableQuantity = (ticket.quantity_total || 0) - (ticket.quantity_sold || 0);
        if (qty > availableQuantity) {
          return NextResponse.json(
            { error: `Nicht genügend Tickets für Kategorie "${ticket.category}" verfügbar (nur noch ${availableQuantity} übrig).` },
            { status: 400 }
          );
        }

        const fee = ticket.presale_fee_fixed + (ticket.price * (ticket.presale_fee_percent / 100));
        const unitAmount = ticket.price + fee;
        totalAmount += unitAmount * qty;

        line_items.push({
          price_data: {
            currency: 'eur',
            product_data: {
              name: `HEAT Ticket - ${ticket.category}`,
            },
            unit_amount: Math.round(unitAmount * 100),
          },
          quantity: qty,
        });
      }
    }

    if (totalAmount <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 });
    }

    const requestUrl = new URL(req.url);
    const origin = `${requestUrl.protocol}//${requestUrl.host}`;

    // 2. Create a Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      line_items,
      mode: 'payment',
      success_url: `${origin}/tickets/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/events/${eventId}/tickets/checkout`,
      customer_email: buyerEmail,
      payment_intent_data: {
        metadata: {
          eventId,
          buyerName,
          buyerEmail,
          items: JSON.stringify(items)
        }
      }
    });

    return NextResponse.json({ 
      url: session.url,
      totalAmount 
    });

  } catch (error: any) {
    console.error('Error creating payment intent:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
