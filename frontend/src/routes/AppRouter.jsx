import { Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  CalendarCheck,
  Receipt,
  Grid,
  PlusCircle,
  ClipboardList,
  ChefHat,
  Flame,
  BellRing,
  CheckCircle2,
  Utensils,
  Tags,
  QrCode,
  Users,
  Boxes,
  TrendingUp,
} from 'lucide-react';

import ProtectedRoute from '../components/ProtectedRoute';
import PublicLayout from '../layouts/PublicLayout';
import StaffDashboardLayout from '../layouts/StaffDashboardLayout';

// Public Pages
import HomePage from '../pages/public/HomePage';
import MenuPage from '../pages/public/MenuPage';
import QrScannerPage from '../pages/public/QrScannerPage';
import ScanQrPage from '../pages/public/ScanQrPage';
import FoodDetailsPage from '../pages/public/FoodDetailsPage';
import LoginPage from '../pages/public/LoginPage';
import RegisterPage from '../pages/public/RegisterPage';
import ReservationPage from '../pages/public/ReservationPage';
import ReservationLookupPage from '../pages/public/ReservationLookupPage';
import OrderTrackingPublicPage from '../pages/public/OrderTrackingPublicPage';
import WishlistPage from '../pages/public/WishlistPage';

// Customer Pages
import CustomerDashboard from '../pages/customer/CustomerDashboard';
import CartPage from '../pages/customer/CartPage';
import CheckoutPage from '../pages/customer/CheckoutPage';
import MyOrdersPage from '../pages/customer/MyOrdersPage';
import OrderTrackingPage from '../pages/customer/OrderTrackingPage';
import MyReservationsPage from '../pages/customer/MyReservationsPage';
import BillHistoryPage from '../pages/customer/BillHistoryPage';

// Waiter Pages
import WaiterDashboard from '../pages/waiter/WaiterDashboard';
import WaiterTablesPage from '../pages/waiter/WaiterTablesPage';
import WaiterCreateOrderPage from '../pages/waiter/WaiterCreateOrderPage';
import WaiterOrdersPage from '../pages/waiter/WaiterOrdersPage';
import WaiterBillingPage from '../pages/waiter/WaiterBillingPage';

// Kitchen Pages
import KitchenBoardPage from '../pages/kitchen/KitchenBoardPage';

// Admin Pages
import AdminDashboard from '../pages/admin/AdminDashboard';
import AdminMenuPage from '../pages/admin/AdminMenuPage';
import AdminCategoriesPage from '../pages/admin/AdminCategoriesPage';
import AdminTablesPage from '../pages/admin/AdminTablesPage';
import AdminQrPage from '../pages/admin/AdminQrPage';
import AdminReservationsPage from '../pages/admin/AdminReservationsPage';
import AdminStaffPage from '../pages/admin/AdminStaffPage';
import AdminInventoryPage from '../pages/admin/AdminInventoryPage';
import AdminSalesReportsPage from '../pages/admin/AdminSalesReportsPage';

const CUSTOMER_NAV = [
  { to: '/customer', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/customer/orders', label: 'My Orders', icon: ShoppingBag },
  { to: '/customer/reservations', label: 'My Reservations', icon: CalendarCheck },
  { to: '/customer/bills', label: 'Bill History', icon: Receipt },
];

const WAITER_NAV = [
  { to: '/waiter', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/waiter/tables', label: 'Tables', icon: Grid },
  { to: '/waiter/create-order', label: 'Create Order', icon: PlusCircle },
  { to: '/waiter/orders', label: 'Order Tracking', icon: ClipboardList },
  { to: '/waiter/billing', label: 'Billing & Pay', icon: Receipt },
];

const KITCHEN_NAV = [
  { to: '/kitchen', label: 'Kitchen Overview', icon: ChefHat, end: true },
  { to: '/kitchen/incoming', label: 'Incoming Orders', icon: ClipboardList },
  { to: '/kitchen/preparing', label: 'Preparing Orders', icon: Flame },
  { to: '/kitchen/ready', label: 'Ready Orders', icon: BellRing },
  { to: '/kitchen/completed', label: 'Completed Orders', icon: CheckCircle2 },
];

const ADMIN_NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/menu', label: 'Menu Items', icon: Utensils },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/tables', label: 'Tables', icon: Grid },
  { to: '/admin/qr', label: 'QR Codes', icon: QrCode },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/reservations', label: 'Reservations', icon: CalendarCheck },
  { to: '/admin/staff', label: 'Staff & Users', icon: Users },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/reports', label: 'Sales Reports', icon: TrendingUp },
];

export default function AppRouter() {
  return (
    <Routes>
      {/* Public + Guest QR Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/menu/:id" element={<FoodDetailsPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/scan" element={<QrScannerPage />} />
        <Route path="/scan/:qrIdentifier" element={<ScanQrPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/reserve" element={<ReservationPage />} />
        <Route path="/reservation-lookup" element={<ReservationLookupPage />} />
        <Route path="/track-order" element={<OrderTrackingPublicPage />} />
        <Route path="/track-order/:orderNumber" element={<OrderTrackingPublicPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Customer Portal */}
      <Route
        path="/customer"
        element={
          <ProtectedRoute allowedRoles={['customer', 'admin']}>
            <StaffDashboardLayout title="Customer Portal" navItems={CUSTOMER_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<CustomerDashboard />} />
        <Route path="orders" element={<MyOrdersPage />} />
        <Route path="orders/:id" element={<OrderTrackingPage />} />
        <Route path="reservations" element={<MyReservationsPage />} />
        <Route path="bills" element={<BillHistoryPage />} />
      </Route>

      {/* Waiter POS */}
      <Route
        path="/waiter"
        element={
          <ProtectedRoute allowedRoles={['waiter', 'admin']}>
            <StaffDashboardLayout title="Waiter POS" navItems={WAITER_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<WaiterDashboard />} />
        <Route path="tables" element={<WaiterTablesPage />} />
        <Route path="create-order" element={<WaiterCreateOrderPage />} />
        <Route path="orders" element={<WaiterOrdersPage />} />
        <Route path="billing" element={<WaiterBillingPage />} />
      </Route>

      {/* Kitchen Display System (KDS) */}
      <Route
        path="/kitchen"
        element={
          <ProtectedRoute allowedRoles={['kitchen', 'admin']}>
            <StaffDashboardLayout title="Kitchen Display" navItems={KITCHEN_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<KitchenBoardPage mode="all" title="Kitchen Display Overview" />} />
        <Route path="incoming" element={<KitchenBoardPage mode="incoming" title="Incoming KOT Orders" />} />
        <Route path="preparing" element={<KitchenBoardPage mode="preparing" title="Preparing Orders" />} />
        <Route path="ready" element={<KitchenBoardPage mode="ready" title="Ready for Pickup" />} />
        <Route path="completed" element={<KitchenBoardPage mode="completed" title="Completed Orders" />} />
      </Route>

      {/* Administrator Portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <StaffDashboardLayout title="Admin Control" navItems={ADMIN_NAV} />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="menu" element={<AdminMenuPage />} />
        <Route path="categories" element={<AdminCategoriesPage />} />
        <Route path="tables" element={<AdminTablesPage />} />
        <Route path="qr" element={<AdminQrPage />} />
        <Route path="orders" element={<WaiterOrdersPage />} />
        <Route path="reservations" element={<AdminReservationsPage />} />
        <Route path="staff" element={<AdminStaffPage />} />
        <Route path="inventory" element={<AdminInventoryPage />} />
        <Route path="reports" element={<AdminSalesReportsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
