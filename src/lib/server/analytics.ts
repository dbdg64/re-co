import type { OrderSnapshot, OrderStatus } from '#lib/types';
import { cairoParts, shiftMonth } from './time';

export interface DayPoint {
  day: number;
  orders: number;
  revenue: number;
  orderHeight: number;
  revenueHeight: number;
  cumulativeRevenue: number;
  cumulativeHeight: number;
}

export interface HourPoint {
  hour: number;
  orders: number;
  height: number;
}

export interface WeekdayPoint {
  label: string;
  orders: number;
  height: number;
}

export interface ProductPoint {
  id: string;
  name: string;
  quantity: number;
  revenue: number;
  width: number;
}

export interface TablePoint {
  id: string;
  orders: number;
  revenue: number;
  width: number;
}

export interface StatusPoint {
  status: OrderStatus;
  label: string;
  count: number;
}

export interface MonthAnalytics {
  month: string;
  orders: number;
  revenue: number;
  cancelled: number;
  paidOrders: number;
  average: number;
  itemsSold: number;
  productCount: number;
  activeDays: number;
  days: DayPoint[];
  hours: HourPoint[];
  weekdays: WeekdayPoint[];
  products: ProductPoint[];
  tables: TablePoint[];
  statuses: StatusPoint[];
  previous: { month: string; orders: number; revenue: number } | null;
  orderDelta: number | null;
  revenueDelta: number | null;
  bestDay: DayPoint | null;
  peakHour: HourPoint | null;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const STATUS_ORDER: OrderStatus[] = [
  'pending',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'rejected',
  'cancelled'
];
const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  completed: 'Completed',
  rejected: 'Rejected',
  cancelled: 'Cancelled'
};

const isPaid = (order: OrderSnapshot) =>
  order.status !== 'rejected' && order.status !== 'cancelled';

function percent(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(3, Math.round((value / max) * 100));
}

function delta(current: number, previous: number, hasPrevious: boolean): number | null {
  if (!hasPrevious || previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function buildMonthAnalytics(
  month: string,
  orders: OrderSnapshot[],
  previousOrders: OrderSnapshot[] | null
): MonthAnalytics {
  const [year, monthNumber] = month.split('-').map(Number);
  const dayCount = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  const days: DayPoint[] = Array.from({ length: dayCount }, (_, index) => ({
    day: index + 1,
    orders: 0,
    revenue: 0,
    orderHeight: 0,
    revenueHeight: 0,
    cumulativeRevenue: 0,
    cumulativeHeight: 0
  }));
  const hours: HourPoint[] = Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, height: 0 }));
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  const productMap = new Map<string, { name: string; quantity: number; revenue: number }>();
  const tableMap = new Map<string, { orders: number; revenue: number }>();
  const statusMap = new Map<OrderStatus, number>();

  let revenue = 0;
  let cancelled = 0;
  let paidOrders = 0;
  let itemsSold = 0;

  for (const order of orders) {
    const parts = cairoParts(order.placedAt);
    const paid = isPaid(order);

    const day = days[parts.day - 1];
    if (day) {
      day.orders += 1;
      if (paid) day.revenue += order.total;
    }
    hours[parts.hour].orders += 1;
    weekdayCounts[parts.weekday] += 1;
    statusMap.set(order.status, (statusMap.get(order.status) ?? 0) + 1);

    if (paid) {
      revenue += order.total;
      paidOrders += 1;
    } else {
      cancelled += 1;
    }

    const table = tableMap.get(order.tableId) ?? { orders: 0, revenue: 0 };
    table.orders += 1;
    if (paid) table.revenue += order.total;
    tableMap.set(order.tableId, table);

    for (const line of order.lines) {
      itemsSold += line.quantity;
      const product = productMap.get(line.productId) ?? { name: line.name, quantity: 0, revenue: 0 };
      product.quantity += line.quantity;
      product.revenue += line.unitPrice * line.quantity;
      productMap.set(line.productId, product);
    }
  }

  const maxOrders = Math.max(1, ...days.map((day) => day.orders));
  const maxRevenue = Math.max(1, ...days.map((day) => day.revenue));
  let running = 0;
  for (const day of days) {
    running += day.revenue;
    day.cumulativeRevenue = running;
  }
  const maxCumulative = Math.max(1, running);
  for (const day of days) {
    day.orderHeight = percent(day.orders, maxOrders);
    day.revenueHeight = percent(day.revenue, maxRevenue);
    day.cumulativeHeight = percent(day.cumulativeRevenue, maxCumulative);
  }

  const maxHour = Math.max(1, ...hours.map((hour) => hour.orders));
  for (const hour of hours) hour.height = percent(hour.orders, maxHour);

  const maxWeekday = Math.max(1, ...weekdayCounts);
  const weekdays: WeekdayPoint[] = weekdayCounts.map((count, index) => ({
    label: WEEKDAY_LABELS[index],
    orders: count,
    height: percent(count, maxWeekday)
  }));

  const maxProductQuantity = Math.max(1, ...[...productMap.values()].map((p) => p.quantity));
  const products: ProductPoint[] = [...productMap.entries()]
    .map(([id, product]) => ({
      id,
      name: product.name,
      quantity: product.quantity,
      revenue: product.revenue,
      width: percent(product.quantity, maxProductQuantity)
    }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 12);

  const maxTableOrders = Math.max(1, ...[...tableMap.values()].map((t) => t.orders));
  const tables: TablePoint[] = [...tableMap.entries()]
    .map(([id, table]) => ({
      id,
      orders: table.orders,
      revenue: table.revenue,
      width: percent(table.orders, maxTableOrders)
    }))
    .sort((a, b) => b.orders - a.orders);

  const statuses: StatusPoint[] = STATUS_ORDER.filter((status) => statusMap.has(status)).map(
    (status) => ({ status, label: STATUS_LABELS[status], count: statusMap.get(status) ?? 0 })
  );

  const previous = previousOrders
    ? {
        month: shiftMonth(month, -1),
        orders: previousOrders.length,
        revenue: previousOrders.filter(isPaid).reduce((sum, order) => sum + order.total, 0)
      }
    : null;
  const hasPrevious = Boolean(previous && previous.orders > 0);

  const bestDay = [...days].filter((day) => day.orders > 0).sort((a, b) => b.orders - a.orders)[0] ?? null;
  const peakHour = [...hours].sort((a, b) => b.orders - a.orders)[0];

  return {
    month,
    orders: orders.length,
    revenue,
    cancelled,
    paidOrders,
    average: paidOrders > 0 ? Math.round(revenue / paidOrders) : 0,
    itemsSold,
    productCount: productMap.size,
    activeDays: days.filter((day) => day.orders > 0).length,
    days,
    hours,
    weekdays,
    products,
    tables,
    statuses,
    previous,
    orderDelta: previous ? delta(orders.length, previous.orders, hasPrevious) : null,
    revenueDelta: previous ? delta(revenue, previous.revenue, hasPrevious) : null,
    bestDay,
    peakHour: peakHour && peakHour.orders > 0 ? peakHour : null
  };
}
