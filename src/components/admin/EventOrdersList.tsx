import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';

interface OrderTicket {
  id: string;
  order_id: string;
  ticket_id: string;
  qr_code: string;
  status: string;
  ticket?: {
    category: string;
  };
}

interface Order {
  id: string;
  buyer_name: string;
  buyer_email: string;
  created_at: string;
  total_amount: number;
  tickets: OrderTicket[];
}

export default function EventOrdersList({ eventId }: { eventId: string }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (eventId) fetchOrders();
  }, [eventId]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders?event_id=${eventId}`);
      const result = await res.json();
      
      if (!res.ok) throw new Error(result.error || 'Failed to fetch orders');
      
      setOrders(result.data || []);
    } catch (error: any) {
      console.error('Fetch orders error:', error);
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  const handleRefund = async (orderId: string) => {
    if (!window.confirm('Are you sure you want to delete/refund this order? This will invalidate all tickets in the order.')) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/orders?id=${orderId}`, {
        method: 'DELETE'
      });
      
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to delete order');
      
      toast.success('Order deleted successfully');
      fetchOrders(); // refresh
    } catch (error: any) {
      console.error('Delete order error:', error);
      toast.error(error.message || 'Failed to delete order');
    }
  };

  if (loading) {
    return <div className="p-4 text-heat-chrome text-sm">Loading orders...</div>;
  }

  if (orders.length === 0) {
    return <div className="p-4 text-heat-chrome text-sm">No orders found for this event.</div>;
  }

  const totalTickets = orders.reduce((sum, order) => sum + order.tickets.length, 0);
  const totalRevenue = orders.reduce((sum, order) => sum + order.total_amount, 0);

  return (
    <div className="bg-heat-black p-4 rounded-sm border border-heat-chrome-dark mt-2">
      <div className="flex justify-between items-center mb-4">
        <h4 className="text-sm font-bold uppercase tracking-wider text-heat-chrome-light">Purchased Orders</h4>
        <div className="text-xs text-heat-chrome">
           {orders.length} Orders • {totalTickets} Tickets • €{totalRevenue.toFixed(2)} Revenue
        </div>
      </div>
      <div className="space-y-4">
        {orders.map(order => (
          <div key={order.id} className="bg-heat-anthracite p-3 border border-heat-chrome-dark flex justify-between items-center">
            <div>
              <div className="font-bold text-sm">{order.buyer_name}</div>
              <div className="text-xs text-heat-chrome">{order.buyer_email}</div>
              <div className="text-xs text-heat-chrome mt-1">
                {new Date(order.created_at).toLocaleString()} • {order.tickets.length} ticket(s)
              </div>
              <div className="flex gap-2 mt-2 flex-wrap">
                  {order.tickets.map((t, idx) => (
                      <span key={idx} className={`px-2 py-1 text-[10px] rounded-sm uppercase tracking-wider font-bold ${t.status === 'checked-in' ? 'bg-green-500/20 text-green-500' : 'bg-heat-chrome/20 text-heat-chrome-light'}`}>
                          {t.ticket?.category || 'Ticket'} {t.status === 'checked-in' ? '(Scanned)' : ''}
                      </span>
                  ))}
              </div>
              <div className="mt-3">
                  <a href={`/tickets/success?order_id=${order.id}`} target="_blank" rel="noreferrer" className="text-[10px] uppercase tracking-widest font-bold text-heat-chrome hover:text-white border-b border-heat-chrome hover:border-white transition-all pb-0.5 inline-flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                      View / Download Tickets
                  </a>
              </div>
            </div>
            <button
              onClick={() => handleRefund(order.id)}
              className="text-heat-chrome hover:text-heat-red p-2 transition-colors ml-4 shrink-0"
              title="Delete / Refund Order"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
