/** Customer-facing view models. Production values come from the backend. */

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface Category {
  id: string;
  name: string;
}

export interface OptionChoice {
  id: string;
  label: string;
  /** Added to the server-side price of the product. Never trusted from the browser. */
  priceDelta: number;
}

export interface OptionGroup {
  id: string;
  label: string;
  required: boolean;
  multiple: boolean;
  choices: OptionChoice[];
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  /** EGP. Displayed from the catalogue response; never computed in the browser. */
  price: number;
  /** Demo values only; production ratings come from a server review aggregate. */
  rating?: number;
  reviewCount?: number;
  available: boolean;
  /** No product photography was supplied; null renders a typographic placeholder. */
  image: string | null;
  /** True for drinks, which is what a stamp reward can cover. */
  drink?: boolean;
  options: OptionGroup[];
}

export interface Menu {
  categories: Category[];
  products: Product[];
  /** Present when the request carried a valid table QR token. */
  table?: { id: string; label: string };
}

export interface SelectedOption {
  groupId: string;
  groupLabel: string;
  choiceId: string;
  choiceLabel: string;
  priceDelta: number;
}

export interface CartLine {
  id: string;
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  options: SelectedOption[];
  note?: string;
  drink?: boolean;
}

/**
 * Only identifiers and the customer's own score leave the browser.
 * The backend validates that the order exists, belongs to the table, is ready
 * or completed, contains the item, and has not already been rated for it.
 */
export interface ReviewRequest {
  orderId: string;
  productId: string;
  rating: number;
}

export interface ReviewReceipt {
  orderId: string;
  productId: string;
  rating: number;
  acceptedAt: string;
}

/** Only identifiers and quantities leave the browser. No prices or totals. */
export interface OrderRequestLine {
  productId: string;
  optionIds: string[];
  quantity: number;
  note?: string;
}

export interface OrderRequest {
  /** The opaque table QR token. */
  tableId: string;
  lines: OrderRequestLine[];
  /** Optional stamp-card phone number. */
  customerPhone?: string;
  /** Spend 8 stamps on one drink in this order. */
  useReward?: boolean;
}

export interface OrderSnapshot {
  id: string;
  tableId: string;
  status: OrderStatus;
  placedAt: string;
  lines: CartLine[];
  total: number;
  /** Amount taken off by a stamp reward. */
  discount?: number;
  note?: string;
  /** Present when the order belongs to a stamp card. */
  loyalty?: {
    available: number;
    progress: number;
    needed: number;
    rewardsReady: number;
  };
}
