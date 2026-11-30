import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET() {
  try {
    // TODO: Verify Admin Session / Token
    // We assume the frontend sends this securely or middleware handles admin auth

    const { data, error } = await supabaseAdmin
      .from('guestlists')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Database Error:', error);
      return NextResponse.json({ error: 'Failed to fetch guestlists' }, { status: 500 });
    }

    return NextResponse.json({ guestlists: data || [] });
  } catch (error) {
    console.error('Fetch Guestlists Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
