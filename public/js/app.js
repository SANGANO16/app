// public/js/app.js — storefront bootstrap: chrome + routes
import { Router, auth, $ } from './core.js';
import {
  header, bindHeader, footer, mountCartDrawer, getSettings,
} from './shop-ui.js';
import {
  Home, Shop, Product, Checkout, OrderConfirm, Track, Login, Register, Account,
  About, Faq, Warranty, QualityGuide, NotFound,
} from './storefront.js';

/**
 * Staff areas are lazy-loaded so the shop bundle stays small.
 * The guard runs before the module import so unauthorised users never fetch it.
 */
function staffRoute(area, view) {
  return async (ctx) => {
    const here = window.location.pathname;
    if (!auth.user) {
      window.history.replaceState({}, '', `/login?next=${encodeURIComponent(here)}`);
      return Login({ ...ctx, query: { next: here } });
    }
    const allowed = area === 'admin' ? auth.isAdmin : auth.isStaff;
    if (!allowed) {
      window.location.replace(`/login?next=${encodeURIComponent(here)}&denied=1`);
      return undefined;
    }
    document.getElementById('app').innerHTML = '<div class="dash-loading"><span class="spinner"></span></div>';
    const mod = await import(area === 'admin' ? './admin.js' : './sales.js');
    const fn = mod[view];
    if (!fn) throw new Error(`Unknown ${area} view “${view}”`);
    return fn(ctx);
  };
}

async function boot() {
  const headerHost = $('#siteHeader');
  const footerHost = $('#siteFooter');
  const shell = header();
  headerHost.replaceChildren(shell);

  await auth.load();
  bindHeader(shell);
  mountCartDrawer();

  try {
    const s = await getSettings();
    footerHost.replaceChildren(footer(s));
  } catch {
    footerHost.replaceChildren(footer({}));
  }

  const routes = [
    { pattern: '/', render: Home },
    { pattern: '/shop', render: Shop },
    { pattern: '/shop/:category', render: Shop },
    { pattern: '/shop/:category/:type', render: Shop },
    { pattern: '/product/:slug', render: Product },
    { pattern: '/checkout', render: Checkout },
    { pattern: '/order/:orderNo', render: OrderConfirm },
    { pattern: '/track', render: Track },
    { pattern: '/login', render: Login },
    { pattern: '/register', render: Register },
    { pattern: '/account', render: Account },
    { pattern: '/about', render: About },
    { pattern: '/faq', render: Faq },
    { pattern: '/warranty', render: Warranty },
    { pattern: '/quality-guide', render: QualityGuide },

    // -------------------------------------------------------------- sales
    { pattern: '/sales', render: staffRoute('sales', 'SalesDashboard') },
    { pattern: '/sales/orders', render: staffRoute('sales', 'SalesOrders') },
    { pattern: '/sales/orders/:id', render: staffRoute('sales', 'SalesOrder') },
    { pattern: '/sales/customers', render: staffRoute('sales', 'SalesCustomers') },
    { pattern: '/sales/customers/:id', render: staffRoute('sales', 'SalesCustomer') },
    { pattern: '/sales/reports', render: staffRoute('sales', 'SalesReports') },

    // -------------------------------------------------------------- admin
    { pattern: '/admin', render: staffRoute('admin', 'AdminDashboard') },
    { pattern: '/admin/products', render: staffRoute('admin', 'AdminProducts') },
    { pattern: '/admin/products/:id', render: staffRoute('admin', 'AdminProductEdit') },
    { pattern: '/admin/stock', render: staffRoute('admin', 'AdminStock') },
    { pattern: '/admin/orders', render: staffRoute('admin', 'AdminOrders') },
    { pattern: '/admin/customers', render: staffRoute('admin', 'AdminCustomers') },
    { pattern: '/admin/coupons', render: staffRoute('admin', 'AdminCoupons') },
    { pattern: '/admin/categories', render: staffRoute('admin', 'AdminCategories') },
    { pattern: '/admin/reviews', render: staffRoute('admin', 'AdminReviews') },
    { pattern: '/admin/messages', render: staffRoute('admin', 'AdminMessages') },
    { pattern: '/admin/users', render: staffRoute('admin', 'AdminUsers') },
    { pattern: '/admin/settings', render: staffRoute('admin', 'AdminSettings') },
    { pattern: '/admin/activity', render: staffRoute('admin', 'AdminActivity') },
  ];

  const router = new Router(routes);
  window.__router = router; // handy for debugging
  document.body.classList.toggle('dash-mode', /^\/(admin|sales)(\/|$)/.test(window.location.pathname));
  await router.resolve();
}

boot();
